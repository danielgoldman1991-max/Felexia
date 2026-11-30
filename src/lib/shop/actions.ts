"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireSupabasePublicEnv } from "@/lib/env";
import { requireActiveWorkspace } from "@/lib/auth";
import { hashShopPin, isShopPin } from "@/lib/shop/pin";
import {
  isShopOwnerRole,
  isShopProductImagePath,
  isShopSellerRole,
  madToCentimes,
  shopProductImageUrl,
  parseMad,
  parseProductCsv,
  roundDiv,
  shopErrorKey,
  type ShopCheckoutResult,
  type ShopTicketPayload,
} from "@shop/core";

function failure(error: { message?: string } | null, fallback: string): { ok: false; error: string } {
  const message = error?.message ?? "";
  const key = shopErrorKey(message);
  if (key) return { ok: false, error: key };
  if (!message || /^[A-Z0-9_]+$/.test(message)) return { ok: false, error: fallback };
  return { ok: false, error: message };
}

function isRedirect(error: unknown): boolean {
  return typeof error === "object" && error !== null && "digest" in error && String((error as { digest?: string }).digest).includes("NEXT_REDIRECT");
}

async function sellerWorkspace() {
  const workspace = await requireActiveWorkspace();
  if (!isShopSellerRole(workspace.role)) return { workspace, error: "Cette action est réservée à la caisse." as const };
  return { workspace, error: null };
}

async function ownerWorkspace() {
  const workspace = await requireActiveWorkspace();
  if (!isShopOwnerRole(workspace.role)) return { workspace, error: "Cette action est réservée au propriétaire." as const };
  return { workspace, error: null };
}

export async function checkoutShopTicket(payload: ShopTicketPayload): Promise<ShopCheckoutResult> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { data, error: rpcError } = await supabase.rpc("shop_save_ticket", {
    p_payload: { ...payload, organizationId: workspace.organization.id, ticketWidthMm: undefined },
  });
  if (rpcError) return failure(rpcError, "La vente n'a pas été enregistrée.");
  const result = data as Omit<ShopCheckoutResult, "ok">;
  if (payload.cashierName && result.ticketId) {
    await supabase.from("shop_tickets").update({ cashier_name: payload.cashierName }).eq("id", result.ticketId).eq("organization_id", workspace.organization.id);
  }
  revalidatePath("/boutique");
  return { ...result, ok: true };
}

export async function createScannedProduct(input: { name: string; barcode: string; price: string; taxRate: number; pricesIncludeTax: boolean }): Promise<{ ok: boolean; error?: string; id?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const form = new FormData();
  form.set("name", input.name);
  form.set("barcode", input.barcode);
  form.set("price", input.price);
  form.set("tax", String(input.taxRate));
  form.set("pricesIncludeTax", input.pricesIncludeTax ? "1" : "0");
  form.set("stock", "0");
  form.set("min", "0");
  form.set("cost", "0");
  const created = await insertShopProduct(workspace, form);
  return created;
}

async function insertShopProduct(workspace: Awaited<ReturnType<typeof requireActiveWorkspace>>, formData: FormData): Promise<{ ok: boolean; error?: string; id?: string }> {
  const name = String(formData.get("name") ?? "").trim();
  const price = parseMad(String(formData.get("price") ?? ""));
  const cost = parseMad(String(formData.get("cost") ?? "0")) ?? 0;
  const stock = Number(String(formData.get("stock") ?? "0").replace(",", "."));
  const minStock = Number(String(formData.get("min") ?? "0").replace(",", "."));
  const taxRate = Number(String(formData.get("tax") ?? "0").replace(",", "."));
  if (!name || price == null || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return { ok: false, error: "Indiquez un nom, un prix et un taux." };
  const pricesIncludeTax = formData.get("pricesIncludeTax") === "1";
  const rateBp = Math.round(taxRate * 100);
  const ht = pricesIncludeTax ? roundDiv(price * 10000, 10000 + rateBp) : price;
  const ttc = pricesIncludeTax ? price : price + roundDiv(price * rateBp, 10000);
  const supabase = await createClient();
  const taxRateId = await findTaxRateId(supabase, taxRate);
  const { data: created, error: insertError } = await supabase.from("products").insert({
    organization_id: workspace.organization.id,
    type: "product",
    name,
    sku: String(formData.get("sku") ?? "").trim() || null,
    barcode: String(formData.get("barcode") ?? "").trim() || null,
    sale_price: ht / 100,
    purchase_price: cost / 100,
    sale_price_ht: ht / 100,
    sale_price_ttc: ttc / 100,
    purchase_price_ht: cost / 100,
    tax_rate_id: taxRateId,
    track_stock: stock > 0,
    current_stock: 0,
    min_stock: Number.isFinite(minStock) ? minStock : 0,
    stock_alert_enabled: minStock > 0,
    is_sellable: true,
    status: "active",
    created_by: workspace.userId,
  }).select("id").single();
  if (insertError || !created) return failure(insertError, "Le produit n'a pas été créé.");
  const createdId = created.id;
  const variant = String(formData.get("variant") ?? "").trim();
  if (variant) {
    const { error: variantError } = await supabase.rpc("shop_save_variant", {
      p_product_id: created.id,
      p_name: variant,
      p_sku: String(formData.get("sku") ?? ""),
      p_barcode: String(formData.get("barcode") ?? ""),
      p_price: ht / 100,
      p_opening_milli: Math.round((Number.isFinite(stock) ? stock : 0) * 1000),
    });
    if (variantError) return failure(variantError, "La variante n'a pas été créée.");
  } else if (stock > 0) {
    const { error: stockError } = await supabase.rpc("shop_receive_stock", {
      p_product_id: created.id,
      p_variant_id: null,
      p_quantity_milli: Math.round(stock * 1000),
    });
    if (stockError) return failure(stockError, "Le stock initial n'a pas été enregistré.");
  }
  revalidatePath("/boutique/produits");
  revalidatePath("/boutique");
  return { ok: true, id: createdId };
}

export async function setShopProductImage(productId: string, path: string): Promise<{ ok: boolean; error?: string; url?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  if (!isShopProductImagePath(workspace.organization.id, path)) return { ok: false, error: "Photo invalide." };
  const supabase = await createClient();
  const { data: owned } = await supabase.from("products").select("id").eq("id", productId).eq("organization_id", workspace.organization.id).maybeSingle();
  if (!owned) return { ok: false, error: "Produit introuvable." };
  const imageUrl = shopProductImageUrl({ supabaseUrl: requireSupabasePublicEnv().supabaseUrl, organizationId: workspace.organization.id, productId, path });
  if (!imageUrl) return { ok: false, error: "Photo invalide." };
  const { error: updateError } = await supabase.from("products").update({
    shop_image_path: path,
    shop_image_url: imageUrl,
    updated_at: new Date().toISOString(),
  }).eq("id", productId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "La photo n'a pas été enregistrée.");
  revalidatePath("/boutique/produits");
  revalidatePath("/boutique");
  return { ok: true, url: imageUrl };
}

export async function updateShopProduct(productId: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const name = String(formData.get("name") ?? "").trim();
  const price = parseMad(String(formData.get("price") ?? ""));
  const taxRate = Number(String(formData.get("tax") ?? "0").replace(",", "."));
  if (!name || price == null || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return { ok: false, error: "Indiquez un nom, un prix et un taux." };
  const pricesIncludeTax = formData.get("pricesIncludeTax") === "1";
  const rateBp = Math.round(taxRate * 100);
  const ht = pricesIncludeTax ? roundDiv(price * 10000, 10000 + rateBp) : price;
  const ttc = pricesIncludeTax ? price : price + roundDiv(price * rateBp, 10000);
  const supabase = await createClient();
  const taxRateId = await findTaxRateId(supabase, taxRate);
  const { error: updateError } = await supabase.from("products").update({
    name,
    sku: String(formData.get("sku") ?? "").trim() || null,
    barcode: String(formData.get("barcode") ?? "").trim() || null,
    sale_price: ht / 100,
    sale_price_ht: ht / 100,
    sale_price_ttc: ttc / 100,
    tax_rate_id: taxRateId,
    updated_at: new Date().toISOString(),
  }).eq("id", productId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "Le produit n'a pas été modifié.");
  revalidatePath("/boutique/produits");
  revalidatePath("/boutique");
  return { ok: true };
}

export async function createShopProduct(formData: FormData): Promise<{ ok: boolean; error?: string; id?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  return insertShopProduct(workspace, formData);
}

export async function importShopProducts(csv: string, pricesIncludeTax: boolean): Promise<{ ok: boolean; error?: string; count?: number }> {
  const { error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const parsed = parseProductCsv(csv);
  if (parsed.rows.length === 0) return { ok: false, error: parsed.errors[0] ?? "Aucune ligne." };
  let count = 0;
  for (const row of parsed.rows) {
    const form = new FormData();
    form.set("name", row.name);
    form.set("sku", row.sku ?? "");
    form.set("barcode", row.barcode ?? "");
    form.set("price", row.salePrice || "0");
    form.set("cost", row.purchasePrice || "0");
    form.set("stock", row.stock || "0");
    form.set("min", row.minStock || "0");
    form.set("tax", row.taxRate || "0");
    form.set("pricesIncludeTax", pricesIncludeTax ? "1" : "0");
    const result = await createShopProduct(form);
    if (!result.ok) return { ok: false, error: result.error, count };
    count += 1;
  }
  return { ok: true, count };
}

export async function receiveShopStock(productId: string, variantId: string | null, quantity: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const qty = Number(quantity.replace(",", "."));
  if (!Number.isFinite(qty) || qty <= 0) return { ok: false, error: "Quantité invalide." };
  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("shop_receive_stock", {
    p_product_id: productId,
    p_variant_id: variantId,
    p_quantity_milli: Math.round(qty * 1000),
  });
  if (rpcError) return failure(rpcError, "La réception n'a pas été enregistrée.");
  revalidatePath("/boutique/stock");
  return { ok: true };
}

export async function createShopCustomer(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const limit = parseMad(String(formData.get("limit") ?? "0")) ?? 0;
  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("shop_save_customer", {
    p_name: String(formData.get("name") ?? ""),
    p_phone: String(formData.get("phone") ?? ""),
    p_ice: String(formData.get("ice") ?? ""),
    p_limit_centimes: limit,
  });
  if (rpcError) return failure(rpcError, "Le client n'a pas été créé.");
  revalidatePath("/boutique/clients");
  return { ok: true };
}

export async function collectShopCredit(customerId: string, amount: string, method: string): Promise<{ ok: boolean; error?: string }> {
  const { error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const centimes = parseMad(amount);
  if (centimes == null) return { ok: false, error: "Montant invalide." };
  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("shop_collect_credit", {
    p_customer_id: customerId,
    p_amount_centimes: centimes,
    p_method: method,
    p_note: "Règlement carnet",
  });
  if (rpcError) return failure(rpcError, "Le règlement n'a pas été enregistré.");
  revalidatePath("/boutique/clients");
  return { ok: true };
}

export type ShopCloseResult = {
  ok: boolean;
  error?: string;
  zNumber?: string;
  salesCount?: number;
  voidCount?: number;
  discountCentimes?: number;
  openingCentimes?: number;
  expectedCentimes?: number;
  countedCentimes?: number;
  differenceCentimes?: number;
  payments?: { method: string; amountCentimes: number }[];
  taxes?: { rate: number; htCentimes: number; taxCentimes: number }[];
};

export async function closeShopSession(counted: string, notes: string, managerPin = ""): Promise<ShopCloseResult> {
  try {
    const { workspace, error } = await sellerWorkspace();
    if (error) return { ok: false, error };
    const centimes = parseMad(counted);
    if (centimes == null) return { ok: false, error: "Montant invalide." };
    const supabase = await createClient();
    const managers = await supabase.from("shop_staff").select("id").eq("organization_id", workspace.organization.id).eq("role", "manager").eq("active", true).limit(1);
    if (!managers.error && (managers.data?.length ?? 0) > 0) {
      const check = await verifyShopPin(managerPin);
      if (!check.ok || check.role !== "manager") return { ok: false, error: "Le gérant doit confirmer la clôture." };
    }
    const { data, error: rpcError } = await supabase.rpc("shop_close_session", { p_counted_centimes: centimes, p_notes: notes });
    if (rpcError) return failure(rpcError, "close.failed");
    revalidatePath("/boutique");
    revalidatePath("/boutique/cloture");
    const summary = (data ?? {}) as { sessionId?: string; openingCentimes?: number; expectedCentimes?: number; countedCentimes?: number; differenceCentimes?: number };
    const report = await loadCloseReport(supabase, workspace.organization.id, summary.sessionId);
    return {
      ok: true,
      ...report,
      openingCentimes: Number(summary.openingCentimes ?? 0),
      expectedCentimes: Number(summary.expectedCentimes ?? 0),
      countedCentimes: Number(summary.countedCentimes ?? centimes),
      differenceCentimes: Number(summary.differenceCentimes ?? 0),
    };
  } catch (error) {
    if (isRedirect(error)) throw error;
    return { ok: false, error: "close.failed" };
  }
}

export async function saveShopIdentity(input: { legalName: string; address: string; city: string; ice: string; ifNumber: string; rc: string; tp: string }): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const legalName = input.legalName.trim();
  if (!legalName) return { ok: false, error: "Indiquez la raison sociale imprimée sur le ticket." };
  const ice = input.ice.trim();
  if (ice && !/^\d{15}$/.test(ice)) return { ok: false, error: "L'ICE doit contenir exactement 15 chiffres." };
  const supabase = await createClient();
  const { error: upsertError } = await supabase.from("company_settings").upsert({
    organization_id: workspace.organization.id,
    legal_name: legalName,
    address: input.address.trim() || null,
    city: input.city.trim() || null,
    ice: ice || null,
    if_number: input.ifNumber.trim() || null,
    rc: input.rc.trim() || null,
    tp: input.tp.trim() || null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "organization_id" });
  if (upsertError) return failure(upsertError, "L'identité n'a pas été enregistrée.");
  const { error: nameError } = await supabase.from("organizations").update({
    name: legalName,
    legal_name: legalName,
    ice: ice || null,
    updated_at: new Date().toISOString(),
  }).eq("id", workspace.organization.id);
  if (nameError) {
    await supabase.from("organizations").update({ name: legalName }).eq("id", workspace.organization.id);
  }
  revalidatePath("/boutique");
  revalidatePath("/boutique/parametres");
  return { ok: true };
}

async function loadCloseReport(supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, sessionId?: string) {
  const empty = { zNumber: "Z-1", salesCount: 0, voidCount: 0, discountCentimes: 0, payments: [] as { method: string; amountCentimes: number }[], taxes: [] as { rate: number; htCentimes: number; taxCentimes: number }[] };
  if (!sessionId) return empty;
  const { count } = await supabase.from("shop_sessions").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "closed");
  const { data: tickets } = await supabase.from("shop_tickets").select("id, status, kind, discount_total").eq("session_id", sessionId);
  const rows = tickets ?? [];
  const paid = rows.filter((ticket) => ticket.status === "paid" && ticket.kind !== "quote");
  const ids = paid.map((ticket) => ticket.id);
  const [{ data: payments }, { data: lines }] = ids.length === 0
    ? [{ data: [] }, { data: [] }]
    : await Promise.all([
      supabase.from("shop_payments").select("method, amount").in("ticket_id", ids),
      supabase.from("shop_ticket_lines").select("tax_rate, subtotal_ht, tax_amount").in("ticket_id", ids),
    ]);
  const byMethod = new Map<string, number>();
  for (const payment of payments ?? []) byMethod.set(payment.method, (byMethod.get(payment.method) ?? 0) + madToCentimes(payment.amount));
  const byRate = new Map<number, { rate: number; htCentimes: number; taxCentimes: number }>();
  for (const line of lines ?? []) {
    const rate = Number(line.tax_rate);
    const current = byRate.get(rate) ?? { rate, htCentimes: 0, taxCentimes: 0 };
    current.htCentimes += madToCentimes(line.subtotal_ht);
    current.taxCentimes += madToCentimes(line.tax_amount);
    byRate.set(rate, current);
  }
  return {
    zNumber: `Z-${String(count ?? 1).padStart(4, "0")}`,
    salesCount: paid.length,
    voidCount: rows.filter((ticket) => ticket.status === "void").length,
    discountCentimes: rows.reduce((sum, ticket) => sum + madToCentimes(ticket.discount_total), 0),
    payments: [...byMethod.entries()].map(([method, amountCentimes]) => ({ method, amountCentimes })),
    taxes: [...byRate.values()].sort((left, right) => right.rate - left.rate),
  };
}

async function findTaxRateId(supabase: Awaited<ReturnType<typeof createClient>>, rate: number): Promise<string | null> {
  const code = rate === 0 ? "VAT_EXEMPT" : `VAT_${rate}`;
  const { data: coded } = await supabase.from("tax_rates").select("id").eq("code", code).eq("is_active", true).is("archived_at", null).maybeSingle();
  if (coded?.id) return coded.id;
  const { data: rows } = await supabase.from("tax_rates").select("id, rate, code").eq("is_active", true).is("archived_at", null).eq("rate", rate).limit(5);
  const match = (rows ?? []).find((row) => Number(row.rate) === rate && (rate !== 0 || row.code === "VAT_EXEMPT")) ?? rows?.[0];
  return match?.id ?? null;
}

export async function saveShopSettings(width: 58 | 80, pricesIncludeTax: boolean, rates: { name: string; rate: number }[]): Promise<{ ok: boolean; error?: string }> {
  const { error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { error: rpcError } = await supabase.rpc("shop_save_settings", {
    p_width: width,
    p_prices_include_tax: pricesIncludeTax,
    p_rates: rates,
  });
  if (rpcError) return failure(rpcError, "Les paramètres n'ont pas été enregistrés.");
  revalidatePath("/boutique/parametres");
  return { ok: true };
}

const PRESET_CATEGORIES: Record<string, string[]> = {
  grocery: ["Épicerie", "Boissons", "Hygiène"],
  clothing: ["Homme", "Femme", "Enfant"],
  cafe: ["Boissons chaudes", "Boissons froides", "Viennoiseries"],
  restaurant: ["Entrées", "Plats", "Desserts"],
  bar: ["Softs", "Alcools", "Cocktails"],
  snack: ["Sandwichs", "Accompagnements", "Boissons"],
};

export async function applyShopPreset(kind: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const names = PRESET_CATEGORIES[kind];
  if (!names) return { ok: false, error: "Ce type de commerce n'existe pas." };
  const supabase = await createClient();
  const org = workspace.organization.id;
  await supabase.from("shop_settings").update({ business_type: kind }).eq("organization_id", org);
  for (const name of names) {
    const existing = await supabase.from("product_categories").select("id").eq("organization_id", org).eq("name", name).maybeSingle();
    if (!existing.data) await supabase.from("product_categories").insert({ organization_id: org, name });
  }
  if (kind === "cafe" || kind === "restaurant" || kind === "bar" || kind === "snack") {
    for (const zone of ["salle", "terrasse", "lounge"] as const) {
      for (const index of [1, 2, 3, 4]) {
        await supabase.from("shop_tables").upsert({ organization_id: org, zone, name: `${zone} ${index}`, status: "free" }, { onConflict: "organization_id,zone,name" });
      }
    }
  }
  revalidatePath("/boutique");
  return { ok: true };
}

export async function saveShopStaff(name: string, role: "cashier" | "server" | "manager", pin: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  if (!isShopPin(pin)) return { ok: false, error: "Le code doit contenir 4 à 6 chiffres." };
  const supabase = await createClient();
  const { error: insertError } = await supabase.from("shop_staff").insert({
    organization_id: workspace.organization.id,
    name: name.trim(),
    role,
    pin_hash: hashShopPin(workspace.organization.id, pin),
  });
  if (insertError) return failure(insertError, "Le code n'a pas été enregistré.");
  return { ok: true };
}

export async function verifyShopPin(pin: string): Promise<{ ok: boolean; error?: string; name?: string; role?: "cashier" | "server" | "manager" }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  if (!isShopPin(pin)) return { ok: false, error: "Code incorrect." };
  const supabase = await createClient();
  const { data, error: readError } = await supabase.from("shop_staff").select("name, role").eq("organization_id", workspace.organization.id).eq("pin_hash", hashShopPin(workspace.organization.id, pin)).eq("active", true).maybeSingle();
  if (readError) return failure(readError, "Le code n'a pas pu être vérifié.");
  if (!data) return { ok: false, error: "Code incorrect." };
  return { ok: true, name: data.name, role: data.role };
}

export async function setShopTableStatus(tableId: string, status: "free" | "occupied" | "topay", serverName: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { error: updateError } = await supabase.from("shop_tables").update({ status, server_name: serverName || null }).eq("id", tableId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "La table n'a pas été mise à jour.");
  revalidatePath("/boutique/salle");
  return { ok: true };
}
