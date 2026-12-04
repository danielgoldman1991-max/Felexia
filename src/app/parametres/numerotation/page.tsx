import { PageHeader } from "@/components/erp/page-header";
import { NumberingSettings } from "@/components/settings/numbering-settings";
import { InvoiceNumberingFormat } from "@/components/settings/invoice-numbering-format";
import { getNumberingSettings } from "@/lib/numbering";
import { getInvoiceNumberingSettings } from "@/lib/invoice-numbering";
import { correctNumberingCounterAction } from "@/lib/actions/numbering";
import { setInvoiceNumberingAction } from "@/lib/actions/invoice-numbering";
import { requireActiveWorkspace } from "@/lib/auth";
import { DocumentNumberingFormats } from "@/components/settings/document-numbering-formats";
import { getDocumentNumberingSettings } from "@/lib/document-numbering";
import { setDocumentNumberingAction } from "@/lib/actions/document-numbering";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isAdminRole } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

export default async function NumberingSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const period = Array.isArray(params.period) ? params.period[0] : params.period;
  const workspace = await requireActiveWorkspace();
  const fullAccess = await hasFullErpAccess(workspace.organization.id);
  const [data, invoiceNumbering, documentNumbering] = await Promise.all([
    getNumberingSettings(period),
    getInvoiceNumberingSettings(workspace.organization.id, isAdminRole(workspace.role)),
    getDocumentNumberingSettings(workspace.organization.id, isAdminRole(workspace.role), fullAccess),
  ]);
  const openKey = Array.isArray(params.type) ? params.type[0] : params.type;
  return <div className="space-y-6">
    <PageHeader title="Numérotation" description="Choisissez le format de chaque type de document et consultez les prochains numéros." />
    <InvoiceNumberingFormat key={invoiceNumbering.revision ?? "standard"} data={invoiceNumbering} saveAction={setInvoiceNumberingAction} />
    <DocumentNumberingFormats data={documentNumbering} saveAction={setDocumentNumberingAction} openKey={openKey} />
    <NumberingSettings data={data} saveAction={correctNumberingCounterAction} />
  </div>;
}
