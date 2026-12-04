"use server";

import { revalidatePath } from "next/cache";
import { requireActiveWorkspace } from "@/lib/auth";
import { isAdminRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { INVOICE_COUNTER_MAX, invoiceNumberingErrorMessage, renderInvoiceNumber, resetPeriodForTemplate, validateTemplate } from "@/lib/invoice-numbering-model";

export type InvoiceNumberingActionState = { success: boolean; error: string | null; message?: string };

/** Paramètres › Numérotation: format and next number of customer invoices, forward only. */
export async function setInvoiceNumberingAction(_previous: InvoiceNumberingActionState, formData: FormData): Promise<InvoiceNumberingActionState> {
  const workspace = await requireActiveWorkspace();
  const { enforceModuleWrite } = await import("@/lib/auth/module-permission");
  const gate = await enforceModuleWrite(workspace, "parametres", isAdminRole(workspace.role));
  if (gate === "legacy" || !isAdminRole(workspace.role)) return { success: false, error: invoiceNumberingErrorMessage({ message: "NUMBERING_ADMIN_REQUIRED" }) };
  if (gate) return { success: false, error: gate };
  if (["organizationId", "organization_id", "p_organization_id"].some((key) => formData.has(key))) return { success: false, error: "L’entreprise est déterminée par votre session." };
  const text = (key: string) => typeof formData.get(key) === "string" ? String(formData.get(key)).trim() : "";
  const template = text("template");
  const padding = Number(text("padding"));
  const nextText = text("nextNumber");
  const revision = text("expectedRevision");
  const reason = text("reason");
  const resetPeriod = resetPeriodForTemplate(template);
  const formatError = validateTemplate(template, padding, resetPeriod);
  if (formatError) return { success: false, error: formatError };
  if (!/^\d+$/.test(nextText) || Number(nextText) < 1 || Number(nextText) > INVOICE_COUNTER_MAX) return { success: false, error: "Le prochain numéro doit être un entier supérieur ou égal à 1." };
  const nextNumber = Number(nextText);
  if (!/^[a-f0-9]{32}$/.test(revision)) return { success: false, error: "Actualisez la page avant de modifier la numérotation." };
  if (reason.length < 5 || reason.length > 500) return { success: false, error: "Indiquez le motif du changement (entre 5 et 500 caractères)." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_customer_invoice_numbering", {
    p_organization_id: workspace.organization.id,
    p_template: template,
    p_padding: padding,
    p_reset_period: resetPeriod,
    p_next_number: nextNumber,
    p_expected_revision: revision,
    p_reason: reason,
  });
  if (error) return { success: false, error: invoiceNumberingErrorMessage(error, "La numérotation n’a pas pu être enregistrée. Actualisez la page puis réessayez.") };
  const snapshot = (data as { snapshot?: { next_document_number?: string } } | null)?.snapshot;
  revalidatePath("/parametres/numerotation");
  revalidatePath("/facturation/factures/new");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca" }).format(new Date());
  const next = snapshot?.next_document_number ?? renderInvoiceNumber({ template, padding, resetPeriod }, today, nextNumber);
  return { success: true, error: null, message: `Numérotation enregistrée. La prochaine facture portera le numéro ${next}.` };
}
