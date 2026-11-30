import { FloorBoard } from "@/components/shop/floor-board";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { isShopOwnerRole } from "@shop/core";

export default async function Page() {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const [{ data: tables, error }, { data: tabs }] = await Promise.all([
    supabase.from("shop_tables").select("id, zone, name, status, server_name").eq("organization_id", workspace.organization.id).order("zone").order("name"),
    supabase.from("shop_tabs").select("table_id, lines").eq("organization_id", workspace.organization.id).eq("status", "open"),
  ]);
  if (error) return <p className="text-sm">Les tables seront disponibles après la migration 161.</p>;
  const role = (workspace.role ?? "").toLowerCase();
  const canManage = isShopOwnerRole(workspace.role) || ["manager", "responsable", "gerant", "gérant"].includes(role);
  const linesOf = new Map((tabs ?? []).map((tab) => [tab.table_id, Array.isArray(tab.lines) ? tab.lines.flatMap((line) => {
    if (!line || typeof line !== "object" || !("description" in line)) return [];
    const row = line as { description?: string; quantityMilli?: number };
    return row.description ? [{ description: row.description, quantityMilli: Number(row.quantityMilli) || 1000 }] : [];
  }) : []]));
  return <FloorBoard canManage={canManage} tables={(tables ?? []).map((table) => ({ id: table.id, zone: table.zone, name: table.name, status: table.status, serverName: table.server_name, lines: linesOf.get(table.id) ?? [] }))} />;
}
