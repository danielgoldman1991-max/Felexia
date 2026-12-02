import Link from "next/link";
import { Plus } from "lucide-react";
import { ModulePage } from "@/components/erp/module-page";
import { PageHeader } from "@/components/erp/page-header";
import { Button } from "@/components/ui/button";
import { CustomerPaymentsTable } from "@/components/payments/customer-payments-table";
import { listCustomerPayments } from "@/lib/payments";
import { requireActiveWorkspace } from "@/lib/auth";
import { isReadOnlyRole } from "@/lib/auth/roles";
import { canWriteWorkspaceSubscription } from "@/lib/subscriptions/subscription-access";
import { hasFullErpAccess } from "@/lib/launch-access";
import { ESSENTIAL_EMPTY } from "@/lib/essential-empty-states";

export const dynamic = "force-dynamic";

export default async function CustomerPaymentsPage() {
  const { rows } = await listCustomerPayments();
  const workspace = await requireActiveWorkspace();
  const essentialEmpty = !isReadOnlyRole(workspace.role) && canWriteWorkspaceSubscription(workspace.subscription) && !(await hasFullErpAccess(workspace.organization.id));
  return (
    <ModulePage>
      <PageHeader
        title="Règlements reçus"
        description="Suivez les encaissements de vos clients et leur affectation aux factures."
        actions={<Button asChild><Link href="/facturation/paiements/new"><Plus className="h-4 w-4" aria-hidden="true" />Nouveau règlement</Link></Button>}
      />
      <CustomerPaymentsTable rows={rows} emptyCta={essentialEmpty ? ESSENTIAL_EMPTY.customerPayments : undefined} />
    </ModulePage>
  );
}
