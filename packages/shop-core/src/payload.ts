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
  lines: ShopLineDraft[];
  payments: { method: PaymentMethod; amountCentimes: number; reference: string | null }[];
};

export type ShopCheckoutResult = {
  ok: boolean;
  error?: string;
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
  customer: { name: string; ice: string | null } | null;
  lines: Array<ShopLineDraft & { totalCentimes: number }>;
  subtotalCentimes: number;
  taxCentimes: number;
  totalCentimes: number;
  payments: { method: PaymentMethod; amountCentimes: number }[];
  changeCentimes: number;
};
