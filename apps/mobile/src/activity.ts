import {
  madToCentimes,
  shopDayClose,
  type ReportTicket,
} from "../../../packages/shop-core/src/index";
import { shopSupabase } from "./supabase";

const METHODS = new Set(["cash", "card", "transfer", "cheque", "credit"]);
const STATUSES = new Set(["held", "quoted", "paid", "void", "converted"]);
const KINDS = new Set(["sale", "return", "exchange", "quote"]);

export type ShopDesk = {
  name: string | null;
  address: string | null;
  city: string | null;
  ice: string | null;
  email: string | null;
  session: { id: string; openingCentimes: number } | null;
};

export type TillStaff = { name: string; role: "cashier" | "server" | "manager" };

export function localShopDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function localStamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${localShopDay(date)}T12:00:00`;
}

export function dayClose(tickets: ReportTicket[], session: ShopDesk["session"], day = localShopDay()) {
  return shopDayClose(tickets, day, session);
}

type TicketRow = {
  id: string;
  number: string | null;
  created_at: string;
  status: string;
  kind: string;
  total_ttc: number | string | null;
  tax_total: number | string | null;
  session_id: string | null;
  parent_ticket_id: string | null;
  third_party_id: string | null;
  prices_include_tax: boolean | null;
  discount_rate: number | string | null;
};

type LineRow = {
  ticket_id: string;
  description: string | null;
  quantity: number | string | null;
  total_ttc: number | string | null;
  direction: string | null;
  product_id: string | null;
  variant_id: string | null;
  unit_name: string | null;
  unit_price: number | string | null;
  tax_rate: number | string | null;
  discount_rate: number | string | null;
  track_stock: boolean | null;
  sku: string | null;
  barcode: string | null;
};

type PaymentRow = { ticket_id: string; method: string; amount: number | string | null };

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function loadShopDesk(organizationId: string | null, email: string | null): Promise<ShopDesk> {
  const empty: ShopDesk = { name: null, address: null, city: null, ice: null, email, session: null };
  if (!shopSupabase || !organizationId) return empty;
  const [company, org, session] = await Promise.all([
    shopSupabase.from("company_settings").select("legal_name, address, city, ice").eq("organization_id", organizationId).maybeSingle(),
    shopSupabase.from("organizations").select("name").eq("id", organizationId).maybeSingle(),
    shopSupabase.from("shop_sessions").select("id, opening_float").eq("organization_id", organizationId).eq("status", "open").order("opened_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const legal = text(company.data?.legal_name);
  return {
    name: legal ?? text(org.data?.name),
    address: text(company.data?.address),
    city: text(company.data?.city),
    ice: text(company.data?.ice),
    email,
    session: session.data?.id ? { id: session.data.id, openingCentimes: madToCentimes(session.data.opening_float) } : null,
  };
}

/** Locking keeps the staff session. Only shop_unlock_till clears the lock. */
export async function lockTill(): Promise<string | null> {
  if (!shopSupabase) return null;
  const { error } = await shopSupabase.rpc("shop_set_till_lock", { p_locked: true });
  return error?.message ?? null;
}

export async function readTillLock(): Promise<boolean> {
  if (!shopSupabase) return false;
  const { data, error } = await shopSupabase.rpc("shop_get_till_lock");
  if (error) return false;
  return data === true;
}

/** The server checks the staff PIN, clears the lock, and returns who opened the till. */
export async function unlockTill(pin: string): Promise<{ staff: TillStaff | null; error: string | null }> {
  if (!shopSupabase) return { staff: null, error: "SHOP_CONFIG" };
  const { data, error } = await shopSupabase.rpc("shop_unlock_till", { p_pin: pin });
  if (error) return { staff: null, error: error.message };
  const row = (Array.isArray(data) ? data[0] : data) as { name?: unknown; role?: unknown } | null;
  const name = typeof row?.name === "string" ? row.name.trim() : "";
  const role = row?.role === "cashier" || row?.role === "server" || row?.role === "manager" ? row.role : null;
  if (!name || !role) return { staff: null, error: "SHOP_PIN_INVALID" };
  return { staff: { name, role }, error: null };
}

/** An empty name clears the till staff session. The server then treats the account as the owner. */
export async function setTillStaffSession(staff: TillStaff | null): Promise<string | null> {
  if (!shopSupabase) return null;
  const { error } = await shopSupabase.rpc("shop_set_staff_session", {
    p_name: staff?.name ?? "",
    p_role: staff?.role ?? "",
  });
  return error?.message ?? null;
}

export async function loadRecentTickets(organizationId: string | null): Promise<{ tickets: ReportTicket[]; error: string | null }> {
  if (!shopSupabase) return { tickets: [], error: null };
  let query = shopSupabase
    .from("shop_tickets")
    .select("id, number, created_at, status, kind, total_ttc, tax_total, session_id, parent_ticket_id, third_party_id, prices_include_tax, discount_rate")
    .order("created_at", { ascending: false })
    .limit(50);
  if (organizationId) query = query.eq("organization_id", organizationId);
  const selected = await query;
  if (selected.error) return { tickets: [], error: selected.error.message };
  const tickets = (selected.data ?? []) as TicketRow[];
  if (tickets.length === 0) return { tickets: [], error: null };
  const ids = tickets.map((ticket) => ticket.id);
  const [lines, payments] = await Promise.all([
    shopSupabase.from("shop_ticket_lines").select("ticket_id, description, quantity, total_ttc, direction, product_id, variant_id, unit_name, unit_price, tax_rate, discount_rate, track_stock, sku, barcode").in("ticket_id", ids),
    shopSupabase.from("shop_payments").select("ticket_id, method, amount").in("ticket_id", ids),
  ]);
  if (lines.error) return { tickets: [], error: lines.error.message };
  if (payments.error) return { tickets: [], error: payments.error.message };
  const lineRows = (lines.data ?? []) as LineRow[];
  const paymentRows = (payments.data ?? []) as PaymentRow[];
  return {
    tickets: tickets.flatMap((ticket) => {
      if (!STATUSES.has(ticket.status) || !KINDS.has(ticket.kind)) return [];
      const mapped: ReportTicket = {
        id: ticket.id,
        number: ticket.number,
        at: localStamp(ticket.created_at),
        status: ticket.status as ReportTicket["status"],
        kind: ticket.kind as ReportTicket["kind"],
        totalCentimes: madToCentimes(ticket.total_ttc),
        taxCentimes: madToCentimes(ticket.tax_total),
        sessionId: ticket.session_id,
        parentTicketId: ticket.parent_ticket_id,
        customerId: ticket.third_party_id,
        pricesIncludeTax: ticket.prices_include_tax ?? true,
        ticketDiscountRate: Number(ticket.discount_rate) || 0,
        lines: lineRows.filter((line) => line.ticket_id === ticket.id).map((line) => {
          const quantityMilli = Math.round(Number(line.quantity ?? 0) * 1000);
          const totalCentimes = madToCentimes(line.total_ttc);
          return {
            description: line.description ?? "",
            quantityMilli,
            totalCentimes,
            costCentimes: 0,
            direction: line.direction === "in" ? "in" as const : "out" as const,
            productId: line.product_id,
            variantId: line.variant_id,
            taxRate: Number(line.tax_rate) || 0,
            discountRate: Number(line.discount_rate) || 0,
            unit: line.unit_name,
            trackStock: Boolean(line.track_stock),
            unitPriceCentimes: line.unit_price == null ? (quantityMilli > 0 ? Math.round(totalCentimes * 1000 / quantityMilli) : totalCentimes) : madToCentimes(line.unit_price),
            sku: line.sku,
            barcode: line.barcode,
          };
        }),
        payments: paymentRows.filter((payment) => payment.ticket_id === ticket.id && METHODS.has(payment.method)).map((payment) => ({
          method: payment.method as ReportTicket["payments"][number]["method"],
          amountCentimes: madToCentimes(payment.amount),
        })),
      };
      return [mapped];
    }),
    error: null,
  };
}
