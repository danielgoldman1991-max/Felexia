import { notFound } from "next/navigation";
import { PrintActions } from "@/components/sales/print-actions";
import { CustomerInvoicePrintView } from "@/components/invoices/customer-invoice-print-view";
import { getCustomerInvoiceDetail } from "@/lib/invoices";
import { getOrganizationDocumentIdentity } from "@/lib/company-identity";
import { getDocumentPresentation } from "@/lib/document-presentation-server";
import { amountInWordsSentence } from "@/lib/amount-in-words";
import { requireActiveWorkspace } from "@/lib/auth";
import { redirectIssuedEinvoicePrint } from "@/lib/e-invoicing/print-archive";

export const dynamic = "force-dynamic";

export default async function CustomerInvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workspace = await requireActiveWorkspace();
  await redirectIssuedEinvoicePrint(workspace.organization.id, "invoice", id);
  const { invoice, lines } = await getCustomerInvoiceDetail(id);

  if (!invoice) notFound();

  const [identity, presentation] = await Promise.all([
    getOrganizationDocumentIdentity(workspace.organization.id),
    getDocumentPresentation(workspace.organization.id),
  ]);

  return (
    <div className="print-preview">
      <PrintActions backHref={`/facturation/factures/${invoice.id}`} backLabel="Retour facture" />
      <CustomerInvoicePrintView invoice={invoice} lines={lines} identity={identity} presentation={presentation} amountInWords={amountInWordsSentence(invoice.total_ttc, invoice.currency ?? identity.currency)} />
    </div>
  );
}
