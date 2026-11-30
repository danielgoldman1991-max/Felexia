import { KitchenBoard, type KitchenOrder } from "@/components/shop/kitchen-board";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";

function asOrder(row: { id: string; destination: string; created_at: string; table_id: string | null; lines: unknown }, names: Map<string, string>): KitchenOrder {
  const lines = Array.isArray(row.lines) ? row.lines : [];
  const named = lines.find((line) => line && typeof line === "object" && "table" in line && typeof (line as { table?: unknown }).table === "string") as { table?: string } | undefined;
  return {
    id: row.id,
    destination: row.destination,
    createdAt: row.created_at,
    tableName: (row.table_id && names.get(row.table_id)) || named?.table || "Table",
    lines,
  };
}

export default async function Page() {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const [{ data, error }, { data: served }, { data: tables }] = await Promise.all([
    supabase.from("shop_kitchen_orders").select("id, table_id, destination, status, lines, created_at").eq("organization_id", workspace.organization.id).eq("status", "queued").order("created_at"),
    supabase.from("shop_kitchen_orders").select("id, table_id, destination, status, lines, created_at").eq("organization_id", workspace.organization.id).eq("status", "done").gte("created_at", since.toISOString()).order("created_at", { ascending: false }).limit(12),
    supabase.from("shop_tables").select("id, name").eq("organization_id", workspace.organization.id),
  ]);
  if (error) return <p className="text-sm">L&apos;écran cuisine sera disponible après la migration 162.</p>;
  const names = new Map((tables ?? []).map((table) => [table.id, table.name]));
  return <KitchenBoard queued={(data ?? []).map((row) => asOrder(row, names))} recent={(served ?? []).map((row) => asOrder(row, names))} />;
}
