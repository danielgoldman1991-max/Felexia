"use client";

import Link from "next/link";
import { useActionState, useMemo, useState, useTransition } from "react";
import { useOnboardingFormFunnel } from "@/lib/onboarding-form-funnel";
import { FileText, UserPlus } from "lucide-react";
import { BillableDeliveryNotesModal } from "@/components/invoices/billable-delivery-notes-modal";
import { CustomerCombobox } from "@/components/sales/customer-combobox";
import { InvoiceLinesEditor } from "@/components/invoices/invoice-lines-editor";
import { InvoiceNumberField } from "@/components/invoices/invoice-number-field";
import { QuickCustomerDialog } from "@/components/invoices/quick-customer-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DateField } from "@/components/ui/date-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { calculateInvoiceTotals } from "@/lib/invoice-calculations";
import { listBillableDeliveryNotesForInvoice, prepareInvoiceLinesFromDeliveryNotes } from "@/lib/invoice-actions";
import { PAYMENT_TERMS_OPTIONS, PAYMENT_METHOD_OPTIONS } from "@/lib/payment-options";
import { calculateDueDate, getPaymentTermsDays } from "@/lib/payment-terms";
import type { BillableDeliveryOption, InvoiceActionResult, InvoiceCustomerOption, InvoiceLineFormValue, InvoiceProductOption } from "@/lib/invoice-types";
import type { TaxRateForSalesSelect, UnitForSalesSelect } from "@/lib/sales-types";
import { analyzeInvoiceNumber, proposedNumberForDate, type InvoiceNumberingContext } from "@/lib/invoice-numbering-model";

type Props = {
  action: (state: InvoiceActionResult, formData: FormData) => Promise<InvoiceActionResult>;
  customers: InvoiceCustomerOption[];
  products: InvoiceProductOption[];
  units: UnitForSalesSelect[];
  taxRates: TaxRateForSalesSelect[];
  initialCustomerId?: string;
  initialLines?: InvoiceLineFormValue[];
  prefillExampleLine?: boolean;
  initialDeliveryNotes?: BillableDeliveryOption[];
  initialSelectedDeliveryNoteIds?: string[];
  initialInvoiceDate?: string;
  initialDueDate?: string | null;
  initialPaymentTermsDays?: number;
  initialPaymentTerms?: string | null;
  initialPaymentMethod?: string | null;
  initialCustomPaymentTerms?: string | null;
  initialCustomPaymentMethod?: string | null;
  initialNotes?: string | null;
  initialInternalNotes?: string | null;
  sourceType?: string;
  sourceDocumentId?: string;
  sourceOrderId?: string;
  sourceDeliveryId?: string;
  submitLabel?: string;
  cancelHref?: string;
  invoiceId?: string;
  fullAccess?: boolean;
  currency?: string;
  /** First invoice of an administrator: the proposed number can be changed. */
  numbering?: InvoiceNumberingContext | null;
};

function today() {
  return new Date().toISOString().split("T")[0];
}

export function CustomerInvoiceForm({
  action,
  customers: initialCustomers,
  products,
  units,
  taxRates,
  initialCustomerId = "",
  initialLines = [],
  prefillExampleLine = false,
  initialDeliveryNotes = [],
  initialSelectedDeliveryNoteIds = [],
  initialInvoiceDate = today(),
  initialDueDate = "",
  initialPaymentTermsDays = 0,
  initialPaymentTerms = "",
  initialPaymentMethod = "",
  initialCustomPaymentTerms = "",
  initialCustomPaymentMethod = "",
  initialNotes = "",
  initialInternalNotes = "",
  sourceType = "manual",
  sourceDocumentId = "",
  sourceOrderId = "",
  sourceDeliveryId = "",
  submitLabel = "Créer la facture",
  cancelHref = "/facturation/factures",
  invoiceId,
  fullAccess = false,
  currency = "MAD",
  numbering = null,
}: Props) {
  const [state, formAction, pending] = useActionState(action, { success: true });
  const invoiceFunnel = useOnboardingFormFunnel("invoice_form_shown", "invoice_form_abandoned", !invoiceId);
  const [customers, setCustomers] = useState<InvoiceCustomerOption[]>(initialCustomers);
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
  const [pendingLine, setPendingLine] = useState<{ line: InvoiceLineFormValue | null; error: string | null }>({ line: null, error: null });
  const [submitHint, setSubmitHint] = useState<string | null>(null);
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const initialCustomerData = customers.find((c) => c.id === initialCustomerId);
  const [paymentTerms, setPaymentTerms] = useState(
    initialPaymentTerms || initialCustomerData?.payment_terms || "",
  );
  const [paymentMethod, setPaymentMethod] = useState(
    initialPaymentMethod || initialCustomerData?.payment_method || "",
  );
  const [paymentTermsDays, setPaymentTermsDays] = useState(
    initialPaymentTermsDays ?? initialCustomerData?.payment_terms_days ?? 0,
  );
  const [customPaymentTerms, setCustomPaymentTerms] = useState(
    initialCustomPaymentTerms ?? initialCustomerData?.custom_payment_terms ?? "",
  );
  const [customPaymentMethod, setCustomPaymentMethod] = useState(
    initialCustomPaymentMethod ?? initialCustomerData?.custom_payment_method ?? "",
  );
  const [invoiceDate, setInvoiceDate] = useState(initialInvoiceDate);
  const [dueDateTouched, setDueDateTouched] = useState(Boolean(initialDueDate));
  const initialDue = initialDueDate
    ?? (initialCustomerData?.payment_terms ? calculateDueDate(initialInvoiceDate, initialCustomerData.payment_terms) : null)
    ?? "";
  const [dueDate, setDueDate] = useState(initialDue);
  const [lines, setLines] = useState<InvoiceLineFormValue[]>(initialLines);
  const [deliveryNotes, setDeliveryNotes] = useState<BillableDeliveryOption[]>(initialDeliveryNotes);
  const [selectedDeliveryNoteIds, setSelectedDeliveryNoteIds] = useState<string[]>(initialSelectedDeliveryNoteIds);
  const [modalOpen, setModalOpen] = useState(false);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [isLoadingDeliveries, startDeliveryTransition] = useTransition();
  // A line typed but not added yet is saved with the invoice (same checks as « Ajouter la ligne »).
  const numberEditable = Boolean(!invoiceId && numbering?.ready && numbering.firstInvoice && numbering.isAdmin);
  const proposedNumber = numberEditable && numbering ? proposedNumberForDate(numbering, invoiceDate) ?? "" : "";
  const [typedNumber, setTypedNumber] = useState<string | null>(null);
  const invoiceNumber = typedNumber ?? proposedNumber;
  const numberChanged = numberEditable && invoiceNumber.trim() !== proposedNumber;
  const numberAnalysis = numberChanged ? analyzeInvoiceNumber(invoiceNumber, invoiceDate) : null;
  const numberError = numberAnalysis && !numberAnalysis.ok ? `Numéro de facture : ${numberAnalysis.error}` : null;
  const effectiveLines = useMemo(() => (pendingLine.line ? [...lines, pendingLine.line] : lines), [lines, pendingLine.line]);
  const totals = useMemo(() => calculateInvoiceTotals(effectiveLines), [effectiveLines]);
  const missingStep = !customerId
    ? "Choisissez un client, ou créez-le avec « Nouveau client »."
    : pendingLine.error
      ? `La ligne en cours n’est pas complète : ${pendingLine.error}`
      : effectiveLines.length === 0
        ? "Saisissez au moins une ligne : description, prix et quantité."
        : numberError;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (missingStep) {
      event.preventDefault();
      setSubmitHint(missingStep);
      return;
    }
    setSubmitHint(null);
    invoiceFunnel.markSubmitted();
  }

  function handleQuickCustomerCreated(customer: InvoiceCustomerOption) {
    setCustomers((current) => [...current.filter((item) => item.id !== customer.id), customer].sort((a, b) => a.name.localeCompare(b.name, "fr")));
    handleCustomerChange(customer.id);
    setSubmitHint(null);
  }
  const selectedDeliveryNotes = useMemo(
    () => deliveryNotes.filter((delivery) => selectedDeliveryNoteIds.includes(delivery.id)),
    [deliveryNotes, selectedDeliveryNoteIds],
  );
  const effectiveSourceType = selectedDeliveryNoteIds.length > 1
    ? "grouped_delivery_notes"
    : selectedDeliveryNoteIds.length === 1
      ? "delivery_note"
      : sourceType;
  const effectiveSourceDeliveryId = selectedDeliveryNoteIds.length === 1 ? selectedDeliveryNoteIds[0] : sourceDeliveryId;
  const effectiveSourceDocumentId = selectedDeliveryNoteIds.length === 1 ? selectedDeliveryNoteIds[0] : sourceDocumentId;

  function handleCustomerChange(nextCustomerId: string) {
    if (nextCustomerId === customerId) return;
    if (fullAccess && lines.length > 0) {
      const confirmed = window.confirm("Changer de client supprimera les lignes deja importees. Continuer ?");
      if (!confirmed) return;
    }
    setCustomerId(nextCustomerId);
    if (fullAccess) setLines([]);
    setSelectedDeliveryNoteIds([]);
    setDeliveryNotes([]);
    setDeliveryError(null);
    const customer = customers.find((c) => c.id === nextCustomerId);
    if (customer) {
      setPaymentTerms(customer.payment_terms ?? "");
      setPaymentMethod(customer.payment_method ?? "");
      setPaymentTermsDays(customer.payment_terms_days ?? 0);
      setCustomPaymentTerms(customer.custom_payment_terms ?? "");
      setCustomPaymentMethod(customer.custom_payment_method ?? "");
      if (!dueDateTouched) {
        const calculatedDueDate = calculateDueDate(invoiceDate, customer.payment_terms);
        if (calculatedDueDate) setDueDate(calculatedDueDate);
      }
    }
  }

  function openDeliveryNotesModal() {
    if (!customerId) {
      setDeliveryError("Sélectionnez d'abord un client.");
      return;
    }
    setDeliveryError(null);
    startDeliveryTransition(async () => {
      const result = await listBillableDeliveryNotesForInvoice(customerId);
      if (!result.success) {
        setDeliveryError(result.error ?? "Impossible de charger les bons de livraison.");
        return;
      }
      const payload = result.data as { deliveryNotes?: BillableDeliveryOption[] } | undefined;
      setDeliveryNotes(payload?.deliveryNotes ?? []);
      setModalOpen(true);
    });
  }

  function importDeliveryNotes(ids: string[]) {
    if (!customerId || ids.length === 0) return;
    setDeliveryError(null);
    startDeliveryTransition(async () => {
      const result = await prepareInvoiceLinesFromDeliveryNotes(customerId, ids);
      if (!result.success) {
        setDeliveryError(result.error ?? "Impossible d'importer les bons de livraison.");
        return;
      }
      const payload = result.data as { lines?: InvoiceLineFormValue[]; deliveryNotes?: BillableDeliveryOption[] } | undefined;
      setSelectedDeliveryNoteIds(ids);
      setLines(payload?.lines ?? []);
      if (payload?.deliveryNotes?.length) setDeliveryNotes(payload.deliveryNotes);
    });
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} className="erp-form space-y-5">
      {invoiceId ? <input type="hidden" name="id" value={invoiceId} /> : null}
      <input type="hidden" name="customer_id" value={customerId} />
      <input type="hidden" name="lines" value={JSON.stringify(effectiveLines)} />
      <input type="hidden" name="selected_delivery_note_ids" value={JSON.stringify(selectedDeliveryNoteIds)} />
      <input type="hidden" name="source_type" value={effectiveSourceType} />
      <input type="hidden" name="source_document_id" value={effectiveSourceDocumentId} />
      <input type="hidden" name="source_order_id" value={sourceOrderId} />
      <input type="hidden" name="source_delivery_id" value={effectiveSourceDeliveryId} />
      <input type="hidden" name="payment_terms" value={paymentTerms} />
      <input type="hidden" name="payment_method" value={paymentMethod} />
      <input type="hidden" name="payment_terms_days" value={paymentTermsDays} />
      <input type="hidden" name="custom_payment_terms" value={customPaymentTerms} />
      <input type="hidden" name="custom_payment_method" value={customPaymentMethod} />
      {numberChanged ? <input type="hidden" name="invoice_number_choice" value={invoiceNumber.trim()} /> : null}

      <Card>
        <CardHeader><h2 className="font-semibold">Client et dates</h2><p className="mt-1 text-sm text-[var(--muted)]">Les informations principales de votre facture.</p></CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          <label className="space-y-1.5 text-sm lg:col-span-2">
            <span className="font-medium text-[var(--muted)]">Client *</span>
            <CustomerCombobox customers={customers} value={customerId} onChange={handleCustomerChange} placeholder={customers.length === 0 ? "Aucun client pour l’instant" : "Rechercher un client…"} onCreate={() => setQuickCustomerOpen(true)} createLabel="Nouveau client" />
          </label>
          <div className="flex flex-wrap items-center gap-3 text-sm lg:col-span-2">
            <Button type="button" variant="secondary" onClick={() => setQuickCustomerOpen(true)}><UserPlus className="h-4 w-4" /> Nouveau client</Button>
            {customers.length === 0 ? <span className="min-w-0 flex-1 text-[var(--muted)]">Créez votre premier client ici, sans quitter la facture.</span> : null}
          </div>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--muted)]">Date de facture</span>
            <DateField name="invoice_date" value={invoiceDate} onChange={(iso) => {
              setInvoiceDate(iso);
              if (!dueDateTouched) {
                const calculatedDueDate = calculateDueDate(iso, paymentTerms);
                if (calculatedDueDate) setDueDate(calculatedDueDate);
              }
            }} />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--muted)]">Date d’échéance</span>
            <DateField name="due_date" value={dueDate} onChange={(iso) => { setDueDateTouched(true); setDueDate(iso); }} />
          </label>
          {numberEditable ? (
            <InvoiceNumberField
              value={invoiceNumber}
              proposedNumber={proposedNumber}
              invoiceDate={invoiceDate}
              onChange={(next) => { setTypedNumber(next); setSubmitHint(null); }}
              onReset={() => setTypedNumber(null)}
              serverError={!state.success && state.field === "invoice_number" ? state.error : null}
            />
          ) : null}
          <details open={fullAccess} className="rounded-xl border border-[var(--border)] p-4 lg:col-span-2">
            <summary className="cursor-pointer text-sm font-medium">Conditions de règlement et notes (facultatif)</summary>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--muted)]">Conditions de paiement</span>
            <select
              value={paymentTerms}
              onChange={(e) => {
                const value = e.target.value;
                setPaymentTerms(value);
                const days = getPaymentTermsDays(value);
                if (days !== null) setPaymentTermsDays(days);
                if (!dueDateTouched) {
                  const newDueDate = calculateDueDate(invoiceDate, value);
                  if (newDueDate) setDueDate(newDueDate);
                }
              }}
              className="flex h-10 w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Sélectionner</option>
              {PAYMENT_TERMS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-medium text-[var(--muted)]">Modalités de paiement</span>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="flex h-10 w-full rounded-md border border-[var(--border)] bg-white px-3 py-2 text-sm"
            >
              <option value="">Sélectionner</option>
              {PAYMENT_METHOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>
          {paymentTerms === "custom" ? (
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-[var(--muted)]">Détail de la condition personnalisée</span>
              <Input name="custom_payment_terms" value={customPaymentTerms} onChange={(e) => setCustomPaymentTerms(e.target.value)} placeholder="Décrivez la condition…" />
            </label>
          ) : null}
          {paymentMethod === "other" ? (
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-[var(--muted)]">Détail de la modalité personnalisée</span>
              <Input name="custom_payment_method" value={customPaymentMethod} onChange={(e) => setCustomPaymentMethod(e.target.value)} placeholder="Décrivez la modalité…" />
            </label>
          ) : null}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-soft)] px-4 py-3 text-sm">
            <p className="font-medium">Total TTC</p>
            <p className="mt-1 text-lg font-semibold text-[var(--secondary)]">{totals.total_ttc.toLocaleString("fr-MA", { style: "currency", currency })}</p>
          </div>
          <label className="space-y-1.5 text-sm lg:col-span-2">
            <span className="font-medium text-[var(--muted)]">Notes client</span>
            <Textarea name="notes" rows={3} defaultValue={initialNotes ?? ""} />
          </label>
          <label className="space-y-1.5 text-sm lg:col-span-2">
            <span className="font-medium text-[var(--muted)]">Notes internes</span>
            <Textarea name="internal_notes" rows={3} defaultValue={initialInternalNotes ?? ""} />
          </label>
            </div>
          </details>
        </CardContent>
      </Card>

      {fullAccess ? <Card>
        <CardHeader><h2 className="font-semibold">Bons de livraison à facturer</h2></CardHeader>
        <CardContent className="space-y-4">
          {!customerId ? (
            <p className="text-sm text-[var(--muted)]">Sélectionnez d’abord un client pour voir ses bons de livraison.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="secondary" onClick={openDeliveryNotesModal} disabled={isLoadingDeliveries}>
                <FileText className="h-4 w-4" />
                {isLoadingDeliveries ? "Chargement…" : "Sélectionner des BL à facturer"}
              </Button>
              {selectedDeliveryNotes.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {selectedDeliveryNotes.map((delivery) => (
                    <Badge key={delivery.id} tone="info">
                      {delivery.document_number} - {delivery.lines_count ?? 0} lignes
                    </Badge>
                  ))}
                </div>
              ) : (
              <span className="text-sm text-[var(--muted)]">Aucun BL sélectionné.</span>
            )}
          </div>
          )}
          {deliveryError ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{deliveryError}</p> : null}
        </CardContent>
      </Card> : null}

      <Card className="erp-form-lines">
        <CardHeader><h2 className="font-semibold">Lignes de facture</h2><p className="mt-1 text-sm text-[var(--muted)]">Articles, prestations et montants à facturer.</p></CardHeader>
        <CardContent>
          <InvoiceLinesEditor lines={lines} onChange={setLines} products={products} units={units} taxRates={taxRates} fullAccess={fullAccess} prefillExampleLine={prefillExampleLine} onPendingLineChange={(next) => { setPendingLine(next); setSubmitHint(null); }} />
        </CardContent>
      </Card>

      {!state.success && state.error && state.field !== "invoice_number" ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>
      ) : null}

      <div className="erp-form-actions">
        <div className="flex w-full flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" asChild><Link href={cancelHref}>Annuler</Link></Button>
          <Button type="submit" disabled={pending}>{pending ? "Enregistrement…" : submitLabel}</Button>
        </div>
      </div>
      {submitHint ? (
        <p role="alert" className="max-w-xl rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-left text-sm text-amber-900 sm:ml-auto sm:text-right">{submitHint}</p>
      ) : missingStep ? (
        <p className="max-w-xl text-left text-xs text-[var(--muted)] sm:ml-auto sm:text-right">Pour enregistrer : {missingStep.charAt(0).toLowerCase() + missingStep.slice(1)}</p>
      ) : null}
      {!invoiceId ? (
        <p className="max-w-xl text-left text-xs text-[var(--muted)] sm:ml-auto sm:text-right">La facture est d’abord enregistrée en brouillon : vous pourrez la relire et la modifier, puis cliquer sur « Valider » pour la rendre définitive.</p>
      ) : null}

      <QuickCustomerDialog open={quickCustomerOpen} onOpenChange={setQuickCustomerOpen} onCreated={handleQuickCustomerCreated} />

      {fullAccess ? <BillableDeliveryNotesModal
        key={modalOpen ? selectedDeliveryNoteIds.join("|") || "new-selection" : "closed"}
        open={modalOpen}
        onOpenChange={setModalOpen}
        deliveryNotes={deliveryNotes}
        selectedIds={selectedDeliveryNoteIds}
        onConfirm={importDeliveryNotes}
      /> : null}
    </form>
  );
}
