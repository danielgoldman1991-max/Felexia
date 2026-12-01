import type { ShopLineDraft } from "./pricing";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Web caisse loads 300 sellable products. The phone asks for the same depth, one page at a time. */
export const SHOP_CATALOG_PAGE_SIZE = 60;
export const SHOP_CATALOG_TARGET = 300;

export type ShopRuntimeMode = "live" | "demo" | "config-error";

export type SaleCartState = {
  lines: ShopLineDraft[];
  clientKey: string;
};

export type QuickProductDraft = {
  id: string;
  name: string;
  barcode: string | null;
  priceCentimes: number;
  taxRate: number;
};

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/**
 * A release build without Supabase stays on the configuration screen.
 * The sample catalogue exists only while the packager sets __DEV__.
 */
export function shopRuntimeMode(input: { dev: boolean; configured: boolean }): ShopRuntimeMode {
  if (input.configured) return "live";
  if (input.dev) return "demo";
  return "config-error";
}

/** Supabase sessions exceed the 2 KiB SecureStore limit, so the long value stays in AsyncStorage. */
export function authSessionStore(byteLength: number): "secure" | "async" {
  return byteLength > 1800 ? "async" : "secure";
}

export function createSaleClientKey(randomUUID: () => string = () => crypto.randomUUID()): string {
  const key = randomUUID();
  if (!isUuid(key)) throw new Error("SHOP_CLIENT_KEY");
  return key;
}

export function canSubmitSale(lines: ShopLineDraft[]): boolean {
  return lines.some((line) => line.quantityMilli > 0 && line.description.trim().length > 0);
}

/**
 * A failed save keeps every line and the same client key, so the next tap retries
 * the same ticket. shop_save_ticket treats that key as idempotent.
 */
export function saleStateAfterAttempt(state: SaleCartState, outcome: { ok: boolean }, nextKey: string): SaleCartState {
  if (!outcome.ok) return { lines: state.lines, clientKey: state.clientKey };
  if (!isUuid(nextKey)) throw new Error("SHOP_CLIENT_KEY");
  return { lines: [], clientKey: nextKey };
}

export function newQuickProduct(input: {
  name: string;
  barcode: string | null;
  priceCentimes: number;
  taxRate?: number;
  id?: string;
}, randomUUID: () => string = () => crypto.randomUUID()): QuickProductDraft {
  const name = input.name.trim();
  const barcode = input.barcode?.trim() || null;
  if (!name || !Number.isInteger(input.priceCentimes) || input.priceCentimes < 0) throw new Error("SHOP_PAYLOAD");
  const id = input.id ?? randomUUID();
  if (!isUuid(id) || (barcode != null && id === barcode)) throw new Error("SHOP_PRODUCT_ID");
  const taxRate = input.taxRate ?? 20;
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) throw new Error("SHOP_PAYLOAD");
  return { id, name, barcode, priceCentimes: input.priceCentimes, taxRate };
}

export function catalogRange(page: number, pageSize = SHOP_CATALOG_PAGE_SIZE): { from: number; to: number } {
  const safePage = Number.isInteger(page) && page > 0 ? page : 0;
  const size = pageSize > 0 ? pageSize : SHOP_CATALOG_PAGE_SIZE;
  const from = safePage * size;
  return { from, to: from + size - 1 };
}

/** PostgREST `or` filter. Reserved characters are removed so a search cannot change the filter shape. */
export function catalogSearchFilter(query: string): string | null {
  const cleaned = query.trim().replace(/[%_,()"\\]/g, "").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  const pattern = `"%${cleaned}%"`;
  return `name.ilike.${pattern},sku.ilike.${pattern},barcode.ilike.${pattern}`;
}

export function barcodeLookupFilter(code: string): string | null {
  const cleaned = code.trim().replace(/[%_,()"\\]/g, "");
  if (!cleaned) return null;
  const value = `"${cleaned}"`;
  return `barcode.eq.${value},sku.eq.${value}`;
}

export function mergeCatalog<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const byId = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) byId.set(item.id, item);
  return [...byId.values()];
}

export function shopErrorCode(message: string | null | undefined): "disabled" | "auth" | "sale" | null {
  if (!message) return null;
  if (/SHOP_DISABLED/i.test(message)) return "disabled";
  if (/Invalid login|invalid_credentials|SHOP_MEMBERSHIP_REQUIRED/i.test(message)) return "auth";
  return "sale";
}
