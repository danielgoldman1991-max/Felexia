// Suivi des encaissements : calculs purs à partir des factures clients déjà enregistrées.
// Aucune écriture : l’encaissement passe par l’écran de paiement existant de chaque facture.

export type CollectionsBoardInvoice = {
  id: string;
  number: string;
  customer: string;
  invoiceDate: string | null;
  dueDate: string | null;
  status: string;
  paymentStatus: string | null;
  total: number;
  paid: number;
  remaining: number;
};

export type CollectionsBoardRow = CollectionsBoardInvoice & { overdueDays: number; paidRatio: number };

export type CollectionsBoard = {
  totals: { collected: number; outstanding: number; partialRemaining: number; invoiced: number };
  counts: { open: number; partial: number; overdue: number };
  balances: CollectionsBoardRow[];
  partials: CollectionsBoardRow[];
};

const EXCLUDED_STATUSES = new Set(["draft", "cancelled"]);

function cents(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
}

function dayIndex(date: string) {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return Math.floor(Date.UTC(year, (month || 1) - 1, day || 1) / 86_400_000);
}

export function isPartialPayment(invoice: Pick<CollectionsBoardInvoice, "paymentStatus" | "paid" | "remaining">) {
  return invoice.remaining > 0 && (invoice.paymentStatus === "partial" || invoice.paid > 0);
}

export function buildCollectionsBoard(invoices: CollectionsBoardInvoice[], today: string): CollectionsBoard {
  const todayIndex = dayIndex(today);
  let collected = 0;
  let outstanding = 0;
  let partialRemaining = 0;
  let invoiced = 0;
  const balances: CollectionsBoardRow[] = [];
  const partials: CollectionsBoardRow[] = [];

  for (const invoice of invoices) {
    if (EXCLUDED_STATUSES.has(invoice.status)) continue;
    const paidCents = Math.max(0, cents(invoice.paid));
    const remainingCents = Math.max(0, cents(invoice.remaining));
    collected += paidCents;
    invoiced += Math.max(0, cents(invoice.total));
    if (remainingCents <= 0) continue;
    outstanding += remainingCents;
    const overdueDays = invoice.dueDate ? Math.max(0, todayIndex - dayIndex(invoice.dueDate)) : 0;
    const total = Math.max(cents(invoice.total), paidCents + remainingCents);
    const row: CollectionsBoardRow = {
      ...invoice,
      paid: paidCents / 100,
      remaining: remainingCents / 100,
      overdueDays,
      paidRatio: total > 0 ? Math.min(1, paidCents / total) : 0,
    };
    balances.push(row);
    if (isPartialPayment(row)) {
      partialRemaining += remainingCents;
      partials.push(row);
    }
  }

  const byUrgency = (a: CollectionsBoardRow, b: CollectionsBoardRow) =>
    b.overdueDays - a.overdueDays
    || (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31")
    || b.remaining - a.remaining
    || a.number.localeCompare(b.number);
  balances.sort(byUrgency);
  partials.sort(byUrgency);

  return {
    totals: { collected: collected / 100, outstanding: outstanding / 100, partialRemaining: partialRemaining / 100, invoiced: invoiced / 100 },
    counts: { open: balances.length, partial: partials.length, overdue: balances.filter((row) => row.overdueDays > 0).length },
    balances,
    partials,
  };
}

export function filterCollectionsRows(rows: CollectionsBoardRow[], search: string) {
  const needle = search.trim().toLocaleLowerCase("fr");
  if (!needle) return rows;
  return rows.filter((row) => row.number.toLocaleLowerCase("fr").includes(needle) || row.customer.toLocaleLowerCase("fr").includes(needle));
}

export function collectHref(invoiceId: string) {
  return `/facturation/factures/${encodeURIComponent(invoiceId)}/paiement`;
}
