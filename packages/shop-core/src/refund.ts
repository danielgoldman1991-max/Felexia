import { priceTicket, type ShopLineDraft } from "./pricing";

export type RefundLineSource = {
  description: string;
  quantityMilli: number;
  unitPriceCentimes: number;
  taxRate: number;
  discountRate: number;
  direction: "out" | "in";
  productId: string | null;
  variantId: string | null;
  unit: string | null;
  trackStock: boolean;
  sku: string | null;
  barcode: string | null;
  /** TTC actually charged for this line. Null when the source did not carry a total. */
  paidCentimes: number | null;
};

export type RefundPayment = { method: "cash" | "card" | "transfer" | "cheque" | "credit"; amountCentimes: number; reference: null };

export type RefundTicketRef = {
  id: string;
  parentTicketId?: string | null;
  kind: string;
  status: string;
  lines: RefundLineSource[];
  payments?: readonly { method: RefundPayment["method"]; amountCentimes: number }[];
};

const EMPTY: RefundLineSource = {
  description: "",
  quantityMilli: 0,
  unitPriceCentimes: 0,
  taxRate: 0,
  discountRate: 0,
  direction: "out",
  productId: null,
  variantId: null,
  unit: null,
  trackStock: false,
  sku: null,
  barcode: null,
  paidCentimes: null,
};

export function refundLineSource(line: {
  description: string;
  quantityMilli: number;
  totalCentimes?: number;
  direction: "out" | "in";
  productId?: string | null;
  variantId?: string | null;
  taxRate?: number;
  discountRate?: number;
  unit?: string | null;
  trackStock?: boolean;
  unitPriceCentimes?: number;
  sku?: string | null;
  barcode?: string | null;
}): RefundLineSource {
  const quantityMilli = Math.max(0, Math.round(line.quantityMilli));
  const total = line.totalCentimes ?? 0;
  const derived = quantityMilli > 0 ? Math.round(total * 1000 / quantityMilli) : total;
  return {
    description: line.description,
    quantityMilli,
    unitPriceCentimes: line.unitPriceCentimes ?? derived,
    taxRate: line.taxRate ?? 0,
    discountRate: line.discountRate ?? 0,
    direction: line.direction,
    productId: line.productId ?? null,
    variantId: line.variantId ?? null,
    unit: line.unit ?? null,
    trackStock: line.trackStock ?? false,
    sku: line.sku ?? null,
    barcode: line.barcode ?? null,
    paidCentimes: line.totalCentimes == null ? null : Math.max(0, Math.round(line.totalCentimes)),
  };
}

export function refundLineKey(line: Pick<RefundLineSource, "productId" | "variantId" | "description" | "unitPriceCentimes" | "unit">): string {
  return [line.productId ?? "", line.variantId ?? "", line.description.trim(), String(line.unitPriceCentimes), line.unit ?? ""].join("\u001f");
}

function sameReturn(ticketId: string, candidate: RefundTicketRef): boolean {
  return candidate.parentTicketId === ticketId && candidate.kind === "return" && candidate.status === "paid" && candidate.id !== ticketId;
}

/** A paid child gives quantity back when it is a return or an exchange with incoming lines. */
function countsRefundedQuantity(ticketId: string, candidate: RefundTicketRef): boolean {
  if (candidate.parentTicketId !== ticketId || candidate.status !== "paid" || candidate.id === ticketId) return false;
  return candidate.kind === "return" || candidate.lines.some((line) => line.direction === "in" && line.quantityMilli > 0);
}

/** Quantity already given back for one original line, in milli-units. */
export function refundReturnedMilli(ticketId: string, line: RefundLineSource, returns: readonly RefundTicketRef[]): number {
  const key = refundLineKey(line);
  return returns.reduce((sum, ticket) => {
    if (!countsRefundedQuantity(ticketId, ticket)) return sum;
    return sum + ticket.lines.reduce((lineSum, item) => lineSum + (item.direction === "in" && refundLineKey(item) === key ? item.quantityMilli : 0), 0);
  }, 0);
}

export function refundRemainingMilli(quantityMilli: number, returnedMilli: number): number {
  return Math.max(0, quantityMilli - returnedMilli);
}

/** True once every outgoing line has already been returned in full. */
export function ticketFullyRefunded(ticket: { id: string; lines: readonly RefundLineSource[] }, returns: readonly RefundTicketRef[]): boolean {
  const outgoing = ticket.lines.filter((line) => line.direction !== "in" && line.quantityMilli > 0);
  if (outgoing.length === 0) return true;
  return outgoing.every((line) => refundReturnedMilli(ticket.id, line, returns) >= line.quantityMilli);
}

/** Split a refund across the original methods. The last method absorbs the remainder. */
export function refundPayments(
  original: readonly { method: RefundPayment["method"]; amountCentimes: number }[],
  refundCentimes: number,
): RefundPayment[] {
  const due = Math.max(0, Math.round(refundCentimes));
  const rows = original.filter((payment) => payment.amountCentimes > 0);
  const total = rows.reduce((sum, payment) => sum + payment.amountCentimes, 0);
  if (due === 0 || total <= 0 || rows.length === 0) return [];
  let allocated = 0;
  const shares = rows.map((payment, index) => {
    const amount = index === rows.length - 1 ? due - allocated : Math.floor(due * payment.amountCentimes / total);
    allocated += amount;
    return { method: payment.method, amountCentimes: amount, reference: null as null };
  });
  return shares.filter((payment) => payment.amountCentimes > 0);
}

/** True when a refund asks for a method, or an amount of it, that the sale no longer has. */
export function refundTenderExcess(
  original: readonly { method: RefundPayment["method"]; amountCentimes: number }[],
  prior: readonly { method: RefundPayment["method"]; amountCentimes: number }[],
  next: readonly { method: RefundPayment["method"]; amountCentimes: number }[],
): boolean {
  const room = new Map<RefundPayment["method"], number>();
  for (const payment of original) room.set(payment.method, (room.get(payment.method) ?? 0) + Math.max(0, Math.round(payment.amountCentimes)));
  for (const payment of prior) {
    if (!room.has(payment.method)) room.set(payment.method, 0);
    room.set(payment.method, (room.get(payment.method) ?? 0) - Math.max(0, Math.round(payment.amountCentimes)));
  }
  for (const payment of next) {
    const amount = Math.max(0, Math.round(payment.amountCentimes));
    if (amount === 0) continue;
    const left = room.get(payment.method);
    if (left == null || amount > left) return true;
  }
  return false;
}

/** Fixed ticket discount still sitting on a line after the ticket rate, scaled to the quantity given back. */
export function refundDiscountShareCentimes(line: RefundLineSource, askedMilli: number, pricesIncludeTax: boolean, ticketDiscountRate: number): number {
  const full = Math.max(0, Math.round(line.quantityMilli));
  const asked = Math.max(0, Math.min(full, Math.round(askedMilli)));
  if (full === 0 || asked === 0 || line.paidCentimes == null) return 0;
  const priced = priceTicket([draftOf(line, full)], { pricesIncludeTax, ticketDiscountRate, ticketDiscountCentimes: 0 }).totalCentimes;
  const gap = priced - line.paidCentimes;
  if (gap <= 0) return 0;
  const scaled = Math.round(gap * asked / full);
  if (pricesIncludeTax) return scaled;
  const taxBasis = Math.round(Math.min(100, Math.max(0, line.taxRate)) * 100);
  return Math.round(scaled * 10000 / (10000 + taxBasis));
}

function draftOf(line: RefundLineSource, quantityMilli: number): ShopLineDraft {
  return {
    key: "refund-share",
    productId: line.productId,
    variantId: line.variantId,
    description: line.description,
    sku: line.sku,
    barcode: line.barcode,
    unit: line.unit,
    quantityMilli,
    unitPriceCentimes: line.unitPriceCentimes,
    discountRate: line.discountRate,
    taxRate: line.taxRate,
    direction: "out",
    trackStock: line.trackStock,
  };
}

export function buildShopRefund(input: {
  ticket: { id: string; customerId?: string | null; pricesIncludeTax?: boolean; ticketDiscountRate?: number; lines: readonly Parameters<typeof refundLineSource>[0][]; payments: readonly { method: RefundPayment["method"]; amountCentimes: number }[] };
  returns: readonly RefundTicketRef[];
  quantitiesMilli: readonly number[];
}): { ok: true; lines: ShopLineDraft[]; payments: RefundPayment[]; totalCentimes: number; customerId: string | null; ticketDiscountRate: number; ticketDiscountCentimes: number } | { ok: false; error: "empty" | "over" | "refunded" | "tender" } {
  const sources = input.ticket.lines.map(refundLineSource);
  const outgoing = sources.filter((line) => line.direction !== "in");
  if (ticketFullyRefunded({ id: input.ticket.id, lines: sources }, input.returns)) return { ok: false, error: "refunded" };
  const lines: ShopLineDraft[] = [];
  outgoing.forEach((line, index) => {
    const asked = Math.max(0, Math.round(input.quantitiesMilli[index] ?? 0));
    if (asked === 0) return;
    const left = refundRemainingMilli(line.quantityMilli, refundReturnedMilli(input.ticket.id, line, input.returns));
    if (asked > left) return;
    lines.push({
      key: `refund-${index}`,
      productId: line.productId,
      variantId: line.variantId,
      description: line.description,
      sku: line.sku,
      barcode: line.barcode,
      unit: line.unit,
      quantityMilli: asked,
      unitPriceCentimes: line.unitPriceCentimes,
      discountRate: line.discountRate,
      taxRate: line.taxRate,
      direction: "in",
      trackStock: line.trackStock,
    });
  });
  const over = outgoing.some((line, index) => Math.round(input.quantitiesMilli[index] ?? 0) > refundRemainingMilli(line.quantityMilli, refundReturnedMilli(input.ticket.id, line, input.returns)));
  if (over) return { ok: false, error: "over" };
  if (lines.length === 0) return { ok: false, error: "empty" };
  const pricesIncludeTax = input.ticket.pricesIncludeTax ?? true;
  const ticketDiscountRate = input.ticket.ticketDiscountRate ?? 0;
  let ticketDiscountCentimes = 0;
  outgoing.forEach((line, index) => {
    const asked = Math.max(0, Math.round(input.quantitiesMilli[index] ?? 0));
    if (asked === 0) return;
    ticketDiscountCentimes += refundDiscountShareCentimes(line, asked, pricesIncludeTax, ticketDiscountRate);
  });
  const priced = priceTicket(lines, { pricesIncludeTax, ticketDiscountRate, ticketDiscountCentimes });
  const totalCentimes = Math.abs(priced.totalCentimes);
  const payments = refundPayments(input.ticket.payments, totalCentimes);
  const prior = input.returns.filter((ticket) => sameReturn(input.ticket.id, ticket)).flatMap((ticket) => ticket.payments ?? []);
  if (refundTenderExcess(input.ticket.payments, prior, payments)) return { ok: false, error: "tender" };
  return {
    ok: true,
    lines,
    payments,
    totalCentimes,
    customerId: input.ticket.customerId ?? null,
    ticketDiscountRate,
    ticketDiscountCentimes,
  };
}

export { EMPTY as emptyRefundLine };
