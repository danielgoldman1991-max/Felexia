import { ModulePage } from "@/components/erp/module-page";
import { PageHeader } from "@/components/erp/page-header";
import { EmptyState } from "@/components/erp/empty-state";
import { CollectionsBoardView } from "@/components/collections/collections-board";
import { requireActiveWorkspace } from "@/lib/auth";
import { isReadOnlyRole } from "@/lib/auth/roles";
import { canWriteWorkspaceSubscription } from "@/lib/subscriptions/subscription-access";
import { createClient } from "@/lib/supabase/server";
import { embeddedCustomerName } from "@/lib/sales/collection";
import { buildCollectionsBoard } from "@/lib/sales/collections-board";

export const dynamic = "force-dynamic";

export default async function CollectionsPage() {
  const workspace = await requireActiveWorkspace();
  const canCollect = !isReadOnlyRole(workspace.role) && canWriteWorkspaceSubscription(workspace.subscription);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_invoices")
    .select("id, invoice_number, invoice_date, due_date, status, payment_status, total_ttc, paid_amount, remaining_amount, customer:customer_id(name)")
    .eq("organization_id", workspace.organization.id)
    .not("status", "in", "(draft,cancelled)")
    .is("archived_at", null)
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(2000);
  const header = <PageHeader title="Suivi des encaissements" description="Ce qui est encaissé, ce qui reste à recouvrer et les paiements partiels. Encaissez une facture en un geste." />;
  if (error) {
    return <ModulePage>{header}<EmptyState title="Impossible de charger les encaissements" description="Réessayez dans un instant. Vos données sont conservées." /></ModulePage>;
  }
  const board = buildCollectionsBoard((data ?? []).map((row) => ({
    id: row.id as string,
    number: (row.invoice_number as string | null) ?? "Sans numéro",
    customer: embeddedCustomerName(row.customer),
    invoiceDate: (row.invoice_date as string | null) ?? null,
    dueDate: (row.due_date as string | null) ?? null,
    status: row.status as string,
    paymentStatus: (row.payment_status as string | null) ?? null,
    total: Number(row.total_ttc ?? 0),
    paid: Number(row.paid_amount ?? 0),
    remaining: Number(row.remaining_amount ?? 0),
  })), new Date().toISOString().slice(0, 10));
  return <ModulePage>{header}<CollectionsBoardView board={board} canCollect={canCollect} /></ModulePage>;
}
