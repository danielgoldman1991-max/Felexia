import { creditExceedsLimit } from "./catalog";
import { roundDiv } from "./money";

export type ShopLineDraft = {
  key: string;
  productId: string | null;
  variantId: string | null;
  description: string;
  sku: string | null;
  barcode: string | null;
  unit: string | null;
  quantityMilli: number;
  /** Display-only. The server multiplies a pack line by the product's pack quantity. */
  stockQuantityMilli?: number;
  pack?: boolean;
  unitPriceCentimes: number;
  discountRate: number;
  taxRate: number;
  direction: "out" | "in";
  trackStock: boolean;
};

export type PricedLine = ShopLineDraft & {
  grossCentimes: number;
  discountCentimes: number;
  netCentimes: number;
  taxCentimes: number;
  totalCentimes: number;
};

export type PricedTicket = {
  lines: PricedLine[];
  subtotalCentimes: number;
  discountCentimes: number;
  taxCentimes: number;
  totalCentimes: number;
  taxBreakdown: { rate: number; baseCentimes: number; taxCentimes: number }[];
};

function clampRate(rate: number): number {
  if (!Number.isFinite(rate) || rate < 0) return 0;
  if (rate > 100) return 100;
  return Math.round(rate * 100) / 100;
}

function rateBasisPoints(rate: number): number {
  return Math.round(clampRate(rate) * 100);
}

function priceOne(line: ShopLineDraft, pricesIncludeTax: boolean, ticketRate: number, ticketAmountShare: number): PricedLine {
  const quantity = Math.max(0, Math.round(line.quantityMilli));
  const unit = Math.max(0, Math.round(line.unitPriceCentimes));
  const gross = roundDiv(quantity * unit, 1000);
  const lineDiscount = roundDiv(gross * rateBasisPoints(line.discountRate), 10000);
  const afterLine = Math.max(0, gross - lineDiscount);
  const ticketDiscount = roundDiv(afterLine * rateBasisPoints(ticketRate), 10000) + Math.max(0, ticketAmountShare);
  const net = Math.max(0, afterLine - ticketDiscount);
  const taxRate = clampRate(line.taxRate);
  const tax = pricesIncludeTax
    ? net - roundDiv(net * 10000, 10000 + rateBasisPoints(taxRate))
    : roundDiv(net * rateBasisPoints(taxRate), 10000);
  return {
    ...line,
    quantityMilli: quantity,
    unitPriceCentimes: unit,
    discountRate: clampRate(line.discountRate),
    taxRate,
    grossCentimes: gross,
    discountCentimes: lineDiscount + ticketDiscount,
    netCentimes: pricesIncludeTax ? net - tax : net,
    taxCentimes: tax,
    totalCentimes: pricesIncludeTax ? net : net + tax,
  };
}

/** Ticket amount discount is spread across lines. The last line absorbs the rounding remainder. */
export function priceTicket(
  lines: ShopLineDraft[],
  options: { pricesIncludeTax: boolean; ticketDiscountRate?: number; ticketDiscountCentimes?: number },
): PricedTicket {
  const ticketRate = clampRate(options.ticketDiscountRate ?? 0);
  const active = lines.filter((line) => line.quantityMilli > 0 && line.description.trim());
  const bases = active.map((line) => {
    const gross = roundDiv(Math.max(0, line.quantityMilli) * Math.max(0, line.unitPriceCentimes), 1000);
    const lineDiscount = roundDiv(gross * rateBasisPoints(line.discountRate), 10000);
    return Math.max(0, gross - lineDiscount);
  });
  const baseSum = bases.reduce((sum, value) => sum + value, 0);
  const requested = Math.min(Math.max(0, options.ticketDiscountCentimes ?? 0), baseSum);
  let remaining = requested;
  const shares = bases.map((base, index) => {
    if (index === bases.length - 1) return remaining;
    const share = baseSum === 0 ? 0 : roundDiv(requested * base, baseSum);
    remaining -= share;
    return share;
  });
  const priced = active.map((line, index) => priceOne(line, options.pricesIncludeTax, ticketRate, shares[index] ?? 0));
  const signed = (line: PricedLine, amount: number) => (line.direction === "in" ? -amount : amount);
  const buckets = new Map<number, { baseCentimes: number; taxCentimes: number }>();
  for (const line of priced) {
    const bucket = buckets.get(line.taxRate) ?? { baseCentimes: 0, taxCentimes: 0 };
    bucket.baseCentimes += signed(line, line.netCentimes);
    bucket.taxCentimes += signed(line, line.taxCentimes);
    buckets.set(line.taxRate, bucket);
  }
  return {
    lines: priced,
    subtotalCentimes: priced.reduce((sum, line) => sum + signed(line, line.netCentimes), 0),
    discountCentimes: priced.reduce((sum, line) => sum + signed(line, line.discountCentimes), 0),
    taxCentimes: priced.reduce((sum, line) => sum + signed(line, line.taxCentimes), 0),
    totalCentimes: priced.reduce((sum, line) => sum + signed(line, line.totalCentimes), 0),
    taxBreakdown: [...buckets.entries()].map(([rate, bucket]) => ({ rate, ...bucket })).sort((a, b) => a.rate - b.rate),
  };
}

export type PaymentMethod = "cash" | "card" | "transfer" | "cheque" | "credit";

export type PaymentDraft = {
  method: PaymentMethod;
  amountCentimes: number;
  reference?: string;
};

export type Settlement = {
  ok: boolean;
  error?: "empty" | "short" | "over" | "credit-customer";
  paidCentimes: number;
  changeCentimes: number;
  creditCentimes: number;
  payments: PaymentDraft[];
};

/**
 * A positive total is collected. A negative total is refunded and must match exactly.
 * Cash may exceed a collection and produces change. Other methods cannot exceed the due amount.
 */
export function discountRejected(ticketRate: number, lineRates: number[], totalCentimes: number): boolean {
  if (!Number.isFinite(ticketRate) || ticketRate < 0 || ticketRate > 100) return true;
  if (lineRates.some((rate) => !Number.isFinite(rate) || rate < 0 || rate > 100)) return true;
  return totalCentimes < 0;
}

/** Combined discount strictly above 10% of the gross. Same threshold as shop_save_ticket. */
export function discountNeedsManager(lines: ShopLineDraft[], ticketRate: number, ticketCentimes = 0): boolean {
  let grossSum = 0;
  let lineDiscountSum = 0;
  const bases: number[] = [];
  for (const item of lines) {
    if (item.quantityMilli <= 0 || item.description.trim().length === 0) continue;
    const gross = roundDiv(Math.round(item.quantityMilli) * Math.max(0, Math.round(item.unitPriceCentimes)), 1000);
    const lineDiscount = roundDiv(gross * rateBasisPoints(item.discountRate), 10000);
    grossSum += gross;
    lineDiscountSum += lineDiscount;
    bases.push(Math.max(0, gross - lineDiscount));
  }
  const baseSum = bases.reduce((sum, value) => sum + value, 0);
  const rateDiscount = bases.reduce((sum, base) => sum + roundDiv(base * rateBasisPoints(ticketRate), 10000), 0);
  const requested = Math.min(Math.max(0, Math.round(ticketCentimes)), baseSum);
  const effective = lineDiscountSum + rateDiscount + requested;
  return grossSum > 0 && effective * 10000 > grossSum * 1000;
}

/** A return, a discount over 10%, or credit over the ceiling needs a manager before the request is sent. */
export function saleNeedsManagerPin(input: {
  totalCentimes: number;
  lines: ShopLineDraft[];
  ticketRate: number;
  ticketCentimes?: number;
  creditCentimes: number;
  limitCentimes: number;
  balanceCentimes: number;
}): "return" | "discount" | "credit" | null {
  if (input.totalCentimes < 0 || input.lines.some((line) => line.direction === "in")) return "return";
  if (discountNeedsManager(input.lines, input.ticketRate, input.ticketCentimes ?? 0)) return "discount";
  if (creditExceedsLimit(input.limitCentimes, input.balanceCentimes, input.creditCentimes)) return "credit";
  return null;
}

export function settlePayments(totalCentimes: number, payments: PaymentDraft[], hasCustomer: boolean): Settlement {
  const due = Math.round(totalCentimes);
  const cleaned = payments
    .map((payment) => ({ ...payment, amountCentimes: Math.max(0, Math.round(payment.amountCentimes)) }))
    .filter((payment) => payment.amountCentimes > 0);
  const credit = cleaned.filter((payment) => payment.method === "credit").reduce((sum, payment) => sum + payment.amountCentimes, 0);
  if (due === 0) return { ok: true, paidCentimes: 0, changeCentimes: 0, creditCentimes: 0, payments: [] };
  if (cleaned.length === 0) return { ok: false, error: "empty", paidCentimes: 0, changeCentimes: 0, creditCentimes: 0, payments: [] };
  if (credit > 0 && !hasCustomer) {
    return { ok: false, error: "credit-customer", paidCentimes: 0, changeCentimes: 0, creditCentimes: credit, payments: cleaned };
  }
  const target = Math.abs(due);
  const nonCash = cleaned.filter((payment) => payment.method !== "cash").reduce((sum, payment) => sum + payment.amountCentimes, 0);
  if (nonCash > target) return { ok: false, error: "over", paidCentimes: nonCash, changeCentimes: 0, creditCentimes: credit, payments: cleaned };
  const cash = cleaned.filter((payment) => payment.method === "cash").reduce((sum, payment) => sum + payment.amountCentimes, 0);
  const paid = nonCash + cash;
  if (paid < target) return { ok: false, error: "short", paidCentimes: paid, changeCentimes: 0, creditCentimes: credit, payments: cleaned };
  if (due < 0 && paid !== target) return { ok: false, error: "over", paidCentimes: paid, changeCentimes: 0, creditCentimes: credit, payments: cleaned };
  return { ok: true, paidCentimes: paid, changeCentimes: due > 0 ? paid - target : 0, creditCentimes: credit, payments: cleaned };
}
