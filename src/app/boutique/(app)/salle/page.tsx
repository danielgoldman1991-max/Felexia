import { saveOpenTab, sendShopCourse, setShopTableStatus, transferShopTable } from "@/lib/shop/actions";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";

export default async function Page() {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const { data, error } = await supabase.from("shop_tables").select("id, zone, name, status, server_name").eq("organization_id", workspace.organization.id).order("zone").order("name");
  if (error) {
    return <p className="text-sm">Les tables seront disponibles après la migration 161. Rien n’est enregistré tant qu’elle n’est pas appliquée.</p>;
  }
  const tables = data ?? [];
  async function update(formData: FormData) {
    "use server";
    const status = String(formData.get("status") ?? "free");
    await setShopTableStatus(String(formData.get("id") ?? ""), status === "occupied" || status === "topay" ? status : "free", String(formData.get("server") ?? ""));
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Salle</h1>
      {(["salle", "terrasse", "lounge"] as const).map((zone) => (
        <section key={zone} className="space-y-2">
          <h2 className="font-semibold capitalize">{zone}</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {tables.filter((table) => table.zone === zone).map((table) => (
              <form key={table.id} action={update} className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
                <input type="hidden" name="id" value={table.id} />
                <p className="font-semibold">{table.name}</p>
                <p className="text-xs">{table.status === "free" ? "Libre" : table.status === "occupied" ? "Occupée" : "À encaisser"}{table.server_name ? ` · ${table.server_name}` : ""}</p>
                <input name="server" defaultValue={table.server_name ?? ""} placeholder="Serveur" className="h-12 w-full rounded border border-[var(--border)] px-2 text-sm" />
                <select name="status" defaultValue={table.status} className="h-12 w-full rounded border border-[var(--border)] px-2 text-sm">
                  <option value="free">Libre</option>
                  <option value="occupied">Occupée</option>
                  <option value="topay">À encaisser</option>
                </select>
                <button className="min-h-12 w-full rounded bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)]" type="submit">Enregistrer</button>
                <input name="note" placeholder="Note" className="h-12 w-full rounded border border-[var(--border)] px-2 text-sm" />
                <button className="min-h-12 w-full rounded border border-[var(--border)] text-sm font-semibold" formAction={async (formData) => { "use server"; await saveOpenTab(String(formData.get("id") ?? ""), String(formData.get("note") ?? "")); }}>Addition</button>
                <button className="min-h-12 w-full rounded border border-[var(--border)] text-sm font-semibold" formAction={async (formData) => { "use server"; await sendShopCourse(String(formData.get("id") ?? ""), "kitchen", String(formData.get("note") ?? "")); }}>Cuisine</button>
                <button className="min-h-12 w-full rounded border border-[var(--border)] text-sm font-semibold" formAction={async (formData) => { "use server"; await sendShopCourse(String(formData.get("id") ?? ""), "bar", String(formData.get("note") ?? "")); }}>Bar</button>
                <select name="target" className="h-12 w-full rounded border border-[var(--border)] px-2 text-sm">{tables.filter((item) => item.id !== table.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                <button className="min-h-12 w-full rounded border border-[var(--border)] text-sm font-semibold" formAction={async (formData) => { "use server"; await transferShopTable(String(formData.get("id") ?? ""), String(formData.get("target") ?? "")); }}>Transférer</button>
              </form>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
