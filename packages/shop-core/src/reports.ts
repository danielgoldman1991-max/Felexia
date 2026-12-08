export type ReportTicket = {
  id: string;
  number: string | null;
  at: string;
  status: "held" | "quoted" | "paid" | "void" | "converted";
  kind: "sale" | "return" | "exchange" | "quote";
  totalCentimes: number;
  taxCentimes: number;
  sessionId: string | null;
  invoiceNumber?: string | null;
  parentTicketId?: string | null;
  customerId?: string | null;
  pricesIncludeTax?: boolean;
  ticketDiscountRate?: number;
  lines: {
    description: string;
    quantityMilli: number;
    totalCentimes: number;
    costCentimes: number;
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
  }[];
  payments: { method: "cash" | "card" | "transfer" | "cheque" | "credit"; amountCentimes: number }[];
};

export type StockValuation = { sku: string | null; name: string; quantityMilli: number; costCentimes: number };

function sameDay(iso: string, day: string): boolean {
  return iso.slice(0, 10) === day;
}

export function dailySales(tickets: ReportTicket[], day: string) {
  const rows = tickets.filter((ticket) => ticket.status === "paid" && sameDay(ticket.at, day));
  const sales = rows.filter((ticket) => ticket.kind !== "return").reduce((sum, ticket) => sum + ticket.totalCentimes, 0);
  const returns = rows.filter((ticket) => ticket.kind === "return").reduce((sum, ticket) => sum + ticket.totalCentimes, 0);
  const byMethod = new Map<string, number>();
  for (const ticket of rows) {
    const sign = ticket.kind === "return" ? -1 : 1;
    for (const payment of ticket.payments) byMethod.set(payment.method, (byMethod.get(payment.method) ?? 0) + sign * payment.amountCentimes);
  }
  return {
    count: rows.length,
    salesCentimes: sales,
    returnsCentimes: returns,
    netCentimes: sales - returns,
    taxCentimes: rows.reduce((sum, ticket) => sum + (ticket.kind === "return" ? -ticket.taxCentimes : ticket.taxCentimes), 0),
    byMethod: [...byMethod.entries()].map(([method, amountCentimes]) => ({ method, amountCentimes })),
  };
}

/** Today's paid tickets, plus the open session's expected cash when one exists. A zero count is not a counted drawer. */
export function shopDayClose(tickets: ReportTicket[], day: string, session: { id: string; openingCentimes: number } | null) {
  const dayTotals = dailySales(tickets, day);
  const drawer = session
    ? closeDrawer({ openingCentimes: session.openingCentimes, tickets, sessionId: session.id, countedCentimes: 0 })
    : null;
  return {
    ...dayTotals,
    openingCentimes: session?.openingCentimes ?? null,
    expectedCentimes: drawer?.expectedCentimes ?? null,
  };
}

export function closeDrawer(input: {
  openingCentimes: number;
  tickets: ReportTicket[];
  sessionId: string;
  countedCentimes: number;
}) {
  const rows = input.tickets.filter((ticket) => ticket.status === "paid" && ticket.sessionId === input.sessionId);
  let cashIn = 0;
  let cashOut = 0;
  for (const ticket of rows) {
    const cash = ticket.payments.filter((payment) => payment.method === "cash").reduce((sum, payment) => sum + payment.amountCentimes, 0);
    const other = ticket.payments.filter((payment) => payment.method !== "cash").reduce((sum, payment) => sum + payment.amountCentimes, 0);
    if (ticket.kind === "return" || ticket.totalCentimes < 0) cashOut += cash;
    else cashIn += cash - Math.max(0, cash + other - ticket.totalCentimes);
  }
  const expected = input.openingCentimes + cashIn - cashOut;
  return {
    openingCentimes: input.openingCentimes,
    cashInCentimes: cashIn,
    cashOutCentimes: cashOut,
    expectedCentimes: expected,
    countedCentimes: input.countedCentimes,
    differenceCentimes: input.countedCentimes - expected,
    ticketCount: rows.length,
  };
}

export function bestSellers(tickets: ReportTicket[], limit = 5) {
  const totals = new Map<string, { quantityMilli: number; totalCentimes: number }>();
  for (const ticket of tickets) {
    if (ticket.status !== "paid" || ticket.kind === "quote") continue;
    const sign = ticket.kind === "return" ? -1 : 1;
    for (const line of ticket.lines) {
      const row = totals.get(line.description) ?? { quantityMilli: 0, totalCentimes: 0 };
      row.quantityMilli += sign * (line.direction === "in" ? -line.quantityMilli : line.quantityMilli);
      row.totalCentimes += sign * (line.direction === "in" ? -line.totalCentimes : line.totalCentimes);
      totals.set(line.description, row);
    }
  }
  return [...totals.entries()]
    .map(([description, row]) => ({ description, ...row }))
    .sort((a, b) => b.totalCentimes - a.totalCentimes || a.description.localeCompare(b.description, "fr"))
    .slice(0, limit);
}

export function grossMargin(tickets: ReportTicket[]) {
  let sales = 0;
  let cost = 0;
  for (const ticket of tickets) {
    if (ticket.status !== "paid" || ticket.kind === "quote") continue;
    const sign = ticket.kind === "return" ? -1 : 1;
    for (const line of ticket.lines) {
      const lineSign = sign * (line.direction === "in" ? -1 : 1);
      sales += lineSign * line.totalCentimes;
      cost += lineSign * roundCost(line.costCentimes, line.quantityMilli);
    }
  }
  return { salesCentimes: sales, costCentimes: cost, marginCentimes: sales - cost };
}

function roundCost(unitCostCentimes: number, quantityMilli: number): number {
  return Math.round((unitCostCentimes * quantityMilli) / 1000);
}

export function stockValue(rows: StockValuation[]) {
  return rows.reduce((sum, row) => sum + Math.round((row.quantityMilli * row.costCentimes) / 1000), 0);
}
