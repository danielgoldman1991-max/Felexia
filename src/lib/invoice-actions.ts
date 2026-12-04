"use server";

import { financialErrorMessage } from "@/lib/financial-errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { calculateInvoiceLine, calculateInvoiceTotals } from "@/lib/invoice-calculations";
import { applyStoredCustomerPrices } from "@/lib/sales/customer-terms";
import { assertDirectOrderInvoiceAllowed, getDeliveryNotesInvoicePreparation, listBillableDeliveryNotesByCustomer, validateInvoiceSourceBillingLock } from "@/lib/invoices";
import { logAudit, logAuditAfterResponse } from "@/lib/audit";
import { isIndivisibleUnit } from "@/lib/sales-calculations";
import { normalizeLineCalc } from "@/lib/line-calculation";
import type { InvoiceActionResult, InvoiceLineFormValue } from "@/lib/invoice-types";
import { dueDateFromTerms } from "@/lib/payment-terms";
import { analyzeInvoiceNumber, invoiceNumberingErrorMessage } from "@/lib/invoice-numbering-model";
import { isAdminRole } from "@/lib/auth/roles";

function text(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? null : value;
}

function numberValue(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseLines(formData: FormData): Record<string, unknown>[] {
  try {
    const parsed = JSON.parse(String(formData.get("lines") ?? "[]"));
    return Array.isArray(parsed) ? parsed as Record<string, unknown>[] : [];
  } catch {
    return [];
  }
}

function parseStringArray(formData: FormData, key: string) {
  try {
    const parsed = JSON.parse(String(formData.get(key) ?? "[]"));
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string" && value.length > 0) : [];
  } catch {
    return [];
  }
}

function normalizeInvoiceLines(rawLines: Record<string, unknown>[]) {
  if (rawLines.length === 0) return { lines: [] as InvoiceLineFormValue[], error: "Ajoutez au moins une ligne a la facture." };

  const lines: InvoiceLineFormValue[] = [];
  for (const [index, raw] of rawLines.entries()) {
    const calc = normalizeLineCalc(raw, index + 1);
    if (!calc.ok) return { lines: [], error: calc.error };
    const line = calculateInvoiceLine({
      id: typeof raw.id === "string" && raw.id ? raw.id : `line-${index + 1}`,
      mode: raw.mode === "free" ? "free" : "product",
      product_id: typeof raw.product_id === "string" ? raw.product_id : "",
      product_name: typeof raw.product_name === "string" ? raw.product_name : "",
      description: typeof raw.description === "string" ? raw.description.trim() : "",
      // Surface et mètre linéaire : la quantité est recalculée ici à partir des dimensions.
      quantity: calc.quantity ?? numberValue(raw.quantity),
      unit_id: typeof raw.unit_id === "string" ? raw.unit_id : "",
      unit_name: typeof raw.unit_name === "string" && raw.unit_name ? raw.unit_name : calc.unitName ?? "",
      unit_price_ht: numberValue(raw.unit_price_ht),
      discount_rate: numberValue(raw.discount_rate),
      tax_rate_id: typeof raw.tax_rate_id === "string" ? raw.tax_rate_id : "",
      tax_rate: numberValue(raw.tax_rate),
      subtotal_ht: numberValue(raw.subtotal_ht),
      discount_amount: numberValue(raw.discount_amount),
      tax_amount: numberValue(raw.tax_amount),
      total_ttc: numberValue(raw.total_ttc),
      source_line_id: typeof raw.source_line_id === "string" ? raw.source_line_id : null,
      source_document_id: typeof raw.source_document_id === "string" ? raw.source_document_id : null,
      ...calc.fields,
    });

    if (!line.description) return { lines: [], error: `La description de la ligne ${index + 1} est obligatoire.` };
    if (line.quantity < 0) return { lines: [], error: "La quantité ne peut pas être négative." };
    if (line.quantity <= 0) return { lines: [], error: "Les quantités doivent être supérieures à zéro." };
    if (line.unit_price_ht < 0) return { lines: [], error: "Le prix ne peut pas être négatif." };
    if (line.discount_rate < 0 || line.discount_rate > 100) return { lines: [], error: "La remise doit etre comprise entre 0 et 100%." };
    lines.push(line);
  }

  return { lines };
}

async function validateUnits(organizationId: string, lines: InvoiceLineFormValue[]) {
  const unitIds = Array.from(new Set(lines.map((line) => line.unit_id).filter(Boolean)));
  if (unitIds.length === 0) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.from("units").select("id, name, symbol").eq("organization_id", organizationId).in("id", unitIds);
  if (error) return { error: "Impossible de verifier les unites." };
  if (lines.some((line) => isIndivisibleUnit(line, data ?? []) && !Number.isInteger(Number(line.quantity)))) {
    return { error: "La quantité doit etre entiere pour les lignes en unite U." };
  }
  return {};
}

async function validateDeliveryNotesNotInvoiced(organizationId: string, deliveryNoteIds: string[], excludeInvoiceId?: string | null) {
  const uniqueIds = Array.from(new Set(deliveryNoteIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};
  const supabase = await createClient();
  const { data: invoiceLines, error: lineError } = await supabase
    .from("customer_invoice_lines")
    .select("invoice_id, source_document_id")
    .eq("organization_id", organizationId)
    .in("source_document_id", uniqueIds);
  if (lineError) return { error: lineError.message };

  const invoiceIds = Array.from(new Set((invoiceLines ?? []).map((line) => line.invoice_id).filter(Boolean))) as string[];
  const candidateInvoiceIds = excludeInvoiceId ? invoiceIds.filter((id) => id !== excludeInvoiceId) : invoiceIds;
  if (candidateInvoiceIds.length === 0) return {};

  const { data: invoices, error: invoiceError } = await supabase
    .from("customer_invoices")
    .select("id, invoice_number, status")
    .eq("organization_id", organizationId)
    .in("id", candidateInvoiceIds)
    .neq("status", "cancelled")
    .is("archived_at", null);
  if (invoiceError) return { error: invoiceError.message };
  if ((invoices ?? []).length > 0) {
    return { error: `Un bon de livraison selectionne est deja rattache a la facture ${(invoices ?? [])[0].invoice_number}.` };
  }
  return {};
}

function linePayload(invoiceId: string, organizationId: string, line: InvoiceLineFormValue, index: number) {
  return {
    organization_id: organizationId,
    invoice_id: invoiceId,
    line_order: index + 1,
    source_line_id: line.source_line_id ?? null,
    source_document_id: line.source_document_id ?? null,
    product_id: line.product_id || null,
    product_name: line.product_name || null,
    description: line.description,
    quantity: line.quantity,
    unit_id: line.unit_id || null,
    unit_name: line.unit_name || null,
    unit_price_ht: line.unit_price_ht,
    discount_rate: line.discount_rate,
    tax_rate_id: line.tax_rate_id || null,
    tax_rate: line.tax_rate,
    subtotal_ht: line.subtotal_ht,
    discount_amount: line.discount_amount,
    tax_amount: line.tax_amount,
    total_ttc: line.total_ttc,
    // Ignorés par la base tant que la migration 20261204140000 n’est pas appliquée.
    calc_mode: line.calc_mode ?? null,
    calc_width: line.calc_width ?? null,
    calc_height: line.calc_height ?? null,
    calc_count: line.calc_count ?? null,
  };
}

async function buildInvoicePayload(formData: FormData) {
  const workspace = await requireActiveWorkspace({ module: "ventes", level: "write" });
  const customerId = text(formData, "customer_id");
  const normalized = normalizeInvoiceLines(parseLines(formData));
  if (!customerId) return { workspace, error: "Sélectionnez un client." };
  if (normalized.error) return { workspace, error: normalized.error };
  const supabase = await createClient();
  normalized.lines = (await applyStoredCustomerPrices(supabase as never, workspace.organization.id, customerId, normalized.lines)).map((line) => calculateInvoiceLine(line));
  const { data: customer, error: customerError } = await supabase.from("third_parties")
    .select("id, payment_terms, payment_terms_days").eq("organization_id", workspace.organization.id).eq("id", customerId).is("archived_at", null).maybeSingle();
  if (customerError || !customer) return { workspace, error: "Sélectionnez un client actif de votre entreprise." };

  const unitValidation = await validateUnits(workspace.organization.id, normalized.lines);
  if (unitValidation.error) return { workspace, error: unitValidation.error };
  const totals = calculateInvoiceTotals(normalized.lines);
  const paidAmount = numberValue(formData.get("paid_amount"));
  const selectedDeliveryNoteIds = parseStringArray(formData, "selected_delivery_note_ids");
  const requestedSourceType = text(formData, "source_type") ?? "manual";
  const sourceOrderId = text(formData, "source_order_id");
  const lineSourceIds = Array.from(new Set(normalized.lines.map((line) => line.source_document_id).filter(Boolean))) as string[];
  // An order preparation stamps the order id on each line. That id is not a delivery note.
  const lineDeliveryNoteIds = requestedSourceType === "order"
    ? lineSourceIds.filter((id) => id !== sourceOrderId)
    : lineSourceIds;
  const deliveryNoteIds = selectedDeliveryNoteIds.length > 0 ? selectedDeliveryNoteIds : lineDeliveryNoteIds;
  if ((requestedSourceType === "order" || sourceOrderId) && deliveryNoteIds.length === 0 && sourceOrderId) {
    try {
      await assertDirectOrderInvoiceAllowed(workspace.organization.id, sourceOrderId, text(formData, "id") ?? undefined);
    } catch (error) {
      return { workspace, error: error instanceof Error ? error.message : "Cette commande ne peut pas être facturée directement." };
    }
  }
  const deliveryValidation = await validateDeliveryNotesNotInvoiced(
    workspace.organization.id,
    deliveryNoteIds,
    text(formData, "id"),
  );
  if (deliveryValidation.error) return { workspace, error: deliveryValidation.error };

  const sourceType = deliveryNoteIds.length > 1
    ? "grouped_delivery_notes"
    : deliveryNoteIds.length === 1
      ? "delivery_note"
      : requestedSourceType;
  const singleDeliveryId = deliveryNoteIds.length === 1 ? deliveryNoteIds[0] : null;
  const sourceDeliveryId = singleDeliveryId ?? text(formData, "source_delivery_id");
  const billingLock = await validateInvoiceSourceBillingLock(
    workspace.organization.id,
    sourceOrderId,
    deliveryNoteIds.length > 0 ? deliveryNoteIds : sourceDeliveryId ? [sourceDeliveryId] : [],
    text(formData, "id"),
  );
  if (billingLock.error) return { workspace, error: billingLock.error };

  return {
    workspace,
    lines: normalized.lines,
    totals,
    payload: {
      organization_id: workspace.organization.id,
      customer_id: customerId,
      source_type: sourceType,
      source_document_id: singleDeliveryId ?? text(formData, "source_document_id"),
      source_order_id: sourceOrderId,
      source_delivery_id: sourceDeliveryId,
      invoice_date: text(formData, "invoice_date") ?? new Date().toISOString().split("T")[0],
      due_date: text(formData, "due_date") || dueDateFromTerms(
        text(formData, "invoice_date") ?? new Date().toISOString().split("T")[0],
        text(formData, "payment_terms") || (customer?.payment_terms as string | null),
        Math.trunc(numberValue(formData.get("payment_terms_days"))) || Number(customer?.payment_terms_days ?? 0),
      ),
      payment_terms_days: Math.trunc(numberValue(formData.get("payment_terms_days"))),
      payment_terms: text(formData, "payment_terms"),
      payment_method: text(formData, "payment_method"),
      custom_payment_terms: text(formData, "custom_payment_terms"),
      custom_payment_method: text(formData, "custom_payment_method"),
      paid_amount: paidAmount,
      remaining_amount: Math.max(totals.total_ttc - paidAmount, 0),
      subtotal_ht: totals.subtotal_ht,
      discount_total: totals.discount_total,
      tax_total: totals.tax_total,
      total_ttc: totals.total_ttc,
      notes: text(formData, "notes"),
      internal_notes: text(formData, "internal_notes"),
      created_by: workspace.userId,
    },
  };
}

export async function prepareInvoiceLinesFromDeliveryNotes(customerId: string, deliveryNoteIds: string[]): Promise<InvoiceActionResult> {
  try {
    const prepared = await getDeliveryNotesInvoicePreparation(customerId, deliveryNoteIds);
    return { success: true, data: prepared };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Impossible d'importer les bons de livraison." };
  }
}

export async function listBillableDeliveryNotesForInvoice(customerId: string): Promise<InvoiceActionResult> {
  try {
    const deliveryNotes = await listBillableDeliveryNotesByCustomer(customerId);
    return { success: true, data: { deliveryNotes } };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Impossible de charger les bons de livraison." };
  }
}

export async function createCustomerInvoice(prev: InvoiceActionResult, formData: FormData): Promise<InvoiceActionResult> {
  void prev;
  const built = await buildInvoicePayload(formData);
  if (built.error) return { success: false, error: built.error };
  if (!built.payload) return { success: false, error: "Facture invalide." };
  const supabase = await createClient();
  try {
    const { assertDateInOpenPeriod } = await import("@/lib/accounting/period-lock");
    await assertDateInOpenPeriod(supabase, built.workspace.organization.id, String(built.payload.invoice_date ?? ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("verrouillée")) throw error;
    return { success: false, error: message };
  }
  const lines = built.lines.map((line, index) => linePayload("", built.workspace.organization.id, line, index));
  const chosenNumber = text(formData, "invoice_number_choice");
  let data: unknown;
  if (chosenNumber) {
    // First invoice only: the database checks the role, the format and that no invoice exists yet.
    if (!isAdminRole(built.workspace.role)) return { success: false, field: "invoice_number", error: invoiceNumberingErrorMessage({ message: "NUMBERING_ADMIN_REQUIRED" }) };
    const analysis = analyzeInvoiceNumber(chosenNumber, String(built.payload.invoice_date ?? ""));
    if (!analysis.ok) return { success: false, field: "invoice_number", error: analysis.error };
    const result = await supabase.rpc("create_first_customer_invoice", {
      p_organization_id: built.workspace.organization.id,
      p_invoice_number: chosenNumber,
      p_template: analysis.format.template,
      p_padding: analysis.format.padding,
      p_reset_period: analysis.format.resetPeriod,
      p_header: built.payload,
      p_lines: lines,
    });
    if (result.error || !result.data) {
      const numberingError = /NUMBERING_|FINANCE_DOCUMENT_NUMBER|customer_invoices_org_number|PGRST202/.test(`${result.error?.message ?? ""} ${result.error?.code ?? ""}`);
      return numberingError
        ? { success: false, field: "invoice_number", error: invoiceNumberingErrorMessage(result.error) }
        : { success: false, error: financialErrorMessage(result.error, "Impossible de créer la facture.") };
    }
    data = result.data;
  } else {
    const result = await supabase.rpc("save_customer_invoice_atomic", {
      p_organization_id: built.workspace.organization.id,
      p_invoice_id: null,
      p_header: built.payload,
      p_lines: lines,
    });
    if (result.error || !result.data) return { success: false, error: financialErrorMessage(result.error, "Impossible de créer la facture.") };
    data = result.data;
  }
  // A new draft: the audit line is informational, written once the response is sent.
  await logAuditAfterResponse(built.workspace.organization.id, "create_customer_invoice", "customer_invoices", String(data), {
    source_type: built.payload.source_type,
    total_ttc: built.payload.total_ttc,
    ...(chosenNumber ? { chosen_invoice_number: chosenNumber } : {}),
  }, { actorId: built.workspace.userId });
  revalidatePath("/facturation/factures");
  redirect(`/facturation/factures/${String(data)}`);
}

export async function updateCustomerInvoice(prev: InvoiceActionResult, formData: FormData): Promise<InvoiceActionResult> {
  void prev;
  const id = text(formData, "id");
  if (!id) return { success: false, error: "Facture introuvable." };
  const built = await buildInvoicePayload(formData);
  if (built.error) return { success: false, error: built.error };
  if (!built.payload) return { success: false, error: "Facture invalide." };
  const supabase = await createClient();
  const { data: invoice, error: fetchError } = await supabase
    .from("customer_invoices")
    .select("id, status")
    .eq("organization_id", built.workspace.organization.id)
    .eq("id", id)
    .maybeSingle();
  if (fetchError || !invoice) return { success: false, error: "Facture introuvable." };
  if (invoice.status !== "draft") return { success: false, error: "Seule une facture brouillon est modifiable." };
  const { error } = await supabase.rpc("save_customer_invoice_atomic", {
    p_organization_id: built.workspace.organization.id,
    p_invoice_id: id,
    p_header: built.payload,
    p_lines: built.lines.map((line, index) => linePayload(id, built.workspace.organization.id, line, index)),
  });
  if (error) return { success: false, error: financialErrorMessage(error) };
  revalidatePath(`/facturation/factures/${id}`);
  redirect(`/facturation/factures/${id}`);
}

async function updateInvoiceStatus(id: string, status: string, expected: string[]) {
  const workspace = await requireActiveWorkspace({ module: "ventes", level: "write" });
  const supabase = await createClient();
  const { loadLockedPeriods, assertDateOutsideLockedPeriods } = await import("@/lib/accounting/period-lock");
  // The invoice and the locked periods do not depend on each other: one round trip.
  const [{ data: invoice, error }, lockedPeriods] = await Promise.all([
    supabase
      .from("customer_invoices")
      .select("id, status, total_ttc, paid_amount, invoice_date")
      .eq("organization_id", workspace.organization.id)
      .eq("id", id)
      .maybeSingle(),
    status === "validated" ? loadLockedPeriods(supabase, workspace.organization.id) : Promise.resolve(null),
  ]);
  if (error || !invoice) return { success: false, error: "Facture introuvable." };
  if (!expected.includes(invoice.status as string)) return { success: false, error: "Statut facture incompatible." };
  const payload: Record<string, unknown> = { status };
  if (status === "validated") {
    if (Number(invoice.total_ttc ?? 0) <= 0) return { success: false, error: "Le total TTC doit etre superieur a zero." };
    try {
      if (lockedPeriods && lockedPeriods.rows.length < 1000) {
        assertDateOutsideLockedPeriods(lockedPeriods, String(invoice.invoice_date ?? ""));
      } else if (lockedPeriods) {
        // Unexpectedly long list: ask the database for the exact day instead of trusting a truncated read.
        const { assertDateInOpenPeriod } = await import("@/lib/accounting/period-lock");
        await assertDateInOpenPeriod(supabase, workspace.organization.id, String(invoice.invoice_date ?? ""));
      }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Période verrouillée." };
    }
    payload.validated_at = new Date().toISOString();
    payload.remaining_amount = Math.max(Number(invoice.total_ttc ?? 0) - Number(invoice.paid_amount ?? 0), 0);
  }
  if (status === "sent") payload.sent_at = new Date().toISOString();
  if (status === "cancelled") payload.cancelled_at = new Date().toISOString();
  const { error: updateError } = await supabase.from("customer_invoices").update(payload).eq("organization_id", workspace.organization.id).eq("id", id);
  if (updateError) return { success: false, error: financialErrorMessage(updateError) };
  // Financial status change: the audit line stays awaited (never deferred) so it cannot be
  // lost after the response. It is independent of the accounting post, so both run together.
  const audit = logAudit(workspace.organization.id, `invoice_${status}`, "customer_invoices", id, { status }, { actorId: workspace.userId });
  if (status === "validated") {
    const { autoPostOnValidation } = await import("@/lib/accounting/auto-post");
    await Promise.all([audit, autoPostOnValidation(workspace.organization.id, "customer_invoice", id)]);
  } else {
    await audit;
  }
  revalidatePath(`/facturation/factures/${id}`);
  return { success: true };
}

export async function validateCustomerInvoice(prev: InvoiceActionResult, formData: FormData) {
  void prev;
  return updateInvoiceStatus(String(formData.get("id") ?? ""), "validated", ["draft"]);
}

export async function markInvoiceAsSent(prev: InvoiceActionResult, formData: FormData) {
  void prev;
  return updateInvoiceStatus(String(formData.get("id") ?? ""), "sent", ["validated"]);
}

export async function cancelCustomerInvoice(prev: InvoiceActionResult, formData: FormData) {
  void prev;
  return updateInvoiceStatus(String(formData.get("id") ?? ""), "cancelled", ["draft", "validated", "sent"]);
}

export async function archiveCustomerInvoice(prev: InvoiceActionResult, formData: FormData) {
  void prev;
  const workspace = await requireActiveWorkspace({ module: "ventes", level: "write" });
  const id = text(formData, "id");
  if (!id) return { success: false, error: "Facture introuvable." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("customer_invoices")
    .update({ archived_at: new Date().toISOString() })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);
  if (error) return { success: false, error: financialErrorMessage(error) };
  revalidatePath("/facturation/factures");
  redirect("/facturation/factures");
}

export async function createInvoiceFromOrder(
  _prev: InvoiceActionResult,
  formData: FormData,
): Promise<InvoiceActionResult> {
  void _prev;
  const id = text(formData, "id");
  if (!id) return { success: false, error: "Commande introuvable." };
  const workspace = await requireActiveWorkspace({ module: "ventes", level: "write" });
  try {
    await assertDirectOrderInvoiceAllowed(workspace.organization.id, id);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Cette commande ne peut pas être facturée directement." };
  }
  redirect(`/facturation/factures/new?sourceType=order&sourceId=${id}`);
}

export const createInvoiceFromDeliveryNote = createCustomerInvoice;
