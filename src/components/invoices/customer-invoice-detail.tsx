"use client";

import Link from "next/link";
import { describeLineCalc } from "@/lib/line-calculation";
import { useActionState } from "react";
import { AlertTriangle, Bell, BookOpenCheck, CheckCircle2, FileText, MessageCircle, Printer, RotateCcw, Send, WalletCards, XCircle } from "lucide-react";
import { EmptyState } from "@/components/erp/empty-state";
import { MoneyDisplay } from "@/components/erp/money-display";
import { PageHeader } from "@/components/erp/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { InvoicePaymentStatusBadge, InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { DocumentFlowMap } from "@/components/shared/document-flow-map";
import { cancelCustomerInvoice, markInvoiceAsSent, validateCustomerInvoice } from "@/lib/invoice-actions";
import { postCustomerInvoiceToAccounting } from "@/lib/accounting-actions";
import { getPaymentTermLabel, getPaymentMethodLabel } from "@/lib/payment-terms";
import { hasDiscount } from "@/lib/sales-types";
import type { CustomerInvoiceLineRecord, CustomerInvoiceRecord, InvoiceActionResult } from "@/lib/invoice-types";
import type { DocumentFlowStep } from "@/lib/document-flow-types";
import { formatDate } from "@/lib/format";
import type { NumberingWarning } from "@/lib/invoice-numbering-model";
import { buildInvoiceWhatsAppMessage, invoiceWhatsAppHref, normalizeWhatsAppPhone } from "@/lib/invoice-share";

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return <div><p className="text-xs font-medium uppercase text-[var(--muted)]">{label}</p><div className="mt-1 text-sm">{value ?? "-"}</div></div>;
}

function actionWithId(action: (prev: InvoiceActionResult, formData: FormData) => Promise<InvoiceActionResult>, id: string) {
  return (prev: InvoiceActionResult) => {
    const formData = new FormData();
    formData.set("id", id);
    return action(prev, formData);
  };
}

function accountingActionWithInvoiceId(action: (prev: InvoiceActionResult, formData: FormData) => Promise<InvoiceActionResult>, invoiceId: string) {
  return (prev: InvoiceActionResult) => {
    const formData = new FormData();
    formData.set("invoice_id", invoiceId);
    return action(prev, formData);
  };
}

function ActionForm({ label, action, icon, variant = "secondary" }: { label: string; action: (prev: InvoiceActionResult) => Promise<InvoiceActionResult>; icon?: React.ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  const [state, formAction, pending] = useActionState(action, { success: true });
  return <form action={formAction} className="inline-flex flex-col gap-1"><Button variant={variant} disabled={pending}>{icon}{label}</Button>{!state.success && state.error ? <span className="text-xs text-red-600">{state.error}</span> : null}</form>;
}

type AccountingEntryInfo = {
  entry: Record<string, unknown> | null;
  lines: Array<Record<string, unknown>>;
};

export function CustomerInvoiceDetail({ companyName = null, invoice, lines, accountingEntry, documentFlow, fullAccess = false, canWrite = false, canPostAccounting = false, missingLegalMentions = [], numberingWarnings = [] }: { companyName?: string | null; missingLegalMentions?: string[]; numberingWarnings?: NumberingWarning[]; invoice: CustomerInvoiceRecord; lines: CustomerInvoiceLineRecord[]; accountingEntry?: AccountingEntryInfo | null; documentFlow?: DocumentFlowStep[]; fullAccess?: boolean; canWrite?: boolean; canPostAccounting?: boolean }) {
  const discountPresent = hasDiscount(lines);
  const shareable = !["draft", "cancelled"].includes(invoice.status);
  const customerWhatsApp = normalizeWhatsAppPhone(invoice.customer_phone);
  const whatsAppHref = shareable ? invoiceWhatsAppHref(invoice.customer_phone, buildInvoiceWhatsAppMessage({
    invoiceNumber: invoice.invoice_number, invoiceDate: invoice.invoice_date, dueDate: invoice.due_date, customerName: invoice.customer_name ?? null,
    companyName, totalTtc: invoice.total_ttc, remaining: invoice.remaining_amount, currency: invoice.currency,
  })) : null;
  return (
    <div className="space-y-6">
      <PageHeader
        title={`Facture ${invoice.invoice_number}`}
        description={invoice.customer_name ?? ""}
        actions={(
          <>
            {whatsAppHref ? (
              <Button type="button" asChild>
                <a href={whatsAppHref} target="_blank" rel="noopener noreferrer" data-testid="invoice-whatsapp"><MessageCircle className="h-4 w-4" aria-hidden="true" /> Envoyer par WhatsApp</a>
              </Button>
            ) : null}
            <Button type="button" variant="secondary" asChild><Link href={`/facturation/factures/${invoice.id}/print`} target="_blank"><Printer className="h-4 w-4" /> Imprimer / PDF</Link></Button>
            {!["draft", "cancelled"].includes(invoice.status) ? <Button type="button" variant="secondary" asChild><Link href={`/facturation/electronique/factures/${invoice.id}`}><FileText className="h-4 w-4" />Documents électroniques</Link></Button> : null}
            {canWrite && !["draft", "cancelled", "paid"].includes(invoice.status) && invoice.remaining_amount > 0 ? (
              <Button type="button" variant="secondary" asChild><Link href={`/facturation/factures/${invoice.id}/paiement`}><WalletCards className="h-4 w-4" /> Enregistrer paiement</Link></Button>
            ) : null}
            {canWrite && ["validated", "sent", "partially_paid", "paid"].includes(invoice.status) ? (
              <Button type="button" variant="secondary" asChild><Link href={`/facturation/avoirs/new?invoiceId=${invoice.id}`}><RotateCcw className="h-4 w-4" /> Créer un avoir</Link></Button>
            ) : null}
            {canWrite && fullAccess && invoice.due_date && new Date(invoice.due_date) < new Date() && invoice.remaining_amount > 0 && !["draft", "cancelled"].includes(invoice.status) ? (
              <Button type="button" variant="secondary" asChild><Link href={`/facturation/relances/new?customerId=${invoice.customer_id}`}><Bell className="h-4 w-4" /> Créer la relance</Link></Button>
            ) : null}
            {canWrite && invoice.status === "draft" ? (
              <>
                <Button type="button" variant="secondary" asChild><Link href={`/facturation/factures/${invoice.id}/edit`}>Modifier</Link></Button>
                <ActionForm label="Valider" icon={<CheckCircle2 className="h-4 w-4" />} action={actionWithId(validateCustomerInvoice, invoice.id)} />
                <ActionForm label="Annuler" icon={<XCircle className="h-4 w-4" />} variant="danger" action={actionWithId(cancelCustomerInvoice, invoice.id)} />
              </>
            ) : null}
            {canWrite && invoice.status === "validated" ? <ActionForm label="Marquer comme envoyée" icon={<Send className="h-4 w-4" />} action={actionWithId(markInvoiceAsSent, invoice.id)} /> : null}
          </>
        )}
      />
      {canWrite && invoice.status === "draft" && missingLegalMentions.length > 0 ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--primary)_25%,transparent)] bg-[var(--primary-soft)] px-4 py-3 text-sm">
          <span>
            <span className="font-semibold">Avant de valider votre facture :</span>{" "}
            complétez les mentions de votre entreprise qui apparaîtront sur la facture ({missingLegalMentions.join(", ")}).
          </span>
          <Link href="/parametres/entreprise" className="font-semibold text-[var(--primary)] underline">Compléter mon entreprise</Link>
        </div>
      ) : null}
      {canWrite && invoice.status === "draft" && numberingWarnings.length > 0 ? (
        <div role="status" data-testid="numbering-warnings" className="space-y-2 rounded-[var(--radius-lg)] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4" aria-hidden="true" /> À vérifier avant de valider (la validation reste possible)</p>
          <ul className="list-disc space-y-1 pl-5">
            {numberingWarnings.map((warning) => <li key={warning.kind + warning.message}>{warning.message}</li>)}
          </ul>
        </div>
      ) : null}
      {fullAccess ? <DocumentFlowMap steps={documentFlow ?? []} /> : null}
      {whatsAppHref ? (
        <p className="text-sm text-[var(--muted)]" data-testid="invoice-share-help">
          « Envoyer par WhatsApp » ouvre WhatsApp sur votre téléphone avec un message prêt{customerWhatsApp ? ` pour ${invoice.customer_name ?? "votre client"}` : " ; choisissez le contact du client"}. Joignez le PDF (Imprimer / PDF, puis Enregistrer) avant d’envoyer. Felexia n’envoie rien à votre place.
        </p>
      ) : null}
      {invoice.status === "validated" || invoice.status === "sent" ? <p className="text-sm text-[var(--muted)]">Par email : téléchargez le PDF depuis Imprimer puis joignez-le à votre message. « Marquer comme envoyée » met à jour le suivi ; ce bouton n’envoie pas d’email.</p> : null}
      <Card><CardContent className="flex flex-wrap items-center gap-3"><InvoiceStatusBadge status={invoice.status} /><InvoicePaymentStatusBadge status={invoice.payment_status} /><span className="text-sm text-[var(--muted)]">Cree le {formatDate(invoice.created_at)}</span></CardContent></Card>
      <Card>
        <CardHeader><h2 className="font-semibold">Informations facture</h2></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Info label="Client" value={invoice.customer_name} />
          <Info label="Date facture" value={formatDate(invoice.invoice_date)} />
          <Info label="Échéance" value={invoice.due_date ? formatDate(invoice.due_date) : null} />
          {fullAccess ? <Info label="Source" value={invoice.source_order_number ?? invoice.source_delivery_number ?? invoice.source_document_number ?? invoice.source_type ?? "manual"} /> : null}
          {invoice.payment_terms || invoice.payment_method ? (
            <>
              <Info label="Conditions de paiement" value={getPaymentTermLabel(invoice.payment_terms) || (invoice.payment_terms_days ? `${invoice.payment_terms_days} jours` : null)} />
              <Info label="Modalites de paiement" value={getPaymentMethodLabel(invoice.payment_method)} />
            </>
          ) : null}
          {invoice.custom_payment_terms ? <Info label="Detail condition" value={invoice.custom_payment_terms} /> : null}
          {invoice.custom_payment_method ? <Info label="Detail modalite" value={invoice.custom_payment_method} /> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><h2 className="font-semibold">Lignes</h2></CardHeader>
        <CardContent>
          {lines.length === 0 ? <EmptyState title="Aucune ligne" description="Cette facture ne contient aucune ligne." /> : (
            <Table>
              <thead><tr><Th>#</Th><Th>Produit</Th><Th>Description</Th><Th>Quantité</Th><Th>Unite</Th><Th>Prix HT</Th>{discountPresent ? <Th>Remise</Th> : null}<Th>Total HT</Th><Th>TVA</Th><Th>Total TTC</Th></tr></thead>
              <tbody>{lines.map((line, index) => <tr key={line.id}><Td>{index + 1}</Td><Td>{line.product_name || "Ligne libre"}</Td><Td>{line.description}</Td><Td>{line.quantity}{describeLineCalc(line) ? <span className="block text-[11px] text-[var(--muted)]">{describeLineCalc(line)}</span> : null}</Td><Td>{line.unit_name ?? "-"}</Td><Td><MoneyDisplay value={line.unit_price_ht} /></Td>{discountPresent ? <Td>{line.discount_rate > 0 ? `${line.discount_rate}%` : "-"}</Td> : null}<Td><MoneyDisplay value={line.subtotal_ht} /></Td><Td>{line.tax_rate > 0 ? `${line.tax_rate}%` : "-"}</Td><Td><MoneyDisplay value={line.total_ttc} /></Td></tr>)}</tbody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><h2 className="font-semibold">Totaux</h2></CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-5">
          <Info label="Total HT" value={<MoneyDisplay value={invoice.subtotal_ht} />} />
          {discountPresent ? <Info label="Remise" value={<MoneyDisplay value={invoice.discount_total} />} /> : null}
          <Info label="TVA" value={<MoneyDisplay value={invoice.tax_total} />} />
          <Info label="Total TTC" value={<span className="font-semibold"><MoneyDisplay value={invoice.total_ttc} /></span>} />
          <Info label="Avoirs affectes" value={<MoneyDisplay value={invoice.credit_amount} />} />
          <Info label="Reste a payer" value={<MoneyDisplay value={invoice.remaining_amount} />} />
        </CardContent>
      </Card>
      <details open={fullAccess} className="rounded-xl border border-[var(--border)] p-4">
        <summary className="cursor-pointer text-sm font-medium">{canPostAccounting && !accountingEntry?.entry && !["draft", "cancelled"].includes(invoice.status) ? "Journal comptable · Comptabiliser" : "Journal comptable"}</summary>
        <Card className="mt-3">
        <CardHeader><h2 className="font-semibold">Comptabilité</h2></CardHeader>
        <CardContent>
          {accountingEntry?.entry ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm">
                    Écriture <Link href={`/comptabilite/ecritures/${accountingEntry.entry.id}`} className="font-medium text-indigo-700 hover:text-indigo-900 hover:underline">{String(accountingEntry.entry.entry_number ?? "")}</Link>
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Journal: {String(accountingEntry.entry.journal_code ?? "-")} | {formatDate(String(accountingEntry.entry.entry_date ?? ""))}
                  </p>
                </div>
                <Badge tone={(accountingEntry.entry.status as string) === "posted" ? "success" : "neutral"}>
                  {String(accountingEntry.entry.status ?? "") === "posted" ? "Comptabilisée" : String(accountingEntry.entry.status ?? "")}
                </Badge>
              </div>
              <div className="flex gap-4 text-sm">
                <span className="text-[var(--muted)]">Total débit : <strong className="text-[var(--foreground)]"><MoneyDisplay value={Number(accountingEntry.entry.total_debit ?? 0)} /></strong></span>
                <span className="text-[var(--muted)]">Total crédit : <strong className="text-[var(--foreground)]"><MoneyDisplay value={Number(accountingEntry.entry.total_credit ?? 0)} /></strong></span>
              </div>
              <Button variant="secondary" className="h-8 px-3 text-xs" asChild><Link href={`/comptabilite/ecritures/${accountingEntry.entry.id}`}>Voir l’écriture</Link></Button>
            </div>
          ) : invoice.status === "draft" || invoice.status === "cancelled" ? (
            <p className="text-sm text-[var(--muted)]">L’écriture comptable pourra être générée après validation de la facture.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-[var(--muted)]">Aucune écriture comptable générée pour cette facture.</p>
              {canPostAccounting ? <ActionForm label="Comptabiliser" icon={<BookOpenCheck className="h-4 w-4" />} action={accountingActionWithInvoiceId(postCustomerInvoiceToAccounting, invoice.id)} /> : null}
            </div>
          )}
        </CardContent>
      </Card>
      </details>
      {invoice.notes || invoice.internal_notes ? <Card><CardHeader><h2 className="font-semibold">Notes</h2></CardHeader><CardContent className="grid gap-4 md:grid-cols-2"><Info label="Notes client" value={invoice.notes} /><Info label="Notes internes" value={invoice.internal_notes} /></CardContent></Card> : null}
    </div>
  );
}
