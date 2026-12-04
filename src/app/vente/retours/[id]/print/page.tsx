import { notFound } from "next/navigation";
import { PrintActions } from "@/components/sales/print-actions";
import { SalesQuotePrintView } from "@/components/sales/sales-quote-print-view";
import { getSalesDocumentDetail } from "@/lib/sales";
import { getOrganizationDocumentIdentity } from "@/lib/company-identity";
import { getDocumentPresentation } from "@/lib/document-presentation-server";

export const dynamic = "force-dynamic";

export default async function SalesReturnPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { document, lines } = await getSalesDocumentDetail(id);

  if (!document || document.document_type !== "return_note") {
    notFound();
  }

  const [identity, presentation] = await Promise.all([
    getOrganizationDocumentIdentity(document.organization_id),
    getDocumentPresentation(document.organization_id),
  ]);

  return (
    <div className="print-preview">
      <PrintActions backHref={`/vente/retours/${document.id}`} backLabel="Retour au retour" />
      <SalesQuotePrintView document={document} lines={lines} identity={identity} presentation={presentation} title="BON DE RETOUR" showSignature />
    </div>
  );
}
