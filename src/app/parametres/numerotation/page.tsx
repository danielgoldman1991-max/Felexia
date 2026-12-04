import { PageHeader } from "@/components/erp/page-header";
import { NumberingSettings } from "@/components/settings/numbering-settings";
import { InvoiceNumberingFormat } from "@/components/settings/invoice-numbering-format";
import { getNumberingSettings } from "@/lib/numbering";
import { getInvoiceNumberingSettings } from "@/lib/invoice-numbering";
import { correctNumberingCounterAction } from "@/lib/actions/numbering";
import { setInvoiceNumberingAction } from "@/lib/actions/invoice-numbering";
import { requireActiveWorkspace } from "@/lib/auth";
import { isAdminRole } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

export default async function NumberingSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const period = Array.isArray(params.period) ? params.period[0] : params.period;
  const workspace = await requireActiveWorkspace();
  const [data, invoiceNumbering] = await Promise.all([
    getNumberingSettings(period),
    getInvoiceNumberingSettings(workspace.organization.id, isAdminRole(workspace.role)),
  ]);
  return <div className="space-y-6">
    <PageHeader title="Numérotation" description="Consultez et corrigez les prochains numéros de vos documents." />
    <InvoiceNumberingFormat key={invoiceNumbering.revision ?? "standard"} data={invoiceNumbering} saveAction={setInvoiceNumberingAction} />
    <NumberingSettings data={data} saveAction={correctNumberingCounterAction} />
  </div>;
}
