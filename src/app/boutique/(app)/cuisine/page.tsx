import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export default async function Page() {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_kitchen_orders").select("id, destination, status, lines, created_at").eq("organization_id", workspace.organization.id).eq("status", "queued").order("created_at");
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
        {(data ?? []).map((order) => (
          <li key={order.id} className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
            <p className="font-semibold">{order.destination === "bar" ? "Bar" : "Cuisine"}</p>
            <p className="text-sm">{Array.isArray(order.lines) ? order.lines.map((line) => (line && typeof line === "object" && "note" in line ? String(line.note) : "")).filter(Boolean).join(" · ") : ""}</p>
            <form action={done}><input type="hidden" name="id" value={order.id} /><button className="min-h-12 rounded bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" type="submit">Servi</button></form>
          </li>
        ))}
      </ul>
    </div>
  );
}
