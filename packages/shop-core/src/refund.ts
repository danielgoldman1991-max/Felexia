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
};

export type RefundPayment = { method: "cash" | "card" | "transfer" | "cheque" | "credit"; amountCentimes: number; reference: null };

export type RefundTicketRef = {
  id: string;
  parentTicketId?: string | null;
  kind: string;
  status: string;
  lines: RefundLineSource[];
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
  };
}

export function refundLineKey(line: Pick<RefundLineSource, "productId" | "variantId" | "description" | "unitPriceCentimes" | "unit">): string {
  return [line.productId ?? "", line.variantId ?? "", line.description.trim(), String(line.unitPriceCentimes), line.unit ?? ""].join("\u001f");
}

function sameReturn(ticketId: string, candidate: RefundTicketRef): boolean {
  return candidate.parentTicketId === ticketId && candidate.kind === "return" && candidate.status === "paid" && candidate.id !== ticketId;
}

/** Quantity already given back for one original line, in milli-units. */
export function refundReturnedMilli(ticketId: string, line: RefundLineSource, returns: readonly RefundTicketRef[]): number {
  const key = refundLineKey(line);
  return returns.reduce((sum, ticket) => {
    if (!sameReturn(ticketId, ticket)) return sum;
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

export function buildShopRefund(input: {
  ticket: { id: string; customerId?: string | null; pricesIncludeTax?: boolean; lines: readonly Parameters<typeof refundLineSource>[0][]; payments: readonly { method: RefundPayment["method"]; amountCentimes: number }[] };
  returns: readonly RefundTicketRef[];
  quantitiesMilli: readonly number[];
}): { ok: true; lines: ShopLineDraft[]; payments: RefundPayment[]; totalCentimes: number; customerId: string | null } | { ok: false; error: "empty" | "over" | "refunded" } {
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
  const priced = priceTicket(lines, { pricesIncludeTax: input.ticket.pricesIncludeTax ?? true });
  const totalCentimes = Math.abs(priced.totalCentimes);
  return {
    ok: true,
    lines,
    payments: refundPayments(input.ticket.payments, totalCentimes),
    totalCentimes,
    customerId: input.ticket.customerId ?? null,
  };
}

export { EMPTY as emptyRefundLine };
