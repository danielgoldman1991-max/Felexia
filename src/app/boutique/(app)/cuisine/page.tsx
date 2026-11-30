import { ChefHat, Wine } from "lucide-react";
import { formatShopDateTime } from "@shop/core";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export default async function Page() {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const [{ data, error }, { data: tables }] = await Promise.all([
    supabase.from("shop_kitchen_orders").select("id, table_id, destination, status, lines, created_at").eq("organization_id", workspace.organization.id).eq("status", "queued").order("created_at"),
    supabase.from("shop_tables").select("id, name").eq("organization_id", workspace.organization.id),
  ]);
  const names = new Map((tables ?? []).map((table) => [table.id, table.name]));
  async function done(formData: FormData) {
    "use server";
    const current = await requireActiveWorkspace();
    const client = await createClient();
    await client.from("shop_kitchen_orders").update({ status: "done" }).eq("id", String(formData.get("id") ?? "")).eq("organization_id", current.organization.id);
    revalidatePath("/boutique/cuisine");
  }
  if (error) return <p className="text-sm">L’écran cuisine sera disponible après la migration 162.</p>;
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Cuisine et bar</h1>
      {(data ?? []).length === 0 ? <p className="text-sm">Aucun envoi en attente.</p> : null}
      <ul className="grid gap-2 sm:grid-cols-2">
        {(data ?? []).map((order) => {
          const lines = Array.isArray(order.lines) ? order.lines : [];
          const tableName = (order.table_id && names.get(order.table_id)) || lines.find((line) => line && typeof line === "object" && "table" in line && typeof line.table === "string")?.table || "Table";
          return (
            <li key={order.id} className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
              <p className="inline-flex items-center gap-2 font-semibold">{order.destination === "bar" ? <Wine className="h-4 w-4" aria-hidden="true" /> : <ChefHat className="h-4 w-4" aria-hidden="true" />}{order.destination === "bar" ? "Bar" : "Cuisine"} · {String(tableName)}</p>
              <p className="text-xs text-[var(--muted)]">{formatShopDateTime(order.created_at, "fr")}</p>
              <ul className="text-sm">{lines.map((line, index) => {
                const row = line && typeof line === "object" ? line as { description?: string; quantityMilli?: number } : {};
                return <li key={index}>{row.quantityMilli ? `${row.quantityMilli / 1000} × ` : ""}{row.description || "Article"}</li>;
              })}</ul>
              <form action={done}><input type="hidden" name="id" value={order.id} /><button className="min-h-12 rounded bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" type="submit">Servi</button></form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
