import { isShopOwnerRole } from "./access";
import { shopErrorKey } from "./catalog";
import { t, type ShopLocale } from "./i18n";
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

/** Hermes on Android has no global crypto. A client key only has to be a UUID. */
export function randomUuid(nextByte: () => number = () => Math.floor(Math.random() * 256)): string {
  const bytes = Array.from({ length: 16 }, nextByte);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.map((byte) => (byte & 0xff).toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function createSaleClientKey(randomUUID: () => string = randomUuid): string {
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
}, randomUUID: () => string = randomUuid): QuickProductDraft {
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

export type ShopRpcCall = {
  transportError?: string | null;
  data?: unknown;
};

export type ShopRpcFailure = { ok: false; code: string };
export type ShopTicketSuccess = { ok: true; ticketId: string; replayed: boolean };
export type ShopProductSuccess = { ok: true; id: string };

function trimmed(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length > 0 ? text : null;
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/** PostgREST does not raise when shop_save_ticket returns `{error}` in the JSON body. */
function embeddedError(call: ShopRpcCall): string | null {
  return trimmed(call.transportError) ?? trimmed(record(call.data)?.error);
}

/**
 * A sale or a refund is saved only when the body has a ticket id and no error field.
 * PIN, credit limit, stock and refund guards return `{error}` with HTTP 200.
 */
export function readTicketRpc(call: ShopRpcCall): ShopTicketSuccess | ShopRpcFailure {
  const code = embeddedError(call);
  if (code) return { ok: false, code };
  const ticketId = trimmed(record(call.data)?.ticketId);
  if (!ticketId || !isUuid(ticketId)) return { ok: false, code: "SHOP_TICKET" };
  return { ok: true, ticketId, replayed: record(call.data)?.replayed === true };
}

/** Refunds use the same shop_save_ticket body as a sale. */
export function readRefundRpc(call: ShopRpcCall): ShopTicketSuccess | ShopRpcFailure {
  return readTicketRpc(call);
}

/**
 * An owner or admin may refund without a code. A cashier, and any other member,
 * must send a manager PIN. The server still checks that code.
 */
export function cashierRefundGate(input: { role: string | null | undefined; managerPin: string | null | undefined }): "ok" | "SHOP_MANAGER_REQUIRED" {
  if (isShopOwnerRole(input.role)) return "ok";
  if ((input.managerPin ?? "").trim()) return "ok";
  return "SHOP_MANAGER_REQUIRED";
}

/** A quick-created product is a UUID string, or `{id}`. `{error}` is a failure. */
export function readProductRpc(call: ShopRpcCall): ShopProductSuccess | ShopRpcFailure {
  const code = embeddedError(call);
  if (code) return { ok: false, code };
  const direct = trimmed(call.data);
  if (direct && isUuid(direct)) return { ok: true, id: direct };
  const id = trimmed(record(call.data)?.id) ?? trimmed(record(call.data)?.productId);
  if (!id || !isUuid(id)) return { ok: false, code: "SHOP_PRODUCT" };
  return { ok: true, id };
}

export type ShopAccessDecision =
  | { state: "open"; organizationId: string | null }
  | { state: "disabled"; organizationId: string | null }
  | { state: "blocked"; code: string };

/**
 * The till opens only when shop_get_access confirms the company.
 * SHOP_DISABLED is the closed-shop screen. Any other error stays closed and can be retried.
 */
export function readShopAccess(call: ShopRpcCall): ShopAccessDecision {
  const body = record(call.data);
  const code = trimmed(call.transportError) ?? trimmed(body?.error);
  const organizationId = trimmed(body?.organizationId);
  if (code && /SHOP_DISABLED/i.test(code)) return { state: "disabled", organizationId };
  if (code) return { state: "blocked", code };
  if (body?.enabled === false) return { state: "disabled", organizationId };
  if (body?.enabled === true) return { state: "open", organizationId };
  return { state: "blocked", code: "SHOP_ACCESS" };
}

/** French and Arabic copy for a shop code. Unknown codes stay on the generic retry sentence. */
export function shopRpcNotice(locale: ShopLocale, code: string | null | undefined): string {
  const message = code ?? "";
  if (/SHOP_DISABLED/i.test(message)) return t(locale, "shop.disabled");
  if (/Invalid login|invalid_credentials|SHOP_MEMBERSHIP_REQUIRED/i.test(message)) return t(locale, "auth.failed");
  const attempts = /SHOP_PIN_INVALID:(\d+)/.exec(message);
  const mapped = shopErrorKey(message);
  const sentence = attempts
    ? `${t(locale, "lock.invalid")} ${t(locale, "lock.remaining")} ${attempts[1]}`
    : mapped
      ? t(locale, mapped)
      : t(locale, "sale.failed");
  return `${sentence} ${t(locale, "sale.kept")}`;
}
