import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { creditBalance, inferProductTaxRate, isLowShopStock, madToCentimes, parseShopPresetProfile, shopProductImageUrl, shopSampleImage, shopStarterImageUrl, type CreditEntry, type ReportTicket, type ShopParty, type ShopPresetProfile } from "@shop/core";
import { getEnv } from "@/lib/env";

export type DeskProduct = {
  key: string;
  productId: string;
  variantId: string | null;
  name: string;
  sku: string | null;
  barcode: string | null;
  unit: string | null;
  priceCentimes: number;
  costCentimes: number;
  taxRate: number;
  imageUrl: string | null;
  trackStock: boolean;
  stockMilli: number;
  minStockMilli: number;
  low: boolean;
  category: string | null;
  categoryId?: string | null;
  shopVariant?: string | null;
  shopSerial?: string | null;
  shopLot?: string | null;
  soldByWeight?: boolean;
  packBarcode?: string | null;
  packQuantity?: number | null;
  packPriceCentimes?: number | null;
  wholesaleCentimes?: number | null;
  semiWholesaleCentimes?: number | null;
};

export type DeskCustomer = {
  id: string;
  name: string;
  phone: string | null;
  ice: string | null;
  limitCentimes: number;
  balanceCentimes: number;
};

export type ShopRate = { name: string; rate: number };

export type ShopSessionInfo = {
  openedAt: string;
  openedBy: string | null;
  openingCentimes: number;
};

export type ShopCompanyForm = {
  legalName: string;
  address: string;
  city: string;
  ice: string;
  ifNumber: string;
  rc: string;
  tp: string;
};

export type ShopScreenData = {
  missing: boolean;
  organizationId: string;
  organizationName: string;
  role: string | null;
  pricesIncludeTax: boolean;
  width: 58 | 80;
  storedTicketWidth: 58 | 80 | null;
  rates: ShopRate[];
  products: DeskProduct[];
  customers: DeskCustomer[];
  seller: ShopParty;
  company: ShopCompanyForm;
  session: ShopSessionInfo | null;
  businessType: string | null;
  profile: ShopPresetProfile | null;
  staff: { id: string; name: string; role: string }[];
  hasSale: boolean;
  categories: { id: string; name: string }[];
};

const DEFAULT_RATES: ShopRate[] = [
  { name: "20 %", rate: 20 },
  { name: "10 %", rate: 10 },
  { name: "Exonéré", rate: 0 },
];

export function shopMissing(error: { code?: string; message?: string } | null): boolean {
  const message = error?.message ?? "";
  return error?.code === "42P01" || error?.code === "PGRST205" || /shop_|product_variants|schema cache/i.test(message);
}

const PRODUCT_COLUMNS = "id, name, sku, barcode, sale_price_ht, sale_price_ttc, purchase_price_ht, track_stock, current_stock, min_stock, stock_alert_enabled, created_at, unit:unit_id(symbol), tax_rate:tax_rate_id(rate), category:category_id(id, name)";
const CATALOG_COLUMNS = "sold_by_weight, pack_barcode, pack_quantity, pack_price_ttc, wholesale_price_ttc, semi_wholesale_price_ttc";
const DETAIL_COLUMNS = "shop_variant, shop_serial, shop_lot";

async function loadSellableProducts(supabase: Awaited<ReturnType<typeof createClient>>, org: string) {
  const withDetails = await supabase.from("products").select(`${PRODUCT_COLUMNS}, shop_image_path, shop_image_url, ${CATALOG_COLUMNS}, ${DETAIL_COLUMNS}`).eq("organization_id", org).eq("status", "active").is("archived_at", null).eq("is_sellable", true).order("name").order("created_at", { ascending: false }).order("id").limit(300);
  if (!withDetails.error) return withDetails;
  const withCatalog = /shop_variant|shop_serial|shop_lot/i.test(withDetails.error.message)
    ? await supabase.from("products").select(`${PRODUCT_COLUMNS}, shop_image_path, shop_image_url, ${CATALOG_COLUMNS}`).eq("organization_id", org).eq("status", "active").is("archived_at", null).eq("is_sellable", true).order("name").order("created_at", { ascending: false }).order("id").limit(300)
    : withDetails;
  if (!withCatalog.error) return withCatalog;
  const withImage = await supabase.from("products").select(`${PRODUCT_COLUMNS}, shop_image_path, shop_image_url`).eq("organization_id", org).eq("status", "active").is("archived_at", null).eq("is_sellable", true).order("name").order("created_at", { ascending: false }).order("id").limit(300);
  if (!withImage.error) return withImage;
  if (!/shop_image_(path|url)|column/i.test(withImage.error.message)) return withImage;
  return supabase.from("products").select(PRODUCT_COLUMNS).eq("organization_id", org).eq("status", "active").is("archived_at", null).eq("is_sellable", true).order("name").order("created_at", { ascending: false }).order("id").limit(300);
}

function textField(product: object, key: string): string | null {
  if (!(key in product)) return null;
  const value = (product as Record<string, unknown>)[key];
  return typeof value === "string" && value ? value : null;
}

function numberField(product: object, key: string): number | null {
  if (!(key in product)) return null;
  const value = Number((product as Record<string, unknown>)[key]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function moneyField(product: object, key: string): number | null {
  const value = numberField(product, key);
  return value == null ? null : Math.round(value * 100);
}

function imageUrlOf(product: object, organizationId: string, productId: string): string | null {
  const storedUrl = textField(product, "shop_image_url");
  const starter = shopStarterImageUrl(textField(product, "shop_image_path")) ?? shopStarterImageUrl(storedUrl);
  if (starter) return starter;
  const built = shopProductImageUrl({
    supabaseUrl: getEnv().supabaseUrl,
    organizationId,
    productId,
    path: textField(product, "shop_image_path"),
    storedUrl,
  });
  if (built) return built;
  if (!storedUrl) return null;
  try {
    const url = new URL(storedUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.pathname.includes("/shop-product-images/")) return null;
    if (!url.pathname.toLowerCase().includes(productId.toLowerCase())) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function relation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function loadShopScreen(): Promise<ShopScreenData> {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const org = workspace.organization.id;
  const settingsSelect = "ticket_width_mm, prices_include_tax, enabled_rates, business_type, preset_profile";
  const settingsRequest = supabase.from("shop_settings").select(settingsSelect).eq("organization_id", org).maybeSingle();
  const [{ data: settings, error: settingsError }, { data: company }, { data: products }, { data: parties }, { data: variants, error: variantError }, { data: credits, error: creditError }, { data: openSession, error: sessionError }, { data: staffRows }, { count: saleCount }, { data: categoryRows }] = await Promise.all([
    settingsRequest.then(async (result) => {
      if (result.error && /preset_profile/i.test(result.error.message ?? "")) {
        return supabase.from("shop_settings").select("ticket_width_mm, prices_include_tax, enabled_rates, business_type").eq("organization_id", org).maybeSingle();
      }
      return result;
    }),
    supabase.from("company_settings").select("legal_name, ice, if_number, rc, tp, address, city").eq("organization_id", org).maybeSingle(),
    loadSellableProducts(supabase, org),
    supabase.from("third_parties").select("id, name, phone, mobile, whatsapp, ice, credit_limit").eq("organization_id", org).in("type", ["customer", "both"]).eq("status", "active").is("archived_at", null).order("name").limit(300),
    supabase.from("product_variants").select("id, product_id, name, sku, barcode, sale_price_ht, stock_quantity").eq("organization_id", org).eq("status", "active").is("archived_at", null),
    supabase.from("shop_credit_entries").select("third_party_id, direction, amount").eq("organization_id", org),
    supabase.from("shop_sessions").select("opened_at, opening_float, opened_by").eq("organization_id", org).eq("status", "open").order("opened_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("shop_staff_directory").select("id, name, role").eq("organization_id", org).order("name"),
    supabase.from("shop_tickets").select("id", { count: "exact", head: true }).eq("organization_id", org),
    supabase.from("product_categories").select("id, name").eq("organization_id", org).eq("status", "active").is("archived_at", null).order("name"),
  ]);
  const missing = shopMissing(settingsError) || shopMissing(variantError) || shopMissing(creditError) || shopMissing(sessionError);
  const pricesIncludeTax = settings?.prices_include_tax ?? true;
  const rates = Array.isArray(settings?.enabled_rates) ? settings.enabled_rates as ShopRate[] : DEFAULT_RATES;
  const variantRows = (variants ?? []) as { id: string; product_id: string; name: string; sku: string | null; barcode: string | null; sale_price_ht: number | null; stock_quantity: number }[];
  const byProduct = new Map<string, typeof variantRows>();
  for (const variant of variantRows) {
    const list = byProduct.get(variant.product_id) ?? [];
    list.push(variant);
    byProduct.set(variant.product_id, list);
  }
  const deskProducts: DeskProduct[] = [];
  for (const product of products ?? []) {
    const tax = relation(product.tax_rate as { rate: number } | { rate: number }[] | null);
    const unit = relation(product.unit as { symbol: string } | { symbol: string }[] | null);
    const linked = tax?.rate == null ? null : Number(tax.rate);
    const rate = linked != null && Number.isFinite(linked)
      ? linked
      : inferProductTaxRate(Number(product.sale_price_ht), Number(product.sale_price_ttc), rates.map((item) => item.rate));
    const categoryRow = relation(product.category as { id?: string; name?: string } | { id?: string; name?: string }[] | null);
    const ownVariants = byProduct.get(product.id) ?? [];
    const minStockMilli = Math.round(Math.max(0, Number(product.min_stock) || 0) * 1000);
    const productStockMilli = Math.round(Number(product.current_stock) * 1000);
    const base = {
      productId: product.id,
      unit: unit?.symbol ?? null,
      costCentimes: madToCentimes(product.purchase_price_ht),
      taxRate: rate,
      imageUrl: imageUrlOf(product, org, product.id) ?? shopSampleImage(typeof settings?.business_type === "string" ? settings.business_type : null, String(product.name ?? "")),
      trackStock: Boolean(product.track_stock),
      minStockMilli,
      low: isLowShopStock(productStockMilli, minStockMilli, Boolean(product.track_stock)),
      category: categoryRow?.name ?? null,
      categoryId: categoryRow?.id ?? null,
      shopVariant: textField(product, "shop_variant"),
      shopSerial: textField(product, "shop_serial"),
      shopLot: textField(product, "shop_lot"),
      soldByWeight: Boolean((product as { sold_by_weight?: boolean }).sold_by_weight),
      packBarcode: textField(product, "pack_barcode"),
      packQuantity: numberField(product, "pack_quantity"),
      packPriceCentimes: moneyField(product, "pack_price_ttc"),
      wholesaleCentimes: moneyField(product, "wholesale_price_ttc"),
      semiWholesaleCentimes: moneyField(product, "semi_wholesale_price_ttc"),
    };
    if (ownVariants.length === 0) {
      deskProducts.push({
        ...base,
        key: product.id,
        variantId: null,
        name: product.name,
        sku: product.sku,
        barcode: product.barcode,
        priceCentimes: madToCentimes(pricesIncludeTax ? product.sale_price_ttc || product.sale_price_ht : product.sale_price_ht),
        stockMilli: productStockMilli,
      });
    } else {
      for (const variant of ownVariants) {
        deskProducts.push({
          ...base,
          key: variant.id,
          variantId: variant.id,
          name: `${product.name} · ${variant.name}`,
          sku: variant.sku ?? product.sku,
          barcode: variant.barcode ?? product.barcode,
          priceCentimes: madToCentimes(variant.sale_price_ht ?? product.sale_price_ht),
          stockMilli: Math.round(Number(variant.stock_quantity) * 1000),
          low: isLowShopStock(Math.round(Number(variant.stock_quantity) * 1000), minStockMilli, Boolean(product.track_stock)),
        });
      }
    }
  }
  deskProducts.sort((left, right) => left.name.localeCompare(right.name, "fr", { sensitivity: "base" }) || left.key.localeCompare(right.key));
  const entries = (credits ?? []) as { third_party_id: string; direction: "debit" | "credit"; amount: number }[];
  const customers: DeskCustomer[] = (parties ?? []).map((party) => {
    const partyEntries: CreditEntry[] = entries.filter((entry) => entry.third_party_id === party.id).map((entry, index) => ({
      id: `${party.id}-${index}`,
      at: "",
      direction: entry.direction,
      amountCentimes: madToCentimes(entry.amount),
      label: "",
      ticketNumber: null,
    }));
    return {
      id: party.id,
      name: party.name,
      phone: party.whatsapp || party.mobile || party.phone,
      ice: party.ice,
      limitCentimes: madToCentimes(party.credit_limit),
      balanceCentimes: creditBalance(partyEntries),
    };
  });
  let openedBy: string | null = null;
  if (openSession?.opened_by) {
    const { data: profile } = await supabase.from("profiles").select("full_name, first_name, last_name").eq("id", openSession.opened_by).maybeSingle();
    const named = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim();
    openedBy = profile?.full_name?.trim() || named || null;
  }
  return {
    missing,
    organizationId: org,
    organizationName: workspace.organization.name,
    role: workspace.role,
    pricesIncludeTax,
    width: settings?.ticket_width_mm === 58 ? 58 : 80,
    storedTicketWidth: settings ? (settings.ticket_width_mm === 58 ? 58 : 80) : null,
    rates,
    products: deskProducts,
    customers,
    seller: {
      name: company?.legal_name || workspace.organization.name,
      ice: company?.ice ?? null,
      ifNumber: company?.if_number ?? null,
      rc: company?.rc ?? null,
      tp: company?.tp ?? null,
      address: [company?.address, company?.city].filter(Boolean).join(", ") || null,
    },
    company: {
      legalName: company?.legal_name || workspace.organization.name,
      address: company?.address ?? "",
      city: company?.city ?? "",
      ice: company?.ice ?? "",
      ifNumber: company?.if_number ?? "",
      rc: company?.rc ?? "",
      tp: company?.tp ?? "",
    },
    session: openSession ? {
      openedAt: openSession.opened_at,
      openedBy,
      openingCentimes: madToCentimes(openSession.opening_float),
    } : null,
    businessType: typeof settings?.business_type === "string" ? settings.business_type : null,
    profile: parseShopPresetProfile("preset_profile" in (settings ?? {}) ? (settings as { preset_profile?: unknown }).preset_profile : null),
    staff: (staffRows ?? []).map((person) => ({ id: person.id, name: person.name, role: person.role })),
    hasSale: (saleCount ?? 0) > 0,
    categories: (categoryRows ?? []).filter((row) => row.id && row.name).map((row) => ({ id: row.id, name: row.name })),
  };
}

export async function loadShopActivity(): Promise<{ screen: ShopScreenData; tickets: ReportTicket[] }> {
  const screen = await loadShopScreen();
  if (screen.missing) return { screen, tickets: [] };
  const supabase = await createClient();
  const { data: tickets, error } = await supabase.from("shop_tickets").select("id, number, invoice_number, created_at, status, kind, total_ttc, tax_total, session_id, parent_ticket_id, third_party_id, prices_include_tax, discount_rate").eq("organization_id", screen.organizationId).order("created_at", { ascending: false }).limit(200);
  if (error || !tickets?.length) return { screen, tickets: [] };
  const ids = tickets.map((ticket) => ticket.id);
  const [{ data: lines }, { data: payments }] = await Promise.all([
    supabase.from("shop_ticket_lines").select("ticket_id, description, quantity, total_ttc, direction, product_id, variant_id, unit_name, unit_price, tax_rate, discount_rate, track_stock, sku, barcode").in("ticket_id", ids),
    supabase.from("shop_payments").select("ticket_id, method, amount").in("ticket_id", ids),
  ]);
  const costByProduct = new Map(screen.products.map((product) => [product.productId, product.costCentimes]));
  return {
    screen,
    tickets: tickets.map((ticket) => ({
      id: ticket.id,
      number: ticket.number,
      at: ticket.created_at,
      status: ticket.status,
      kind: ticket.kind,
      totalCentimes: madToCentimes(ticket.total_ttc),
      taxCentimes: madToCentimes(ticket.tax_total),
      sessionId: ticket.session_id,
      invoiceNumber: ticket.invoice_number,
      parentTicketId: ticket.parent_ticket_id,
      customerId: ticket.third_party_id,
      pricesIncludeTax: ticket.prices_include_tax ?? true,
      ticketDiscountRate: Number(ticket.discount_rate) || 0,
      lines: (lines ?? []).filter((line) => line.ticket_id === ticket.id).map((line) => {
        const quantityMilli = Math.round(Number(line.quantity) * 1000);
        return {
          description: line.description,
          quantityMilli,
          totalCentimes: madToCentimes(line.total_ttc),
          costCentimes: costByProduct.get(line.product_id) ?? 0,
          direction: line.direction,
          productId: line.product_id,
          variantId: line.variant_id,
          taxRate: Number(line.tax_rate) || 0,
          discountRate: Number(line.discount_rate) || 0,
          unit: line.unit_name,
          trackStock: Boolean(line.track_stock),
          unitPriceCentimes: line.unit_price == null ? (quantityMilli > 0 ? Math.round(madToCentimes(line.total_ttc) * 1000 / quantityMilli) : madToCentimes(line.total_ttc)) : madToCentimes(line.unit_price),
          sku: line.sku,
          barcode: line.barcode,
        };
      }),
      payments: (payments ?? []).filter((payment) => payment.ticket_id === ticket.id).map((payment) => ({
        method: payment.method,
        amountCentimes: madToCentimes(payment.amount),
      })),
    })),
  };
}
