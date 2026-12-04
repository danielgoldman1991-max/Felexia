import { createClient } from "@/lib/supabase/server";
import { casablancaToday } from "@/lib/invoice-numbering";
import { DEFAULT_INVOICE_FORMAT, type InvoiceResetPeriod } from "@/lib/invoice-numbering-model";
import { documentNumberingTypes, isDocumentNumberingKey, isDocumentNumberingMigrationMissing, type DocumentNumberingKey } from "@/lib/document-numbering-model";

export type DocumentNumberingItem = {
  key: DocumentNumberingKey;
  label: string;
  configured: boolean;
  template: string;
  padding: number;
  resetPeriod: InvoiceResetPeriod;
  nextNumber: number;
  minimumNextNumber: number;
  nextDocumentNumber: string | null;
  lastDocumentNumber: string | null;
  revision: string | null;
};

export type DocumentNumberingSettingsData = { ready: boolean; canEdit: boolean; today: string; items: DocumentNumberingItem[] };

function resetPeriod(value: unknown): InvoiceResetPeriod {
  return value === "yearly" || value === "never" ? value : "monthly";
}

/** Formats par type de document de Paramètres › Numérotation (administrateurs). */
export async function getDocumentNumberingSettings(organizationId: string, canEdit: boolean, fullAccess: boolean): Promise<DocumentNumberingSettingsData> {
  const today = casablancaToday();
  const base: DocumentNumberingSettingsData = { ready: false, canEdit, today, items: [] };
  if (!canEdit) return base;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_document_numbering", { p_organization_id: organizationId, p_date: today });
  if (error || !data || typeof data !== "object") {
    if (error && !isDocumentNumberingMigrationMissing(error)) console.error("[document-numbering] settings read failed", { code: error.code, organizationId });
    return base;
  }
  const allowed = new Set<string>(documentNumberingTypes(fullAccess).map((type) => type.key));
  const labels = new Map<string, string>(documentNumberingTypes(true).map((type) => [type.key, type.label]));
  const rows = Array.isArray((data as { items?: unknown }).items) ? (data as { items: Record<string, unknown>[] }).items : [];
  const items = rows.flatMap((row): DocumentNumberingItem[] => {
    if (!isDocumentNumberingKey(row.counter_key) || !allowed.has(row.counter_key)) return [];
    const snapshot = (row.snapshot ?? {}) as Record<string, unknown>;
    const revision = typeof snapshot.revision === "string" && /^[a-f0-9]{32}$/.test(snapshot.revision) ? snapshot.revision : null;
    return [{
      key: row.counter_key,
      label: labels.get(row.counter_key) ?? String(row.label ?? row.counter_key),
      configured: row.configured === true,
      template: typeof row.template === "string" ? row.template : DEFAULT_INVOICE_FORMAT.template,
      padding: Number(row.padding ?? 5) || 5,
      resetPeriod: resetPeriod(row.reset_period),
      nextNumber: Math.max(1, Number(snapshot.next_number ?? 1) || 1),
      minimumNextNumber: Math.max(1, Number(snapshot.minimum_next_number ?? 1) || 1),
      nextDocumentNumber: typeof snapshot.next_document_number === "string" ? snapshot.next_document_number : null,
      lastDocumentNumber: typeof snapshot.last_document_number === "string" ? snapshot.last_document_number : null,
      revision,
    }];
  });
  return { ...base, ready: items.length > 0 && items.every((item) => item.revision !== null), items };
}
