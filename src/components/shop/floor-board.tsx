"use client";

import { ChefHat, Plus, Receipt, Trash2, Wine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { t } from "@shop/core";
import { useShopLocale, useShopPaths } from "@/components/shop/shop-chrome";
import { ShopToast } from "@/components/shop/shop-screens";
import { createShopTable, deleteShopTable, renameShopTable, saveOpenTab, sendShopCourse, transferShopTable } from "@/lib/shop/actions";

export type FloorTable = { id: string; zone: string; name: string; status: string; serverName: string | null; lines: { description: string; quantityMilli: number }[] };

export function FloorBoard({ tables, canManage }: { tables: FloorTable[]; canManage: boolean }) {
  const locale = useShopLocale();
  const paths = useShopPaths();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const [sending, setSending] = useState<string | null>(null);
  const sendingRef = useRef(false);
  async function course(table: FloorTable, destination: "kitchen" | "bar") {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(`${table.id}:${destination}`);
    setTone("ok");
    setMessage(t(locale, "floor.sending"));
    try {
      const result = await sendShopCourse(table.id, destination, "", table.lines);
      show(result, "floor.sent");
    } finally {
      sendingRef.current = false;
      setSending(null);
    }
  }
  function show(result: { ok: boolean; error?: string }, success: "floor.created" | "floor.renamed" | "floor.deleted" | "floor.sent" | "floor.moved") {
    setTone(result.ok ? "ok" : "err");
    setMessage(result.ok ? t(locale, success) : result.error === "floor.empty" ? t(locale, "floor.empty") : (result.error || t(locale, "close.failed")));
  }
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{t(locale, "floor.link")}</h1>
      {message ? <p className={`rounded border px-3 py-2 text-sm font-semibold ${tone === "err" ? "border-[var(--danger)] text-[var(--danger)]" : "border-[var(--primary)] text-[var(--primary)]"}`} role="status">{message}</p> : null}
      {canManage ? <form className="flex flex-wrap items-end gap-2" onSubmit={async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); const result = await createShopTable(String(form.get("zone") ?? "salle"), String(form.get("name") ?? "")); show(result, "floor.created"); if (result.ok) event.currentTarget.reset(); }}>
        <label className="text-sm" htmlFor="shop-floor-zone">{t(locale, "floor.zone")}<select id="shop-floor-zone" name="zone" autoComplete="off" className="mt-1 block h-12 rounded border border-[var(--border)] px-2"><option value="salle">{t(locale, "floor.hall")}</option><option value="terrasse">{t(locale, "floor.terrace")}</option><option value="lounge">{t(locale, "floor.lounge")}</option></select></label>
        <label className="text-sm" htmlFor="shop-floor-name">{t(locale, "floor.tableName")}<input id="shop-floor-name" name="name" autoComplete="off" required className="mt-1 block h-12 rounded border border-[var(--border)] px-2" /></label>
        <button className="inline-flex h-12 items-center gap-2 rounded bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" type="submit"><Plus className="h-4 w-4" aria-hidden="true" />{t(locale, "floor.create")}</button>
      </form> : null}
      {(["salle", "terrasse", "lounge"] as const).map((zone) => (
        <section key={zone} className="space-y-2">
          <h2 className="font-semibold">{t(locale, zone === "salle" ? "floor.hall" : zone === "terrasse" ? "floor.terrace" : "floor.lounge")}</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {tables.filter((table) => table.zone === zone).map((table) => (
              <article key={table.id} className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">{table.name}</p>
                  <span className="text-xs">{table.status === "free" ? t(locale, "floor.free") : table.status === "occupied" ? t(locale, "floor.occupied") : t(locale, "floor.due")}</span>
                </div>
                <p className="text-xs text-[var(--muted)]">{table.lines.length} {t(locale, table.lines.length > 1 ? "floor.items" : "floor.item")}{table.serverName ? ` · ${table.serverName}` : ""}</p>
                <button type="button" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded bg-emerald-600 text-sm font-semibold text-white" onClick={() => { void saveOpenTab(table.id, "").then((result) => { if (!result.ok) show(result, "floor.open" as "floor.created"); }); router.push(`${paths.home}?table=${table.id}`); }}><Receipt className="h-4 w-4" aria-hidden="true" />{t(locale, "floor.addition")}</button>
                <button type="button" className="inline-flex min-h-12 w-full items-center justify-center rounded bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)]" onClick={() => { void saveOpenTab(table.id, "").then((result) => { if (!result.ok) show(result, "floor.open" as "floor.created"); }); router.push(`${paths.home}?table=${table.id}`); }}>{t(locale, "floor.open")}</button>
                {canManage ? <form className="flex gap-2" onSubmit={async (event) => { event.preventDefault(); const result = await renameShopTable(table.id, String(new FormData(event.currentTarget).get("name") ?? "")); show(result, "floor.renamed"); }}>
                  <input id={`shop-table-name-${table.id}`} name="name" autoComplete="off" defaultValue={table.name} aria-label={table.name} className="h-12 min-w-0 flex-1 rounded border border-[var(--border)] px-2 text-sm" />
                  <button className="h-12 rounded border border-[var(--border)] px-3 text-sm" type="submit">OK</button>
                </form> : null}
                <form className="flex gap-2" onSubmit={async (event) => { event.preventDefault(); const target = String(new FormData(event.currentTarget).get("target") ?? ""); const result = await transferShopTable(table.id, target); show(result, "floor.moved"); }}>
                  <select id={`shop-table-target-${table.id}`} name="target" autoComplete="off" aria-label={table.name} className="h-12 min-w-0 flex-1 rounded border border-[var(--border)] px-2 text-sm">{tables.filter((item) => item.id !== table.id).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                  <button className="h-12 rounded border border-[var(--border)] px-3 text-sm" type="submit">{t(locale, "floor.merge")}</button>
                </form>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="inline-flex min-h-12 items-center justify-center gap-1 rounded border border-[var(--border)] text-sm font-semibold disabled:opacity-60" disabled={sending !== null} aria-busy={sending === `${table.id}:kitchen`} onClick={() => void course(table, "kitchen")}><ChefHat className="h-4 w-4" aria-hidden="true" />{sending === `${table.id}:kitchen` ? t(locale, "floor.sending") : t(locale, "sale.kitchen")}</button>
                  <button type="button" className="inline-flex min-h-12 items-center justify-center gap-1 rounded border border-[var(--border)] text-sm font-semibold disabled:opacity-60" disabled={sending !== null} aria-busy={sending === `${table.id}:bar`} onClick={() => void course(table, "bar")}><Wine className="h-4 w-4" aria-hidden="true" />{sending === `${table.id}:bar` ? t(locale, "floor.sending") : t(locale, "sale.bar")}</button>
                </div>
                {canManage ? <button type="button" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded bg-red-600 text-sm font-semibold text-white" onClick={() => void deleteShopTable(table.id).then((result) => show(result, "floor.deleted"))}><Trash2 className="h-4 w-4" aria-hidden="true" />{t(locale, "floor.delete")}</button> : null}
              </article>
            ))}
          </div>
        </section>
      ))}
      <ShopToast text={message} />
    </div>
  );
}
