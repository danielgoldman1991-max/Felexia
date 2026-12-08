import {
  barcodeLookupFilter,
  catalogRange,
  catalogSearchFilter,
  inferProductTaxRate,
  roundDiv,
  shopProductImageUrl,
  SHOP_CATALOG_PAGE_SIZE,
} from "../../../packages/shop-core/src/index";
import { shopSupabase, shopSupabaseUrl } from "./supabase";

export type Product = {
  id: string;
  name: string;
  barcode: string | null;
  priceCentimes: number;
  taxRate: number;
  imageUrl: string | null;
};

type ProductRow = {
  id: string;
  name: string;
  barcode: string | null;
  sale_price_ht: number | string | null;
  sale_price_ttc: number | string | null;
  tax_rate?: { rate?: number | string | null } | { rate?: number | string | null }[] | null;
  shop_image_path?: string | null;
  shop_image_url?: string | null;
};

const COLUMNS = "id, name, barcode, sku, sale_price_ht, sale_price_ttc, shop_image_path, shop_image_url, tax_rate:tax_rate_id(rate)";
const BASIC_COLUMNS = "id, name, barcode, sku, sale_price_ht, sale_price_ttc, tax_rate:tax_rate_id(rate)";

function mapRow(row: ProductRow): Product {
  const tax = Array.isArray(row.tax_rate) ? row.tax_rate[0] : row.tax_rate;
  const linked = tax?.rate == null ? null : Number(tax.rate);
  return {
    id: row.id,
    name: row.name,
    barcode: row.barcode,
    priceCentimes: Math.round(Number(row.sale_price_ttc) * 100),
    taxRate: linked != null && Number.isFinite(linked) ? linked : inferProductTaxRate(Number(row.sale_price_ht), Number(row.sale_price_ttc), [20, 10, 0]),
    imageUrl: shopProductImageUrl({
      supabaseUrl: shopSupabaseUrl,
      productId: row.id,
      path: typeof row.shop_image_path === "string" ? row.shop_image_path : null,
      storedUrl: typeof row.shop_image_url === "string" ? row.shop_image_url : null,
    }),
  };
}

async function selectPage(search: string, page: number, organizationId: string | null, columns: string) {
  if (!shopSupabase) return { data: null, error: { message: "config" } };
  const range = catalogRange(page, SHOP_CATALOG_PAGE_SIZE);
  let query = shopSupabase
    .from("products")
    .select(columns)
    .eq("status", "active")
    .is("archived_at", null)
    .order("name")
    .order("id")
    .range(range.from, range.to);
  if (columns.includes("is_sellable")) query = query.eq("is_sellable", true);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const filter = catalogSearchFilter(search);
  if (filter) query = query.or(filter);
  return query;
}

export async function fetchSellablePage(search: string, page: number, organizationId: string | null): Promise<{ rows: Product[]; hasMore: boolean; error: string | null }> {
  const rich = await selectPage(search, page, organizationId, `${COLUMNS}, is_sellable`);
  const richError = rich.error?.message ?? "";
  const selected = rich.error && /shop_image_(path|url)|is_sellable|column/i.test(richError)
    ? await selectPage(search, page, organizationId, BASIC_COLUMNS)
    : rich;
  if (selected.error) return { rows: [], hasMore: false, error: selected.error.message };
  const rows = ((selected.data ?? []) as unknown as ProductRow[]).map(mapRow);
  return { rows, hasMore: rows.length === SHOP_CATALOG_PAGE_SIZE, error: null };
}

export async function findSellableByCode(code: string, organizationId: string | null): Promise<{ product: Product | null; error: string | null }> {
  const filter = barcodeLookupFilter(code);
  if (!shopSupabase || !filter) return { product: null, error: null };
  let query = shopSupabase.from("products").select(COLUMNS).eq("status", "active").is("archived_at", null).or(filter).limit(5);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const first = await query;
  const selected = first.error && /shop_image_(path|url)|column/i.test(first.error.message)
    ? await shopSupabase.from("products").select(BASIC_COLUMNS).eq("status", "active").is("archived_at", null).or(filter).limit(5)
    : first;
  if (selected.error) return { product: null, error: selected.error.message };
  const row = ((selected.data ?? []) as unknown as ProductRow[])[0];
  return { product: row ? mapRow(row) : null, error: null };
}

/** Keep the stored tax rate. The price entered is TTC, matching the till. */
export async function updateSellableProduct(product: Product, organizationId: string | null, name: string, priceCentimes: number, barcode: string | null): Promise<string | null> {
  if (!shopSupabase) return "config";
  const rateBp = Math.round(product.taxRate * 100);
  const ht = roundDiv(priceCentimes * 10000, 10000 + rateBp) / 100;
  const ttc = priceCentimes / 100;
  let query = shopSupabase.from("products").update({
    name,
    barcode,
    sale_price: ht,
    sale_price_ht: ht,
    sale_price_ttc: ttc,
    updated_at: new Date().toISOString(),
  }).eq("id", product.id);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const { error } = await query;
  return error?.message ?? null;
}
