import type { PaymentMethod, ShopLineDraft } from "./pricing";

export type ShopTicketPayload = {
  clientKey: string;
  kind: "sale" | "return" | "exchange" | "quote";
  status: "held" | "quoted" | "paid";
  customerId: string | null;
  pricesIncludeTax: boolean;
  ticketDiscountRate: number;
  ticketDiscountCentimes: number;
  note: string | null;
  parentTicketId: string | null;
  quoteTicketId: string | null;
  issueInvoice: boolean;
  ticketWidthMm?: 58 | 80;
  cashierName?: string | null;
  cashierPin?: string | null;
  managerPin?: string | null;
  lines: ShopLineDraft[];
  payments: { method: PaymentMethod; amountCentimes: number; reference: string | null }[];
};

export type ShopCheckoutResult = {
  ok: boolean;
  error?: string;
  warning?: string;
  ticketId?: string;
  number?: string | null;
  invoiceNumber?: string | null;
  changeCentimes?: number;
  totalCentimes?: number;
  replayed?: boolean;
};

export type ShopParty = {
  name: string;
  ice: string | null;
  ifNumber: string | null;
  rc: string | null;
  tp: string | null;
  address: string | null;
};

export type ShopDocumentModel = {
  kind: "ticket" | "invoice" | "quote" | "credit";
  number: string;
  invoiceNumber: string | null;
  at: string;
  widthMm: 58 | 80;
  seller: ShopParty;
  cashierName?: string | null;
  pricesIncludeTax?: boolean;
  customer: { name: string; ice: string | null } | null;
  lines: Array<ShopLineDraft & { totalCentimes: number }>;
  subtotalCentimes: number;
  taxCentimes: number;
  totalCentimes: number;
  payments: { method: PaymentMethod; amountCentimes: number }[];
  changeCentimes: number;
};

export type VatSlice = { rate: number; htCentimes: number; taxCentimes: number };

export function vatSlices(lines: { taxRate: number; totalCentimes: number; direction?: "out" | "in" }[], pricesIncludeTax: boolean): VatSlice[] {
  const grouped = new Map<number, VatSlice>();
  for (const line of lines) {
    const sign = line.direction === "in" ? -1 : 1;
    const total = sign * line.totalCentimes;
    const basis = Math.round(line.taxRate * 100);
    const ht = pricesIncludeTax ? Math.round((total * 10000) / (10000 + basis)) : total;
    const tax = pricesIncludeTax ? total - ht : Math.round((total * basis) / 10000);
    const current = grouped.get(line.taxRate) ?? { rate: line.taxRate, htCentimes: 0, taxCentimes: 0 };
    current.htCentimes += ht;
    current.taxCentimes += tax;
    grouped.set(line.taxRate, current);
  }
  return [...grouped.values()].sort((left, right) => right.rate - left.rate);
}
