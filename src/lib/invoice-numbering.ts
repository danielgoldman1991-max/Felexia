import "server-only";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_INVOICE_FORMAT,
  isInvoiceNumberingMigrationMissing,
  numberingWarnings,
  renderPrefix,
  toInvoiceNumberingContext,
  type InvoiceNumberingContext,
  type NumberingWarning,
} from "@/lib/invoice-numbering-model";

export function casablancaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}



/** Numbering state for the invoice form. Without the migration, the form keeps its current behaviour. */
export async function getInvoiceNumberingContext(organizationId: string, date = casablancaToday()): Promise<InvoiceNumberingContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_customer_invoice_numbering", { p_organization_id: organizationId, p_date: date });
  if (error) {
    if (!isInvoiceNumberingMigrationMissing(error)) console.error("[invoice-numbering] context read failed", { code: error.code, organizationId });
    return { ready: false, firstInvoice: false, isAdmin: false, configured: false, format: DEFAULT_INVOICE_FORMAT, proposedNumber: null, nextCounter: 1, today: date };
  }
  return toInvoiceNumberingContext(data, date);
}

/** Current format of the series (standard one when the migration is not installed yet). */
async function readFormat(organizationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("customer_invoice_numbering").select("template, padding, reset_period").eq("organization_id", organizationId).maybeSingle();
  if (error || !data) return DEFAULT_INVOICE_FORMAT;
  const row = data as { template: string; padding: number; reset_period: "monthly" | "yearly" | "never" };
  return { template: row.template, padding: row.padding, resetPeriod: row.reset_period };
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** Non-blocking warnings shown next to « Valider » on a draft. Reads only the organization's invoices. */
export async function getInvoiceNumberingWarnings(organizationId: string, invoice: { id: string; invoice_number: string; invoice_date: string | null; status: string }): Promise<NumberingWarning[]> {
  if (invoice.status !== "draft" || !invoice.invoice_number) return [];
  try {
    const format = await readFormat(organizationId);
    const rendered = invoice.invoice_date ? renderPrefix(format.template, invoice.invoice_date) : null;
    const seriesPrefix = rendered && invoice.invoice_number.startsWith(rendered) && /^\d+$/.test(invoice.invoice_number.slice(rendered.length)) ? rendered : null;
    const prefix = seriesPrefix ?? (/^(.*[^0-9])?\d+$/.exec(invoice.invoice_number)?.[1] ?? "");
    const supabase = await createClient();
    let query = supabase.from("customer_invoices").select("invoice_number, invoice_date, status")
      .eq("organization_id", organizationId).neq("id", invoice.id).limit(5000);
    if (prefix) query = query.like("invoice_number", `${escapeLike(prefix)}%`);
    const { data, error } = await query;
    if (error || !data) return [];
    return numberingWarnings(invoice, data as { invoice_number: string; invoice_date: string | null; status: string }[], prefix);
  } catch {
    return [];
  }
}

export type InvoiceNumberingSettingsData = {
  ready: boolean;
  canEdit: boolean;
  today: string;
  format: InvoiceNumberingContext["format"];
  configured: boolean;
  nextNumber: number;
  minimumNextNumber: number;
  nextDocumentNumber: string | null;
  lastDocumentNumber: string | null;
  revision: string | null;
};

/** Format card of Paramètres › Numérotation (administrators). */
export async function getInvoiceNumberingSettings(organizationId: string, canEdit: boolean): Promise<InvoiceNumberingSettingsData> {
  const today = casablancaToday();
  const base: InvoiceNumberingSettingsData = { ready: false, canEdit, today, format: DEFAULT_INVOICE_FORMAT, configured: false, nextNumber: 1, minimumNextNumber: 1, nextDocumentNumber: null, lastDocumentNumber: null, revision: null };
  if (!canEdit) return base;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_customer_invoice_numbering", { p_organization_id: organizationId, p_date: today });
  if (error || !data || typeof data !== "object") {
    if (error && !isInvoiceNumberingMigrationMissing(error)) console.error("[invoice-numbering] settings read failed", { code: error.code, organizationId });
    return base;
  }
  const context = toInvoiceNumberingContext(data, today);
  const snapshot = ((data as Record<string, unknown>).snapshot ?? {}) as Record<string, unknown>;
  const revision = typeof snapshot.revision === "string" && /^[a-f0-9]{32}$/.test(snapshot.revision) ? snapshot.revision : null;
  return {
    ...base,
    ready: context.ready && revision !== null,
    format: context.format,
    configured: context.configured,
    nextNumber: context.nextCounter,
    minimumNextNumber: Math.max(1, Number(snapshot.minimum_next_number ?? 1) || 1),
    nextDocumentNumber: context.proposedNumber,
    lastDocumentNumber: typeof snapshot.last_document_number === "string" ? snapshot.last_document_number : null,
    revision,
  };
}
