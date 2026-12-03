"use client";

import Link from "next/link";
import { useActionState, useState, useCallback, useMemo } from "react";
import { useOnboardingFormFunnel } from "@/lib/onboarding-form-funnel";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/erp/page-header";
import { Table, Td, Th } from "@/components/ui/table";
import { SupplierCombobox } from "@/components/purchases/supplier-combobox";
import { PurchaseProductCombobox } from "@/components/purchases/purchase-product-combobox";
import { DateField } from "@/components/ui/date-field";
import { createSupplierInvoice, updateSupplierInvoice } from "@/lib/purchase-actions";
import { calculateSupplierInvoiceLine } from "@/lib/purchase-line-amounts";
import { dueDateFromTerms } from "@/lib/payment-terms";
import { quantityDraftError, roundInvoice2 } from "@/lib/invoice-calculations";
import type { SupplierInvoiceLineFormValue, BillableSupplierReceipt, SupplierInvoiceRecord, SupplierInvoiceLineRecord, PurchaseProductOption } from "@/lib/purchase-types";

export function SupplierInvoiceForm({
  suppliers,
  products,
  billableReceipts,
  invoice,
  lines: initialLines,
  prefillSupplierId: prefilledSupplierId,
  prefillSourceReceiptId: prefilledSourceReceiptId,
  prefillLines,
  fullAccess = false,
  taxRates = [],
}: {
  suppliers: { id: string; name: string; ice: string | null; payment_terms?: string | null; payment_terms_days?: number | null; supplier_payment_terms?: string | null }[];
  products: PurchaseProductOption[];
  billableReceipts?: BillableSupplierReceipt[];
  invoice?: SupplierInvoiceRecord | null;
  lines?: SupplierInvoiceLineRecord[];
  prefillSupplierId?: string;
  prefillSourceReceiptId?: string;
  prefillLines?: SupplierInvoiceLineFormValue[];
  fullAccess?: boolean;
  taxRates?: { id: string; rate: number; is_default?: boolean }[];
}) {
  function emptyLine(): SupplierInvoiceLineFormValue {
    const tax = taxRates.find((item) => item.is_default) ?? taxRates.find((item) => Number(item.rate) === 20) ?? taxRates[0];
    return { id: crypto.randomUUID(), mode: "free", product_id: "", product_name: "", description: "", quantity: 1, unit_id: "", unit_name: fullAccess ? "" : "unité", unit_price_ht: 0, discount_rate: 0, tax_rate_id: fullAccess ? "" : tax?.id ?? "", tax_rate: fullAccess ? 0 : Number(tax?.rate ?? 0), subtotal_ht: 0, discount_amount: 0, tax_amount: 0, total_ttc: 0 };
  }
  const isEdit = !!invoice;
  const [supplierId, setSupplierId] = useState(invoice?.supplier_id ?? prefilledSupplierId ?? "");
  const [invoiceDate, setInvoiceDate] = useState(invoice?.invoice_date ?? new Date().toISOString().slice(0, 10));
  const [dueDateTouched, setDueDateTouched] = useState(Boolean(invoice?.due_date));
  const [dueDate, setDueDate] = useState(invoice?.due_date ?? "");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState(invoice?.supplier_invoice_number ?? "");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [sourceReceiptId, setSourceReceiptId] = useState(invoice?.source_receipt_id ?? prefilledSourceReceiptId ?? "");
  const [showReceiptsModal, setShowReceiptsModal] = useState(false);

  const [lineError, setLineError] = useState<string | null>(null);
  const [qtyText, setQtyText] = useState<Record<string, string>>({});
  const [lines, setLines] = useState<SupplierInvoiceLineFormValue[]>(() => {
    if (initialLines && initialLines.length > 0) return initialLines.map((l) => ({ id: l.id, mode: "product" as const, product_id: l.product_id ?? "", product_name: l.product_name ?? "", description: l.description, quantity: l.quantity, unit_id: l.unit_id ?? "", unit_name: l.unit_name ?? "", unit_price_ht: l.unit_price_ht, discount_rate: l.discount_rate, tax_rate_id: l.tax_rate_id ?? "", tax_rate: l.tax_rate, subtotal_ht: l.subtotal_ht, discount_amount: l.discount_amount, tax_amount: l.tax_amount, total_ttc: l.total_ttc, source_line_id: l.source_line_id, source_document_id: l.source_document_id }));
    if (prefillLines && prefillLines.length > 0) return prefillLines;
    return fullAccess ? [] : [emptyLine()];
  });

  const action = isEdit ? updateSupplierInvoice : createSupplierInvoice;
  const [state, formAction, pending] = useActionState(action, { success: true });
  const purchaseFunnel = useOnboardingFormFunnel("purchase_form_shown", "purchase_form_abandoned", !isEdit);
  const totals = useMemo(() => lines.reduce((sum, line) => {
    const calculated = calculateSupplierInvoiceLine(line);
    return { ht: roundInvoice2(sum.ht + calculated.subtotal_ht - calculated.discount_amount), tax: roundInvoice2(sum.tax + calculated.tax_amount), ttc: roundInvoice2(sum.ttc + calculated.total_ttc) };
  }, { ht: 0, tax: 0, ttc: 0 }), [lines]);

  const importReceiptLines = useCallback((receipt: BillableSupplierReceipt) => {
    setLines((prev) => [
      ...prev,
      ...receipt.lines.map((l) => {
        return calculateSupplierInvoiceLine({
        id: crypto.randomUUID(),
        mode: "product" as const,
        product_id: l.product_id ?? "",
        product_name: l.product_name ?? "",
        description: l.description,
        quantity: l.quantity,
        unit_id: l.unit_id ?? "",
        unit_name: l.unit_name ?? "",
        unit_price_ht: l.unit_price_ht,
        discount_rate: l.discount_rate,
        tax_rate_id: l.tax_rate_id ?? "",
        tax_rate: l.tax_rate,
        subtotal_ht: 0,
        discount_amount: 0,
        tax_amount: 0,
        total_ttc: 0,
        source_line_id: l.id,
        source_document_id: receipt.id,
      });
      }),
    ]);
    setSourceReceiptId(receipt.id);
    setShowReceiptsModal(false);
  }, []);

  function addFreeLine() {
    setLines((prev) => [...prev, emptyLine()]);
  }

  const addProductLine = useCallback((product: PurchaseProductOption) => {
    setLines((prev) => [...prev, { id: crypto.randomUUID(), mode: "product", product_id: product.id, product_name: product.name, description: product.name, quantity: 1, unit_id: product.unit_id ?? "", unit_name: product.unit_name ?? "", unit_price_ht: product.purchase_price_ht, discount_rate: 0, tax_rate_id: product.tax_rate_id ?? "", tax_rate: product.tax_rate_value ?? 0, subtotal_ht: product.purchase_price_ht, discount_amount: 0, tax_amount: (product.tax_rate_value ?? 0) / 100 * product.purchase_price_ht, total_ttc: product.purchase_price_ht + ((product.tax_rate_value ?? 0) / 100 * product.purchase_price_ht) }]);
  }, []);

  const updateLine = useCallback((index: number, field: string, value: string | number) => {
    setLines((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      if (field === "tax_rate") next[index].tax_rate_id = "";
      if (["quantity", "unit_price_ht", "discount_rate", "tax_rate"].includes(field)) {
        next[index] = calculateSupplierInvoiceLine(next[index]);
      }
      return next;
    });
  }, []);

  const removeLine = useCallback((index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  }, []);

  function handleSubmit(formData: FormData) {
    if (lines.some((line) => Number(line.quantity) < 0) || Object.values(qtyText).some((value) => quantityDraftError(value))) {
      setLineError("La quantité ne peut pas être négative.");
      return;
    }
    setLineError(null);
    if (isEdit) formData.set("id", invoice!.id);
    formData.set("supplier_id", supplierId);
    formData.set("invoice_date", invoiceDate);
    if (dueDate) formData.set("due_date", dueDate);
    formData.set("supplier_invoice_number", supplierInvoiceNumber);
    if (notes) formData.set("notes", notes);
    if (sourceReceiptId) formData.set("source_receipt_id", sourceReceiptId);
    formData.set("lines", JSON.stringify(lines.map((l) => ({ ...l, unit_id: l.unit_id || null, unit_name: l.unit_name || null, tax_rate_id: l.tax_rate_id || null }))));
    purchaseFunnel.markSubmitted();
    formAction(formData);
  }

  const unInvoicedReceipts = (billableReceipts ?? []).filter((r) => !r.already_invoiced && (!supplierId || r.supplier_id === supplierId));

  return (
    <div className="space-y-6">
      <PageHeader title={isEdit ? "Modifier la facture d’achat" : "Nouvelle facture d’achat"} description={isEdit ? invoice!.invoice_number : fullAccess ? "Créer une facture fournisseur, directement ou depuis une réception." : "Choisissez le fournisseur, puis saisissez les lignes de sa facture."} />

      <form action={handleSubmit} className="erp-form">
        <Card>
          <CardHeader><h2 className="font-semibold">Fournisseur et références</h2><p className="mt-1 text-sm text-[var(--muted)]">Reprenez les références et les dates de la facture reçue.</p></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className="text-xs font-medium uppercase text-[var(--muted)]">Fournisseur</label>
              <SupplierCombobox suppliers={suppliers} value={supplierId} onChange={(nextId) => {
                setSupplierId(nextId);
                if (dueDateTouched) return;
                const supplier = suppliers.find((item) => item.id === nextId);
                const nextDue = dueDateFromTerms(invoiceDate, supplier?.supplier_payment_terms || supplier?.payment_terms, supplier?.payment_terms_days);
                if (nextDue) setDueDate(nextDue);
              }} />
              {suppliers.length === 0 ? <p className="mt-2 text-sm"><Link href="/tiers/new?type=supplier" className="font-medium text-[var(--primary)] underline">Créer mon premier fournisseur</Link></p> : null}
            </div>
            <DateField label="Date de facture" value={invoiceDate} onChange={(iso) => {
              setInvoiceDate(iso);
              if (dueDateTouched) return;
              const supplier = suppliers.find((item) => item.id === supplierId);
              const nextDue = dueDateFromTerms(iso, supplier?.supplier_payment_terms || supplier?.payment_terms, supplier?.payment_terms_days);
              if (nextDue) setDueDate(nextDue);
            }} />
            <DateField label="Échéance" value={dueDate} onChange={(iso) => { setDueDateTouched(true); setDueDate(iso); }} placeholder="jj/mm/aaaa" />
            <div>
              <label className="text-xs font-medium uppercase text-[var(--muted)]">N° de facture fournisseur <span className="text-red-500">*</span></label>
              <input aria-label="Numéro facture fournisseur" value={supplierInvoiceNumber} onChange={(e) => setSupplierInvoiceNumber(e.target.value)} placeholder="Ex. : FAC-2026-00125" required className="mt-1 block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="text-xs font-medium uppercase text-[var(--muted)]">Notes</label>
              <textarea aria-label="Notes sur la facture fournisseur" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </CardContent>
        </Card>

        <Card className="erp-form-lines mt-6">
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Lignes de facture</h2>
            <div className="flex flex-wrap gap-2">
              {fullAccess && !isEdit && supplierId ? (
                <Button type="button" variant="secondary" onClick={() => setShowReceiptsModal(true)}>
                  Importer depuis une réception
                </Button>
              ) : null}
              {fullAccess ? <PurchaseProductCombobox products={products} onSelect={addProductLine} /> : <details className="rounded-lg border border-[var(--border)] p-2"><summary className="cursor-pointer text-sm font-medium">Depuis mon catalogue</summary><div className="mt-2"><PurchaseProductCombobox products={products} onSelect={addProductLine} /></div></details>}
              <Button type="button" variant="secondary" onClick={addFreeLine}><Plus className="h-4 w-4" /> Ajouter une ligne</Button>
            </div>
          </CardHeader>
          <CardContent>
            {fullAccess && showReceiptsModal && unInvoicedReceipts.length > 0 ? (
              <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
                <h3 className="text-sm font-semibold mb-2">Réceptions à facturer</h3>
                {unInvoicedReceipts.map((r) => (
                  <div key={r.id} className="mb-2 flex items-center justify-between rounded border bg-white p-2">
                    <span className="text-sm">{r.document_number} - {r.supplier_name} ({r.lines.length} lignes)</span>
                    <Button type="button" variant="secondary" onClick={() => importReceiptLines(r)}>Importer</Button>
                  </div>
                ))}
              </div>
            ) : null}
            {lines.length === 0 ? (
              <p className="py-4 text-sm text-[var(--muted)]">Ajoutez une ligne pour décrire votre achat.</p>
            ) : (
              <Table>
                <thead><tr>{fullAccess ? <Th>Produit</Th> : null}<Th>Description</Th><Th>Qté</Th>{fullAccess ? <Th>Unité</Th> : null}<Th>Prix HT</Th>{fullAccess ? <Th>Remise %</Th> : null}<Th>Total HT</Th><Th>TVA %</Th><Th>Total TTC</Th><Th></Th></tr></thead>
                <tbody>
                  {lines.map((line, i) => (
                    <tr key={line.id}>
                      {fullAccess ? <Td>{line.product_name || "Ligne libre"}</Td> : null}
                      <Td><input aria-label={`Description de la ligne ${i + 1}`} required value={line.description} onChange={(e) => updateLine(i, "description", e.target.value)} className="w-48 rounded border border-input bg-background px-2 py-2 text-sm" /></Td>
                      <Td><input aria-label={`Quantité de la ligne ${i + 1}`} type="text" inputMode="decimal" value={qtyText[line.id] ?? String(line.quantity)} onChange={(e) => { const raw = e.target.value; setQtyText((prev) => ({ ...prev, [line.id]: raw })); if (quantityDraftError(raw)) { setLineError("La quantité ne peut pas être négative."); return; } setLineError(null); if (raw.trim() === "" || raw.endsWith(".") || raw.endsWith(",")) return; updateLine(i, "quantity", Number(raw.replace(",", "."))); }} className="w-20 rounded border border-input bg-background px-2 py-2 text-sm" /></Td>
                      {fullAccess ? <Td><input aria-label={`Unité de la ligne ${i + 1}`} value={line.unit_name} onChange={(e) => updateLine(i, "unit_name", e.target.value)} className="w-16 rounded border border-input bg-background px-2 py-1 text-xs" />{!line.unit_name ? <Badge tone="warning">À compléter</Badge> : null}</Td> : null}
                      <Td><input aria-label={`Prix HT de la ligne ${i + 1}`} type="number" min="0.01" step="0.01" value={line.unit_price_ht} onChange={(e) => updateLine(i, "unit_price_ht", e.target.value)} className="w-24 rounded border border-input bg-background px-2 py-2 text-sm" /></Td>
                      {fullAccess ? <Td><input aria-label={`Remise de la ligne ${i + 1}`} type="number" min="0" max="100" step="0.01" value={line.discount_rate} onChange={(e) => updateLine(i, "discount_rate", e.target.value)} className="w-14 rounded border border-input bg-background px-2 py-1 text-xs" /></Td> : null}
                      <Td className="text-xs">{roundInvoice2(calculateSupplierInvoiceLine(line).subtotal_ht - calculateSupplierInvoiceLine(line).discount_amount).toFixed(2)}</Td>
                      <Td><input aria-label={`TVA de la ligne ${i + 1}`} type="number" min="0" max="100" step="0.01" value={line.tax_rate} onChange={(e) => updateLine(i, "tax_rate", e.target.value)} className="w-20 rounded border border-input bg-background px-2 py-2 text-sm" /></Td>
                      <Td className="text-xs">{calculateSupplierInvoiceLine(line).total_ttc.toFixed(2)}</Td>
                      <Td><button type="button" aria-label={`Supprimer la ligne ${i + 1}`} onClick={() => removeLine(i)} className="text-red-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></button></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
          <CardContent className="erp-form-summary flex flex-wrap justify-end gap-4 border-t border-[var(--border)] pt-4 text-sm"><span>Total HT : {totals.ht.toFixed(2)} MAD</span><span>TVA : {totals.tax.toFixed(2)} MAD</span><strong>Total TTC : {totals.ttc.toFixed(2)} MAD</strong></CardContent>
        </Card>

        {lineError ? <p role="alert" className="mt-2 text-sm text-red-600">{lineError}</p> : null}
        {!state.success && state.error ? <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p> : null}

        <div className="erp-form-actions mt-6 flex gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Enregistrement…" : isEdit ? "Enregistrer" : "Créer la facture d’achat"}
          </Button>
          <Button type="button" variant="secondary" asChild><Link href="/achats/factures">Annuler</Link></Button>
        </div>
      </form>
    </div>
  );
}
