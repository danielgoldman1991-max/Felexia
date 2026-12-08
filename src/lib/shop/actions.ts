"use server";

import { revalidatePath } from "next/cache";

function revalidateShopPath(path: "/boutique" | `/boutique/${string}`) {
  revalidatePath(path);
  revalidatePath(path === "/boutique" ? "/shop/app" : `/shop/app${path.slice("/boutique".length)}`);
}
import { createClient } from "@/lib/supabase/server";
import { requireSupabasePublicEnv } from "@/lib/env";
import { requireActiveWorkspace } from "@/lib/auth";
import {
  isShopOwnerRole,
  isShopProductImagePath,
  isShopSellerRole,
  madToCentimes,
  shopPresetById,
  shopProductImageUrl,
  parseMad,
  parseProductCsv,
  roundDiv,
  type CsvProductRow,
  shopErrorKey,
  type ShopCheckoutResult,
  type ShopTicketPayload,
} from "@shop/core";

function failure(error: { message?: string } | null, fallback: string): { ok: false; error: string } {
  const message = error?.message ?? "";
  if (message.includes("SHOP_MANAGER_REQUIRED")) return { ok: false, error: "lock.manager" };
  if (message.includes("SHOP_PIN_LOCKED")) return { ok: false, error: "lock.locked" };
  const invalid = message.match(/SHOP_PIN_INVALID(?::(\d+))?/);
  if (invalid) return { ok: false, error: invalid[1] != null ? `lock.invalid:${invalid[1]}` : "lock.invalid" };
  const key = shopErrorKey(message);
  if (key) return { ok: false, error: key };
  if (/duplicate key|unique constraint/i.test(message)) return { ok: false, error: "Ce code-barres existe déjà." };
  return { ok: false, error: fallback };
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
  let ticketWidthMm = payload.ticketWidthMm;
  if (ticketWidthMm !== 58 && ticketWidthMm !== 80) {
    const { data: settings } = await supabase.from("shop_settings").select("ticket_width_mm").eq("organization_id", workspace.organization.id).maybeSingle();
    ticketWidthMm = settings?.ticket_width_mm === 58 ? 58 : 80;
  }
  const { data, error: rpcError } = await supabase.rpc("shop_save_ticket", {
    p_payload: { ...payload, organizationId: workspace.organization.id, ticketWidthMm },
  });
  if (rpcError) return failure(rpcError, "La vente n'a pas été enregistrée.");
  const result = data as Omit<ShopCheckoutResult, "ok"> & { error?: string };
  if (result?.error) return failure({ message: result.error }, "La vente n'a pas été enregistrée.");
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

async function ensureShopCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  userId: string,
  name: string,
): Promise<{ id: string; name: string } | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const found = await supabase.from("product_categories").select("id, name").eq("organization_id", organizationId).ilike("name", trimmed).limit(1);
  if (found.data?.[0]?.id) return { id: found.data[0].id, name: found.data[0].name };
  const created = await supabase.from("product_categories").insert({
    organization_id: organizationId,
    name: trimmed,
    type: "mixed",
    status: "active",
    created_by: userId,
  }).select("id, name").maybeSingle();
  if (created.data?.id) return { id: created.data.id, name: created.data.name };
  const again = await supabase.from("product_categories").select("id, name").eq("organization_id", organizationId).ilike("name", trimmed).limit(1);
  return again.data?.[0]?.id ? { id: again.data[0].id, name: again.data[0].name } : null;
}

async function resolveShopCategory(
  supabase: Awaited<ReturnType<typeof createClient>>,
  organizationId: string,
  userId: string,
  formData: FormData,
): Promise<{ id: string; name: string } | null> {
  const typed = String(formData.get("categoryName") ?? "").trim();
  if (typed) return ensureShopCategory(supabase, organizationId, userId, typed);
  const id = String(formData.get("categoryId") ?? "").trim();
  if (!id) return null;
  const row = await supabase.from("product_categories").select("id, name").eq("organization_id", organizationId).eq("id", id).maybeSingle();
  return row.data?.id ? { id: row.data.id, name: row.data.name } : null;
}

async function insertShopProduct(workspace: Awaited<ReturnType<typeof requireActiveWorkspace>>, formData: FormData, revalidate = true): Promise<{ ok: boolean; error?: string; id?: string; categoryId?: string | null; category?: string | null }> {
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
  const [taxRateId, category] = await Promise.all([
    findTaxRateId(supabase, taxRate),
    resolveShopCategory(supabase, workspace.organization.id, workspace.userId, formData),
  ]);
  const { data: created, error: insertError } = await supabase.from("products").insert({
    organization_id: workspace.organization.id,
    category_id: category?.id ?? null,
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
  const extraPromise = saveCatalogExtras(supabase, workspace.organization.id, createdId, formData);
  const stockPromise = !variant && stock > 0
    ? supabase.rpc("shop_receive_stock", {
      p_product_id: createdId,
      p_variant_id: null,
      p_quantity_milli: Math.round(stock * 1000),
    })
    : Promise.resolve({ error: null });
  const [extraError, stockResult] = await Promise.all([extraPromise, stockPromise]);
  if (extraError) return failure(extraError, "Le produit est créé, mais les prix avancés n'ont pas été enregistrés.");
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
  } else if (stockResult.error) return failure(stockResult.error, "Le stock initial n'a pas été enregistré.");
  if (revalidate) revalidateShopPath("/boutique/produits");
  return { ok: true, id: createdId, categoryId: category?.id ?? null, category: category?.name ?? null };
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
  revalidateShopPath("/boutique/produits");
  return { ok: true, url: imageUrl };
}

export async function updateShopProduct(productId: string, formData: FormData): Promise<{ ok: boolean; error?: string; categoryId?: string | null; category?: string | null }> {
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
  const [taxRateId, category] = await Promise.all([
    findTaxRateId(supabase, taxRate),
    resolveShopCategory(supabase, workspace.organization.id, workspace.userId, formData),
  ]);
  const typedCategory = String(formData.get("categoryName") ?? "").trim();
  const categoryPatch = typedCategory
    ? (category ? { category_id: category.id } : {})
    : formData.has("categoryId") ? { category_id: category?.id ?? null } : {};
  const { error: updateError } = await supabase.from("products").update({
    name,
    ...categoryPatch,
    sku: String(formData.get("sku") ?? "").trim() || null,
    barcode: String(formData.get("barcode") ?? "").trim() || null,
    sale_price: ht / 100,
    sale_price_ht: ht / 100,
    sale_price_ttc: ttc / 100,
    tax_rate_id: taxRateId,
    updated_at: new Date().toISOString(),
  }).eq("id", productId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "Le produit n'a pas été modifié.");
  const extraError = await saveCatalogExtras(supabase, workspace.organization.id, productId, formData);
  if (extraError) return failure(extraError, "Les prix avancés n'ont pas été enregistrés.");
  const stockTarget = String(formData.get("stockTarget") ?? "").trim();
  if (stockTarget) {
    const qty = Number(stockTarget.replace(",", "."));
    if (!Number.isFinite(qty) || qty < 0) return { ok: false, error: "Stock invalide." };
    const variantId = String(formData.get("variantId") ?? "").trim() || null;
    const stockWrite = await supabase.rpc("shop_set_stock", { p_product_id: productId, p_target_milli: Math.round(qty * 1000), p_variant_id: variantId });
    if (stockWrite.error) {
      if ((stockWrite.error.message ?? "").includes("SHOP_VARIANT")) return { ok: false, error: "Cet article a des variantes. Ajustez le stock de chaque variante." };
      const stockError = failure(stockWrite.error, "Le stock n'a pas été ajusté.");
      if (stockError.error === "common.migration") return { ok: false, error: "Le produit est modifié, mais le stock attend la migration 167." };
      return stockError;
    }
  }
  if (formData.get("skipRevalidate") !== "1") {
    revalidateShopPath("/boutique/produits");
    revalidateShopPath("/boutique/stock");
  }
  return { ok: true, categoryId: category?.id ?? null, category: category?.name ?? null };
}

export async function createShopCategory(name: string): Promise<{ ok: boolean; error?: string; id?: string; name?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const category = await ensureShopCategory(supabase, workspace.organization.id, workspace.userId, name);
  if (!category) return { ok: false, error: "La catégorie n'a pas été créée." };
  revalidateShopPath("/boutique/produits");
  return { ok: true, id: category.id, name: category.name };
}

export async function createShopProduct(formData: FormData): Promise<{ ok: boolean; error?: string; id?: string; categoryId?: string | null; category?: string | null }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  return insertShopProduct(workspace, formData);
}

export type ShopImportIssue = { line: number; message: string };
export type ShopImportResult = { ok: boolean; created: number; updated: number; skipped: number; errors: ShopImportIssue[] };

function csvRate(value: string): number | null {
  const cleaned = value.replace("%", "").trim().replace(",", ".");
  if (!cleaned) return 0;
  const rate = Number(cleaned);
  return Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : null;
}

function csvForm(row: CsvProductRow, pricesIncludeTax: boolean, tax: number): FormData {
  const form = new FormData();
  form.set("name", row.name);
  form.set("sku", row.sku ?? "");
  form.set("barcode", row.barcode ?? "");
  form.set("price", row.salePrice || "0");
  form.set("cost", row.purchasePrice || "0");
  form.set("stock", row.stock || "0");
  form.set("min", row.minStock || "0");
  form.set("tax", String(tax));
  form.set("unit", row.unit || "pièce");
  if (row.category.trim()) form.set("categoryName", row.category.trim());
  form.set("packQty", row.packQty || "");
  form.set("packPrice", row.packPrice || "");
  form.set("packBarcode", row.packBarcode ?? "");
  form.set("pricesIncludeTax", pricesIncludeTax ? "1" : "0");
  if (row.stock.trim()) form.set("stockTarget", row.stock.trim());
  return form;
}

function escapeIlike(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

async function findShopProductId(supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, barcode: string | null, name: string): Promise<{ id: string | null; error?: string }> {
  const code = barcode?.trim() ?? "";
  const exactName = name.trim();
  if (code) {
    const byBarcode = await supabase.from("products").select("id").eq("organization_id", organizationId).eq("barcode", code).is("archived_at", null).limit(2);
    if (byBarcode.error) return { id: null, error: "La recherche par code-barres a échoué." };
    const rows = byBarcode.data ?? [];
    if (rows.length > 1) return { id: null, error: "Plusieurs articles ont ce code-barres." };
    return { id: rows[0]?.id ?? null };
  }
  const named = await supabase.from("products").select("id, name").eq("organization_id", organizationId).ilike("name", escapeIlike(exactName)).is("archived_at", null).limit(10);
  if (named.error) return { id: null, error: "La recherche par nom a échoué." };
  const exact = (named.data ?? []).filter((row) => row.name.trim().toLocaleLowerCase("fr") === exactName.toLocaleLowerCase("fr"));
  if (exact.length > 1) return { id: null, error: "Plusieurs articles portent ce nom." };
  return { id: exact[0]?.id ?? null };
}

export async function importShopProductBatch(rows: CsvProductRow[], pricesIncludeTax: boolean, firstLine: number): Promise<ShopImportResult> {
  const { workspace, error } = await ownerWorkspace();
  const result: ShopImportResult = { ok: !error, created: 0, updated: 0, skipped: 0, errors: [] };
  if (error) return { ...result, ok: false, errors: [{ line: firstLine, message: error }] };
  const supabase = await createClient();
  for (const [offset, row] of rows.entries()) {
    const line = firstLine + offset;
    if (!row.name.trim()) {
      result.skipped += 1;
      result.errors.push({ line, message: "Nom manquant." });
      continue;
    }
    if (!row.salePrice.trim() || parseMad(row.salePrice) == null) {
      result.skipped += 1;
      result.errors.push({ line, message: row.salePrice.trim() ? "Prix invalide." : "Prix manquant." });
      continue;
    }
    const tax = csvRate(row.taxRate);
    if (tax == null) {
      result.skipped += 1;
      result.errors.push({ line, message: "TVA invalide." });
      continue;
    }
    const form = csvForm(row, pricesIncludeTax, tax);
    const match = await findShopProductId(supabase, workspace.organization.id, row.barcode, row.name.trim());
    if (match.error) {
      result.skipped += 1;
      result.errors.push({ line, message: match.error });
      continue;
    }
    if (match.id) form.set("skipRevalidate", "1");
    const saved = match.id
      ? await updateShopProduct(match.id, form)
      : await insertShopProduct(workspace, form, false);
    if (!saved.ok) {
      result.skipped += 1;
      result.errors.push({ line, message: saved.error ?? "Ligne ignorée." });
      continue;
    }
    if (match.id) result.updated += 1;
    else result.created += 1;
  }
  if (result.created + result.updated > 0) {
    revalidateShopPath("/boutique/produits");
    revalidateShopPath("/boutique/stock");
  }
  return result;
}

export async function importShopProducts(csv: string, pricesIncludeTax: boolean): Promise<ShopImportResult> {
  const parsed = parseProductCsv(csv);
  if (parsed.rows.length === 0) return { ok: false, created: 0, updated: 0, skipped: 0, errors: [{ line: 1, message: parsed.errors[0] ?? "Aucune ligne." }] };
  const result = await importShopProductBatch(parsed.rows, pricesIncludeTax, 2);
  result.errors = [...parsed.errors.map((message, index) => ({ line: index + 1, message })), ...result.errors];
  if (result.created + result.updated > 0) revalidateShopPath("/boutique/produits");
  return result;
}

const STARTER_CATALOGS: Record<string, CsvProductRow[]> = {
  grocery: [
    { name: "Pain", category: "Épicerie", salePrice: "2", purchasePrice: "0", taxRate: "0", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Lait 1 L", category: "Épicerie", salePrice: "8", purchasePrice: "0", taxRate: "0", unit: "L", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Œufs", category: "Épicerie", salePrice: "1,50", purchasePrice: "0", taxRate: "0", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "30", packPrice: "42", packBarcode: null },
    { name: "Huile 1 L", category: "Épicerie", salePrice: "18", purchasePrice: "0", taxRate: "0", unit: "L", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Sucre 1 kg", category: "Épicerie", salePrice: "10", purchasePrice: "0", taxRate: "0", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Farine 1 kg", category: "Épicerie", salePrice: "8", purchasePrice: "0", taxRate: "0", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Riz 1 kg", category: "Épicerie", salePrice: "12", purchasePrice: "0", taxRate: "0", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Semoule 1 kg", category: "Épicerie", salePrice: "9", purchasePrice: "0", taxRate: "0", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Tomates", category: "Épicerie", salePrice: "6", purchasePrice: "0", taxRate: "0", unit: "kg", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Olives", category: "Épicerie", salePrice: "40", purchasePrice: "0", taxRate: "20", unit: "kg", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Thé", category: "Épicerie", salePrice: "15", purchasePrice: "0", taxRate: "20", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Café", category: "Épicerie", salePrice: "40", purchasePrice: "0", taxRate: "20", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Eau 1,5 L", category: "Boissons", salePrice: "5", purchasePrice: "0", taxRate: "20", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Savon", category: "Hygiène", salePrice: "6", purchasePrice: "0", taxRate: "20", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
  ],
  cafe: [
    { name: "Café express", category: "Boissons chaudes", salePrice: "10", purchasePrice: "0", taxRate: "10", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Thé", category: "Boissons chaudes", salePrice: "8", purchasePrice: "0", taxRate: "10", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Eau minérale", category: "Boissons froides", salePrice: "5", purchasePrice: "0", taxRate: "20", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Jus d'orange", category: "Boissons froides", salePrice: "12", purchasePrice: "0", taxRate: "20", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
    { name: "Croissant", category: "Viennoiseries", salePrice: "6", purchasePrice: "0", taxRate: "10", unit: "pièce", barcode: null, sku: null, stock: "", minStock: "0", packQty: "", packPrice: "", packBarcode: null },
  ],
};

export async function seedShopStarterCatalog(kind: string): Promise<ShopImportResult> {
  const rows = STARTER_CATALOGS[kind] ?? STARTER_CATALOGS.grocery;
  const result = await importShopProductBatch(rows, true, 1);
  if (result.created + result.updated > 0) revalidateShopPath("/boutique/produits");
  return result;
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
  revalidateShopPath("/boutique/stock");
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
  revalidateShopPath("/boutique/clients");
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
  revalidateShopPath("/boutique/clients");
  return { ok: true };
}

export type ShopCloseResult = {
  ok: boolean;
  error?: string;
  zNumber?: string;
  salesCount?: number;
  voidCount?: number;
  discountCentimes?: number;
  tipCentimes?: number;
  serviceCentimes?: number;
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
    const { data, error: rpcError } = await supabase.rpc("shop_close_session", { p_counted_centimes: centimes, p_notes: notes, p_manager_pin: managerPin });
    if (rpcError) return failure(rpcError, "close.failed");
    if (data && typeof data === "object" && "error" in data && data.error) return failure({ message: String(data.error) }, "close.failed");
    revalidateShopPath("/boutique");
    revalidateShopPath("/boutique/cloture");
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
  revalidateShopPath("/boutique");
  revalidateShopPath("/boutique/parametres");
  return { ok: true };
}

async function loadCloseReport(supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, sessionId?: string) {
  const empty = { zNumber: "Z-1", salesCount: 0, voidCount: 0, discountCentimes: 0, tipCentimes: 0, serviceCentimes: 0, payments: [] as { method: string; amountCentimes: number }[], taxes: [] as { rate: number; htCentimes: number; taxCentimes: number }[] };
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
      supabase.from("shop_ticket_lines").select("tax_rate, subtotal_ht, tax_amount, total_ttc, sku, description").in("ticket_id", ids),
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
    tipCentimes: (lines ?? []).filter((line) => line.sku === "TIP").reduce((sum, line) => sum + madToCentimes(line.total_ttc), 0),
    serviceCentimes: (lines ?? []).filter((line) => line.sku === "SERVICE").reduce((sum, line) => sum + madToCentimes(line.total_ttc), 0),
    payments: [...byMethod.entries()].map(([method, amountCentimes]) => ({ method, amountCentimes })),
    taxes: [...byRate.values()].sort((left, right) => right.rate - left.rate),
  };
}

async function ensureShopUnit(supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, symbol: string): Promise<string | null> {
  if (!["kg", "g", "L", "pièce"].includes(symbol)) return null;
  const found = await supabase.from("units").select("id").eq("organization_id", organizationId).eq("symbol", symbol).limit(1);
  if (found.data?.[0]?.id) return found.data[0].id;
  const created = await supabase.from("units").insert({ organization_id: organizationId, name: symbol, symbol }).select("id").maybeSingle();
  return created.data?.id ?? null;
}

async function saveCatalogExtras(supabase: Awaited<ReturnType<typeof createClient>>, organizationId: string, productId: string, formData: FormData) {
  const pack = parseMad(String(formData.get("packPrice") ?? ""));
  const wholesale = parseMad(String(formData.get("wholesale") ?? ""));
  const semi = parseMad(String(formData.get("semi") ?? ""));
  const quantity = Number(String(formData.get("packQty") ?? "").replace(",", "."));
  const unit = String(formData.get("unit") ?? "");
  const soldByWeight = formData.get("weight") === "1" || unit === "kg" || unit === "g";
  const unitId = await ensureShopUnit(supabase, organizationId, unit);
  const detail: Record<string, string | null | number | boolean> = {};
  if (formData.has("shopVariant")) detail.shop_variant = String(formData.get("shopVariant") ?? "").trim().slice(0, 80) || null;
  if (formData.has("shopSerial")) detail.shop_serial = String(formData.get("shopSerial") ?? "").trim().slice(0, 80) || null;
  if (formData.has("shopLot")) detail.shop_lot = String(formData.get("shopLot") ?? "").trim().slice(0, 80) || null;
  if (formData.has("packBarcode") || formData.has("packQty") || formData.has("packPrice")) {
    detail.pack_barcode = String(formData.get("packBarcode") ?? "").trim() || null;
    detail.pack_quantity = Number.isFinite(quantity) && quantity > 0 ? quantity : null;
    detail.pack_price_ttc = pack == null ? null : pack / 100;
  }
  if (formData.has("wholesale") || formData.has("semi")) {
    detail.wholesale_price_ttc = wholesale == null ? null : wholesale / 100;
    detail.semi_wholesale_price_ttc = semi == null ? null : semi / 100;
  }
  const catalogPatch: Record<string, string | number | boolean | null> = {
    sold_by_weight: soldByWeight,
    ...(unitId ? { unit_id: unitId } : {}),
    ...detail,
  };
  const { error } = await supabase.from("products").update(catalogPatch).eq("id", productId).eq("organization_id", organizationId);
  if (error && (error.code === "PGRST204" || error.code === "42703" || /shop_variant|shop_serial|shop_lot|schema cache/i.test(error.message ?? ""))) {
    if (!("shop_variant" in detail) && !("shop_serial" in detail) && !("shop_lot" in detail)) return null;
    const withoutDetails = { ...catalogPatch };
    delete withoutDetails.shop_variant;
    delete withoutDetails.shop_serial;
    delete withoutDetails.shop_lot;
    const retry = await supabase.from("products").update(withoutDetails).eq("id", productId).eq("organization_id", organizationId);
    if (retry.error && (retry.error.code === "PGRST204" || retry.error.code === "42703" || /schema cache/i.test(retry.error.message ?? ""))) return null;
    return retry.error;
  }
  return error;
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
  revalidateShopPath("/boutique/parametres");
  revalidateShopPath("/boutique");
  return { ok: true };
}

export async function applyShopPreset(kind: string, withSamples = false, replaceSamples = false): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const preset = shopPresetById(kind);
  if (!preset) return { ok: false, error: "Ce type de commerce n'existe pas." };
  const supabase = await createClient();
  let presetError = (await supabase.rpc("shop_apply_preset", {
    p_org: workspace.organization.id,
    p_preset: preset.id,
    p_with_samples: withSamples,
    p_replace_samples: replaceSamples,
  })).error;
  const missingReplace = Boolean(presetError && /schema cache|could not find the function|p_replace_samples/i.test(presetError.message ?? ""));
  if (missingReplace && !replaceSamples) {
    presetError = (await supabase.rpc("shop_apply_preset", {
      p_org: workspace.organization.id,
      p_preset: preset.id,
      p_with_samples: withSamples,
    })).error;
  }
  if (presetError) {
    if (shopErrorKey(presetError.message ?? "") === "common.migration") {
      return { ok: false, error: "Appliquez la migration 170_shop_presets.sql, puis réessayez. Vos articles restent en place." };
    }
    return failure(presetError, "Le type de commerce n'a pas été enregistré.");
  }
  revalidateShopPath("/boutique");
  revalidateShopPath("/boutique/parametres");
  revalidateShopPath("/boutique/produits");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function saveShopStaff(name: string, role: "cashier" | "server" | "manager", pin: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await ownerWorkspace();
  if (error) return { ok: false, error };
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Indiquez un nom." };
  if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: "Le code doit contenir 4 à 6 chiffres." };
  const supabase = await createClient();
  const directory = await supabase.from("shop_staff_directory").select("name").eq("organization_id", workspace.organization.id);
  if (!directory.error && (directory.data ?? []).some((person) => person.name.trim().toLocaleLowerCase("fr") === trimmed.toLocaleLowerCase("fr"))) {
    return { ok: false, error: "Ce nom est déjà dans l'équipe." };
  }
  const { error: rpcError } = await supabase.rpc("shop_save_staff", { p_name: trimmed, p_role: role, p_pin: pin });
  if (rpcError) {
    if ((rpcError.message ?? "").includes("SHOP_STAFF_EXISTS")) return { ok: false, error: "Ce nom est déjà dans l'équipe." };
    return failure(rpcError, "Le code n'a pas été enregistré.");
  }
  revalidateShopPath("/boutique/parametres");
  revalidateShopPath("/boutique");
  return { ok: true };
}

export async function verifyShopPin(pin: string): Promise<{ ok: boolean; error?: string; name?: string; role?: "cashier" | "server" | "manager" }> {
  const { error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { data, error: rpcError } = await supabase.rpc("shop_verify_pin", { p_pin: pin });
  if (rpcError) {
    const locked = /SHOP_PIN_LOCKED:?(\d+)?/.exec(rpcError.message ?? "");
    if (locked) return { ok: false, error: `lock.locked:${locked[1] ?? "15"}` };
    return failure(rpcError, "lock.invalid");
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.name || !row.role) return { ok: false, error: "lock.invalid" };
  return { ok: true, name: row.name, role: row.role };
}

/** Records who is at the till. A missing migration leaves the screen session in place. */
export async function setShopStaffSession(name: string | null, role: string | null): Promise<void> {
  try {
    const { error } = await sellerWorkspace();
    if (error) return;
    const supabase = await createClient();
    await supabase.rpc("shop_set_staff_session", { p_name: name, p_role: role });
  } catch {
    // Migration 179 is applied separately. The till still shares the session in the browser.
  }
}

/** Remembers that this user locked the till. Clearing the lock is shop_unlock_till. */
export async function setShopTillLock(): Promise<void> {
  try {
    const { error } = await sellerWorkspace();
    if (error) return;
    const supabase = await createClient();
    await supabase.rpc("shop_set_till_lock", { p_locked: true });
  } catch {
    // Migration 180 is applied separately. Tickets still stay on the lock screen.
  }
}

/** Opens the till with a staff PIN. The server checks the code, clears the lock, and stores who opened it. */
export async function unlockShopTill(pin: string): Promise<{ ok: boolean; error?: string; name?: string; role?: "cashier" | "server" | "manager" }> {
  const { error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { data, error: rpcError } = await supabase.rpc("shop_unlock_till", { p_pin: pin });
  if (rpcError) {
    const locked = /SHOP_PIN_LOCKED:?(\d+)?/.exec(rpcError.message ?? "");
    if (locked) return { ok: false, error: `lock.locked:${locked[1] ?? "15"}` };
    if (/schema cache|could not find the function|shop_unlock_till/i.test(rpcError.message ?? "")) {
      return verifyShopPin(pin);
    }
    return failure(rpcError, "lock.invalid");
  }
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.name || (row.role !== "cashier" && row.role !== "server" && row.role !== "manager")) {
    return { ok: false, error: "lock.invalid" };
  }
  return { ok: true, name: row.name, role: row.role };
}

export async function createShopTable(zone: string, name: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  if (!["salle", "terrasse", "lounge"].includes(zone) || !name.trim()) return { ok: false, error: "Indiquez une zone et un nom." };
  const supabase = await createClient();
  const { error: insertError } = await supabase.from("shop_tables").insert({ organization_id: workspace.organization.id, zone, name: name.trim(), status: "free" });
  if (insertError) return failure(insertError, "La table n'a pas été créée.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function renameShopTable(tableId: string, name: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  if (!name.trim()) return { ok: false, error: "Indiquez un nom." };
  const supabase = await createClient();
  const { error: updateError } = await supabase.from("shop_tables").update({ name: name.trim() }).eq("id", tableId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "La table n'a pas été renommée.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function deleteShopTable(tableId: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { error: deleteError } = await supabase.from("shop_tables").delete().eq("id", tableId).eq("organization_id", workspace.organization.id);
  if (deleteError) return failure(deleteError, "La table n'a pas été supprimée.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function setKitchenOrderStatus(orderId: string, status: "queued" | "done"): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  if (status !== "queued" && status !== "done") return { ok: false, error: "Statut inconnu." };
  const supabase = await createClient();
  const patch = status === "queued" ? { status, created_at: new Date().toISOString() } : { status };
  const { error: updateError } = await supabase.from("shop_kitchen_orders").update(patch).eq("id", orderId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "La commande cuisine n'a pas été mise à jour.");
  revalidateShopPath("/boutique/cuisine");
  return { ok: true };
}

export async function clearKitchenOrders(): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { error: updateError } = await supabase.from("shop_kitchen_orders").update({ status: "done" }).eq("organization_id", workspace.organization.id).eq("status", "queued");
  if (updateError) return failure(updateError, "Les commandes n'ont pas été retirées.");
  revalidateShopPath("/boutique/cuisine");
  return { ok: true };
}

export async function closeShopTab(tableId: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const closed = await supabase.from("shop_tabs").update({ status: "paid" }).eq("organization_id", workspace.organization.id).eq("table_id", tableId).eq("status", "open");
  if (closed.error) return failure(closed.error, "L'addition n'a pas été fermée.");
  const freed = await supabase.from("shop_tables").update({ status: "free" }).eq("id", tableId).eq("organization_id", workspace.organization.id);
  if (freed.error) return failure(freed.error, "La table n'a pas été libérée.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function saveOpenTab(tableId: string, note: string, lines?: unknown[]): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const existing = await supabase.from("shop_tabs").select("id").eq("organization_id", workspace.organization.id).eq("table_id", tableId).eq("status", "open").maybeSingle();
  if (existing.error) return failure(existing.error, "L'addition n'a pas été ouverte.");
  const patch = lines ? { note, lines } : { note };
  const write = existing.data
    ? await supabase.from("shop_tabs").update(patch).eq("id", existing.data.id).eq("organization_id", workspace.organization.id)
    : await supabase.from("shop_tabs").insert({ organization_id: workspace.organization.id, table_id: tableId, status: "open", note, lines: lines ?? [] });
  if (write.error) return failure(write.error, "L'addition n'a pas été ouverte.");
  const occupied = await supabase.from("shop_tables").update({ status: "occupied" }).eq("id", tableId).eq("organization_id", workspace.organization.id);
  if (occupied.error) return failure(occupied.error, "La table n'a pas été marquée occupée.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function sendShopCourse(tableId: string, destination: "kitchen" | "bar", note: string, lines: { description: string; quantityMilli: number }[] = []): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const items = lines.filter((line) => line.description.trim() && line.quantityMilli > 0);
  if (items.length === 0 && !note.trim()) return { ok: false, error: "floor.empty" };
  const supabase = await createClient();
  const { data: table } = await supabase.from("shop_tables").select("name").eq("id", tableId).eq("organization_id", workspace.organization.id).maybeSingle();
  const course = items.length ? items.map((line) => ({ description: line.description, quantityMilli: line.quantityMilli, table: table?.name ?? "" })) : [{ description: note, quantityMilli: 1000, table: table?.name ?? "" }];
  const since = new Date(Date.now() - 120000).toISOString();
  const recent = await supabase.from("shop_kitchen_orders").select("lines").eq("organization_id", workspace.organization.id).eq("table_id", tableId).eq("destination", destination).eq("status", "queued").gte("created_at", since).order("created_at", { ascending: false }).limit(5);
  if (!recent.error && (recent.data ?? []).some((order) => JSON.stringify(order.lines) === JSON.stringify(course))) {
    revalidateShopPath("/boutique/cuisine");
    return { ok: true };
  }
  const { error: insertError } = await supabase.from("shop_kitchen_orders").insert({
    organization_id: workspace.organization.id,
    table_id: tableId,
    destination,
    status: "queued",
    lines: course,
  });
  if (insertError) return failure(insertError, "L'envoi cuisine n'a pas abouti.");
  revalidateShopPath("/boutique/cuisine");
  return { ok: true };
}

export async function transferShopTable(fromId: string, toId: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  if (!fromId || !toId || fromId === toId) return { ok: false, error: "Choisissez deux tables différentes." };
  const supabase = await createClient();
  const org = workspace.organization.id;
  const tabs = await supabase.from("shop_tabs").select("id, table_id, lines, note").eq("organization_id", org).eq("status", "open").in("table_id", [fromId, toId]);
  if (tabs.error) return failure(tabs.error, "Le transfert n'a pas abouti.");
  const from = (tabs.data ?? []).find((tab) => tab.table_id === fromId);
  const to = (tabs.data ?? []).find((tab) => tab.table_id === toId);
  const merged = [...(Array.isArray(from?.lines) ? from.lines : []), ...(Array.isArray(to?.lines) ? to.lines : [])];
  if (to) {
    const update = await supabase.from("shop_tabs").update({ lines: merged, note: [to.note, from?.note].filter(Boolean).join(" · ") || null }).eq("id", to.id).eq("organization_id", org);
    if (update.error) return failure(update.error, "Le transfert n'a pas abouti.");
    if (from) {
      const closed = await supabase.from("shop_tabs").update({ status: "paid", lines: [] }).eq("id", from.id).eq("organization_id", org);
      if (closed.error) return failure(closed.error, "Le transfert n'a pas abouti.");
    }
  } else if (from) {
    const update = await supabase.from("shop_tabs").update({ table_id: toId }).eq("id", from.id).eq("organization_id", org);
    if (update.error) return failure(update.error, "Le transfert n'a pas abouti.");
  }
  const freed = await supabase.from("shop_tables").update({ status: "free" }).eq("id", fromId).eq("organization_id", org);
  if (freed.error) return failure(freed.error, "Le transfert n'a pas abouti.");
  const occupied = await supabase.from("shop_tables").update({ status: "occupied" }).eq("id", toId).eq("organization_id", org);
  if (occupied.error) return failure(occupied.error, "Le transfert n'a pas abouti.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}

export async function setShopTableStatus(tableId: string, status: "free" | "occupied" | "topay", serverName: string): Promise<{ ok: boolean; error?: string }> {
  const { workspace, error } = await sellerWorkspace();
  if (error) return { ok: false, error };
  const supabase = await createClient();
  const { error: updateError } = await supabase.from("shop_tables").update({ status, server_name: serverName || null }).eq("id", tableId).eq("organization_id", workspace.organization.id);
  if (updateError) return failure(updateError, "La table n'a pas été mise à jour.");
  revalidateShopPath("/boutique/salle");
  return { ok: true };
}
