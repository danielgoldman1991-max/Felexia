import { documentIdentityInfoLines, documentIdentityContact, documentPaymentMethodLabel, documentTaxRateLabel, documentTaxSummary, formatDocumentMoney, formatDocumentNumber, partyLegalLines } from "@/lib/print-format";
import { describeLineCalc } from "@/lib/line-calculation";
import { formatDate, formatNumber } from "@/lib/format";
import { getPaymentTermLabel } from "@/lib/payment-terms";
import { INVOICE_PAYMENT_STATUS_LABELS, INVOICE_STATUS_LABELS } from "@/lib/invoice-types";
import type { CustomerInvoiceLineRecord, CustomerInvoiceRecord } from "@/lib/invoice-types";
import { hasDiscount } from "@/lib/sales-types";
import type { OrganizationIdentity } from "@/lib/company-identity";
import { PrintPage } from "@/components/print/PrintPage";
import { PrintHeader } from "@/components/print/PrintHeader";
import { PrintOrganizationIdentity } from "@/components/print/PrintOrganizationIdentity";
import { PrintDocumentTitle } from "@/components/print/PrintDocumentTitle";
import { PrintPartyCard } from "@/components/print/PrintPartyCard";
import { PrintLineTable } from "@/components/print/PrintLineTable";
import { PrintTotals } from "@/components/print/PrintTotals";
import { PrintTerms } from "@/components/print/PrintTerms";
import { PrintFooter } from "@/components/print/PrintFooter";
import { PrintSummary } from "@/components/print/PrintSummary";
import { PrintTaxSummary } from "@/components/print/PrintTaxSummary";
import { PrintSignature } from "@/components/print/PrintSignature";
import { PrintWatermark } from "@/components/print/PrintWatermark";
import { PrintAmountInWords } from "@/components/print/PrintAmountInWords";
import { DEFAULT_DOCUMENT_COLUMNS, documentStyleVars, toDocumentPresentation, type DocumentPresentation } from "@/lib/document-presentation";

export function CustomerInvoicePrintView({
  invoice,
  lines,
  identity,
  presentation = toDocumentPresentation(null),
  amountInWords = null,
}: {
  invoice: CustomerInvoiceRecord;
  lines: CustomerInvoiceLineRecord[];
  identity: OrganizationIdentity;
  presentation?: DocumentPresentation;
  /** Phrase « Arrêtée la présente facture à la somme de … », calculée par la page serveur. */
  amountInWords?: string | null;
}) {
  const columns = presentation.columns ?? DEFAULT_DOCUMENT_COLUMNS;
  const discountPresent = hasDiscount(lines) && columns.discount;
  const clientLines = [
    invoice.customer_name,
    invoice.customer_address,
    invoice.customer_city,
    invoice.customer_phone ? `Tel. : ${invoice.customer_phone}` : null,
    invoice.customer_email ? `Email : ${invoice.customer_email}` : null,
    ...partyLegalLines({ ice: invoice.customer_ice, rc: invoice.customer_rc, ifNumber: invoice.customer_if, patente: invoice.customer_patente }),
  ].filter(Boolean) as string[];

  const currency = invoice.currency || identity.currency;
  const money = (value: number | null | undefined) => formatDocumentMoney(value, currency);
  const companyInfoLines = documentIdentityInfoLines(identity);

  const companyContact = documentIdentityContact(identity);
  const paymentTerms = invoice.custom_payment_terms || getPaymentTermLabel(invoice.payment_terms) || (invoice.payment_terms_days ? `${invoice.payment_terms_days} jours` : null) || presentation.paymentTerms;
  const amountWords = presentation.showAmountInWords ? amountInWords : null;
  const paymentMethod = invoice.custom_payment_method || documentPaymentMethodLabel(invoice.payment_method);

  return (
    <PrintPage style={documentStyleVars(presentation)} className={presentation.customized ? "print-page-themed" : "print-page-standard"}>
      <PrintWatermark mode={presentation.watermarkMode} text={presentation.watermarkText} logoUrl={identity.logoUrl} fallback={identity.name} />
      <PrintHeader>
        <PrintOrganizationIdentity identity={identity} infoLines={companyInfoLines} contact={companyContact} />
        <PrintDocumentTitle title="FACTURE" documentNumber={invoice.invoice_number}>
          <p><strong>Date :</strong> {formatDate(invoice.invoice_date)}</p>
          {invoice.due_date ? <p><strong>Échéance :</strong> {formatDate(invoice.due_date)}</p> : null}
          <p><strong>Statut :</strong> {INVOICE_STATUS_LABELS[invoice.status] ?? invoice.status}</p>
          <p><strong>Paiement :</strong> {INVOICE_PAYMENT_STATUS_LABELS[invoice.payment_status] ?? invoice.payment_status}</p>
        </PrintDocumentTitle>
      </PrintHeader>

      <PrintPartyCard title="Client" lines={clientLines} />

      <PrintLineTable currency={currency}
        head={
          <>
            {columns.index ? <th>#</th> : null}
            <th>Désignation</th>
            <th className="right">Quantité</th>
            {columns.unit ? <th>Unité</th> : null}
            {columns.unit_price ? <th className="right">Prix HT</th> : null}
            {discountPresent ? <th className="right">Remise</th> : null}
            {columns.tax_rate ? <th className="right">TVA</th> : null}
            {columns.total_ht ? <th className="right">Total HT</th> : null}
            {columns.total_ttc ? <th className="right">Total TTC</th> : null}
          </>
        }
      >
        {lines.map((line, index) => (
          <tr key={line.id}>
            {columns.index ? <td>{index + 1}</td> : null}
            <td>
              <p className="strong">{line.description}</p>
              {line.product_name ? <p className="muted">{line.product_name}</p> : null}
              {describeLineCalc(line) ? <p className="muted print-line-calc">{describeLineCalc(line)}</p> : null}
            </td>
            <td className="num">{formatNumber(line.quantity)}</td>
            {columns.unit ? <td>{line.unit_name ?? "-"}</td> : null}
            {columns.unit_price ? <td className="num">{formatDocumentNumber(line.unit_price_ht)}</td> : null}
            {discountPresent ? <td className="num">{line.discount_rate > 0 ? `${line.discount_rate}%` : "-"}</td> : null}
            {columns.tax_rate ? <td className="num">
              {documentTaxRateLabel(line)}
            </td> : null}
            {columns.total_ht ? <td className="num">{formatDocumentNumber(line.subtotal_ht)}</td> : null}
            {columns.total_ttc ? <td className="num strong">{formatDocumentNumber(line.total_ttc)}</td> : null}
          </tr>
        ))}
      </PrintLineTable>

      <PrintSummary aside={<>
        <PrintTaxSummary rows={documentTaxSummary(lines, currency)} />
        {paymentTerms || paymentMethod ? <PrintTerms title="Conditions de règlement">{[paymentTerms, paymentMethod].filter(Boolean).join(" · ")}</PrintTerms> : null}
        {invoice.notes ? <PrintTerms title="Notes">{invoice.notes}</PrintTerms> : null}
        {presentation.legalMentions ? <PrintTerms title="Mentions">{presentation.legalMentions}</PrintTerms> : null}
      </>}>
      <PrintTotals
        rows={[
          { label: "Total HT", value: money(invoice.subtotal_ht) },
          ...(invoice.discount_total > 0 ? [{ label: "Remises déjà déduites", value: money(invoice.discount_total) }] : []),
          { label: "Total TVA", value: money(invoice.tax_total) },
        ]}
        grandTotalLabel="Total TTC"
        grandTotalValue={money(invoice.total_ttc)}
        settlementRows={[
          { label: "Montant payé", value: money(invoice.paid_amount) },
          ...(invoice.credit_amount > 0 ? [{ label: "Avoirs imputés", value: money(invoice.credit_amount) }] : []),
          { label: "Reste à payer", value: money(invoice.remaining_amount) },
        ]}
      />
      </PrintSummary>

      {amountWords ? <PrintAmountInWords sentence={amountWords} /> : null}
      {presentation.showStampSignature ? <PrintSignature label={presentation.stampSignatureLabel} /> : null}

      <PrintFooter footerText={presentation.footerNote || identity.footerText || "Merci pour votre confiance."} name={identity.name} contact={companyContact} />
    </PrintPage>
  );
}
