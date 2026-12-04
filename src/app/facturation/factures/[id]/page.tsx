import { notFound } from "next/navigation";
import { ModulePage } from "@/components/erp/module-page";
import { CustomerInvoiceDetail } from "@/components/invoices/customer-invoice-detail";
import { getCustomerInvoiceDetail, getCustomerInvoiceDocumentFlow } from "@/lib/invoices";
import { getEntryWithLinesBySource } from "@/lib/accounting";
import { getActiveWorkspace } from "@/lib/auth";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isOperatorRole } from "@/lib/auth/operator-access";
import { isAccountingRole, isReadOnlyRole } from "@/lib/auth/roles";
import { canWriteWorkspaceSubscription } from "@/lib/subscriptions/subscription-access";
import { getMissingCompanyLegalMentions } from "@/lib/onboarding";
import { getInvoiceNumberingWarnings } from "@/lib/invoice-numbering";

export const dynamic = "force-dynamic";

export default async function CustomerInvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ invoice, lines }, documentFlow] = await Promise.all([
    getCustomerInvoiceDetail(id),
    getCustomerInvoiceDocumentFlow(id),
  ]);

  if (!invoice) notFound();

  const workspace = await getActiveWorkspace();
  const canWrite = Boolean(workspace && !isReadOnlyRole(workspace.role) && canWriteWorkspaceSubscription(workspace.subscription));
  const orgId = workspace?.organization.id;
  const fullAccess = orgId && !isOperatorRole(workspace?.role) ? await hasFullErpAccess(orgId) : false;
  const accountingEntry = orgId ? await getEntryWithLinesBySource(orgId, "customer_invoice", id) : null;
  // ESSENTIEL only: legal mentions are optional at sign-up and recalled before validating a draft.
  const [missingLegalMentions, numberingWarnings] = await Promise.all([
    orgId && canWrite && !fullAccess && invoice.status === "draft" ? getMissingCompanyLegalMentions(orgId) : Promise.resolve([]),
    // Non-blocking: gaps and dates out of order in the series, shown before « Valider ».
    orgId && canWrite && invoice.status === "draft" ? getInvoiceNumberingWarnings(orgId, invoice) : Promise.resolve([]),
  ]);

  return (
    <ModulePage>
      <CustomerInvoiceDetail companyName={workspace?.organization.name ?? null} missingLegalMentions={missingLegalMentions} numberingWarnings={numberingWarnings} fullAccess={fullAccess} canWrite={canWrite} canPostAccounting={canWrite && isAccountingRole(workspace?.role)} invoice={invoice} lines={lines} accountingEntry={accountingEntry} documentFlow={documentFlow} />
    </ModulePage>
  );
}
