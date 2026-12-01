"use client";

import { useState } from "react";
import { ChefHat, Wine } from "lucide-react";
import { formatShopDateTime, kitchenLineLabel, kitchenLineQuantity, t } from "@shop/core";
import { clearKitchenOrders, setKitchenOrderStatus } from "@/lib/shop/actions";
import { useShopLocale } from "@/components/shop/shop-chrome";

export type KitchenOrder = {
  id: string;
  destination: string;
  createdAt: string;
  tableName: string;
  lines: unknown[];
};

function Lines({ lines }: { lines: unknown[] }) {
  const labelled = lines.flatMap((line, index) => {
    const label = kitchenLineLabel(line);
    if (!label) return [];
    const quantity = kitchenLineQuantity(line);
    return [<li key={`${label}-${index}`}>{quantity ? `${quantity} × ` : ""}{label}</li>];
  });
  return <ul className="text-sm">{labelled}</ul>;
}

export function KitchenBoard({ queued, recent }: { queued: KitchenOrder[]; recent: KitchenOrder[] }) {
  const locale = useShopLocale();
  const [hidden, setHidden] = useState<string[]>([]);
  const [recalled, setRecalled] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const visible = [
    ...queued.filter((order) => !hidden.includes(order.id)),
    ...recent.filter((order) => recalled.includes(order.id) && !hidden.includes(order.id)),
  ];
  const done = recent.filter((order) => !recalled.includes(order.id));

  async function serve(id: string) {
    setHidden((current) => current.includes(id) ? current : [...current, id]);
    setRecalled((current) => current.filter((item) => item !== id));
    const result = await setKitchenOrderStatus(id, "done");
    if (!result.ok) {
      setHidden((current) => current.filter((item) => item !== id));
      setMessage(result.error ?? t(locale, "close.failed"));
    }
  }

  async function recall(id: string) {
    setRecalled((current) => current.includes(id) ? current : [...current, id]);
    setHidden((current) => current.filter((item) => item !== id));
    const result = await setKitchenOrderStatus(id, "queued");
    if (!result.ok) {
      setRecalled((current) => current.filter((item) => item !== id));
      setMessage(result.error ?? t(locale, "close.failed"));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t(locale, "kitchen.title")}</h1>
        {visible.length > 0 ? <button type="button" className="min-h-11 rounded border border-[var(--border)] px-3 text-sm font-semibold" onClick={() => {
          const ids = visible.map((order) => order.id);
          setHidden((current) => [...new Set([...current, ...ids])]);
          setRecalled([]);
          void clearKitchenOrders().then((result) => {
            if (!result.ok) setMessage(result.error ?? t(locale, "close.failed"));
          });
        }}>{t(locale, "kitchen.clear")}</button> : null}
      </div>
      {message ? <p className="text-sm text-[var(--danger)]" role="status">{message}</p> : null}
      {visible.length === 0 ? <p className="text-sm">{t(locale, "kitchen.empty")}</p> : null}
      <ul className="grid gap-2 sm:grid-cols-2">
        {visible.map((order) => (
          <li key={order.id} className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
            <p className="inline-flex items-center gap-2 font-semibold">{order.destination === "bar" ? <Wine className="h-4 w-4" aria-hidden="true" /> : <ChefHat className="h-4 w-4" aria-hidden="true" />}{order.destination === "bar" ? t(locale, "sale.bar") : t(locale, "sale.kitchen")} · {order.tableName}</p>
            <p className="text-xs text-[var(--muted)]">{formatShopDateTime(order.createdAt, locale)}</p>
            <Lines lines={order.lines} />
            <button type="button" className="min-h-12 rounded bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" onClick={() => void serve(order.id)}>{t(locale, "kitchen.served")}</button>
          </li>
        ))}
      </ul>
      {done.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-semibold">{t(locale, "kitchen.recent")}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {done.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3 text-sm">
                <span>{order.destination === "bar" ? t(locale, "sale.bar") : t(locale, "sale.kitchen")} · {order.tableName}</span>
                <button type="button" className="min-h-11 rounded border border-[var(--border)] px-3 font-semibold" onClick={() => void recall(order.id)}>{t(locale, "kitchen.recall")}</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
