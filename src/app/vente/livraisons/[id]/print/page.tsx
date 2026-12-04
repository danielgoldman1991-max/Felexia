import { notFound } from "next/navigation";
import { PrintActions } from "@/components/sales/print-actions";
import { SalesQuotePrintView } from "@/components/sales/sales-quote-print-view";
import { getSalesDocumentDetail } from "@/lib/sales";
import { getOrganizationDocumentIdentity } from "@/lib/company-identity";
import { getDocumentPresentation } from "@/lib/document-presentation-server";

export const dynamic = "force-dynamic";

export default async function SalesDeliveryPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { document, lines } = await getSalesDocumentDetail(id);

  if (!document || document.document_type !== "delivery_note") {
    notFound();
  }

  const [identity, presentation] = await Promise.all([
    getOrganizationDocumentIdentity(document.organization_id),
    getDocumentPresentation(document.organization_id),
  ]);

  return (
    <div className="print-preview">
      <PrintActions backHref={`/vente/livraisons/${document.id}`} backLabel="Retour au BL" />
      <SalesQuotePrintView document={document} lines={lines} identity={identity} presentation={presentation} title="BON DE LIVRAISON" showSignature />
    </div>
  );
}
