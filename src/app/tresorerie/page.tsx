import Link from "next/link";
import { Plus } from "lucide-react";
import { ModulePage } from "@/components/erp/module-page";
import { PageHeader } from "@/components/erp/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { TreasuryDashboardCards } from "@/components/treasury/treasury-dashboard-cards";
import { TreasuryTransactionsTable } from "@/components/treasury/treasury-transactions-table";
import { TreasuryAccountsTable } from "@/components/treasury/treasury-accounts-table";
import { getTreasuryDashboard } from "@/lib/treasury";
import { requireActiveWorkspace } from "@/lib/auth";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isOperatorRole } from "@/lib/auth/operator-access";
import { isReadOnlyRole } from "@/lib/auth/roles";
import { EmptyState } from "@/components/erp/empty-state";
import { EssentialEmptyAction } from "@/components/erp/essential-empty-action";
import { ESSENTIAL_EMPTY } from "@/lib/essential-empty-states";

export const dynamic = "force-dynamic";

export default async function TreasuryDashboardPage() {
  const workspace = await requireActiveWorkspace();
  const fullAccess = !isOperatorRole(workspace.role) && await hasFullErpAccess(workspace.organization.id);
  const canWrite = !isOperatorRole(workspace.role) && !isReadOnlyRole(workspace.role);
  const dashboard = await getTreasuryDashboard();
  // ESSENTIEL, no account yet: one sentence and one button instead of empty tiles and tables.
  if (!fullAccess && canWrite && dashboard.accounts.length === 0 && dashboard.recentTransactions.length === 0) {
    return (
      <ModulePage>
        <PageHeader title="Trésorerie" description="Retrouvez vos soldes bancaires, votre caisse et vos entrées et sorties d’argent." />
        <EmptyState title="Aucun compte pour le moment" description={ESSENTIAL_EMPTY.treasuryAccounts.description} action={<EssentialEmptyAction cta={ESSENTIAL_EMPTY.treasuryAccounts} />} />
      </ModulePage>
    );
  }
  return (
    <ModulePage>
      <PageHeader
        title="Trésorerie"
        description="Retrouvez vos soldes bancaires, votre caisse et vos entrées et sorties d’argent."
        actions={canWrite ? <><Button variant="secondary" asChild><Link href="/tresorerie/comptes/new"><Plus className="h-4 w-4" /> Ajouter un compte</Link></Button><Button asChild><Link href="/tresorerie/mouvements/new"><Plus className="h-4 w-4" /> Nouveau mouvement</Link></Button></> : undefined}
      />
      <div className="space-y-6">
        <TreasuryDashboardCards counters={dashboard} fullAccess={fullAccess} />
        <p className="text-sm text-[var(--muted)]">Pour régler une facture, utilisez <Link href="/facturation/paiements/new" className="font-medium text-[var(--primary)] underline">un règlement client</Link> ou <Link href="/achats/paiements/new" className="font-medium text-[var(--primary)] underline">un règlement fournisseur</Link>. Le mouvement de trésorerie est créé lorsque vous enregistrez le règlement.</p>
        <Card>
          <CardHeader><h2 className="font-semibold">Comptes avec soldes</h2></CardHeader>
          <CardContent><TreasuryAccountsTable rows={dashboard.accounts} canManage={canWrite} /></CardContent>
        </Card>
        <Card>
          <CardHeader><h2 className="font-semibold">Derniers mouvements</h2></CardHeader>
          <CardContent><TreasuryTransactionsTable rows={dashboard.recentTransactions} fullAccess={fullAccess} /></CardContent>
        </Card>
      </div>
    </ModulePage>
  );
}
