"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SHOP_PRESETS, shopPresetIdOf, shopPresetLabel, shopVatRate, t, type ShopPresetFields } from "@shop/core";
import { applyShopPreset } from "@/lib/shop/actions";
import { useShopLocale } from "@/components/shop/shop-chrome";

export function ShopPresetPicker({ current, firstRun = false }: { current: string | null; firstRun?: boolean }) {
  const locale = useShopLocale();
  const router = useRouter();
  const [selected, setSelected] = useState(shopPresetIdOf(current) ?? "grocery");
  const [samples, setSamples] = useState(firstRun);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const preset = SHOP_PRESETS.find((item) => item.id === selected) ?? SHOP_PRESETS[0];
  return (
    <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4">
      <h2 className="font-semibold">{t(locale, "setup.preset")}</h2>
      <p className="text-sm text-[var(--muted)]">{t(locale, "setup.switch")}</p>
      {message ? <p className={`text-sm font-semibold ${tone === "err" ? "text-[var(--danger)]" : "text-[var(--primary)]"}`} role="status">{message}</p> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="listbox" aria-label={t(locale, "setup.preset")}>
        {SHOP_PRESETS.map((item) => {
          const active = item.id === selected;
          return (
            <button key={item.id} type="button" role="option" aria-selected={active} onClick={() => setSelected(item.id)} className={`min-h-28 overflow-hidden rounded-2xl border p-2 text-start ${active ? "border-[var(--primary)] ring-2 ring-[var(--primary)]" : "border-[var(--border)] bg-[var(--background)]"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt="" className="h-16 w-full rounded-xl object-cover" />
              <span className="mt-2 block text-sm font-semibold leading-5">{shopPresetLabel(item, locale)}</span>
            </button>
          );
        })}
      </div>
      {preset ? <p className="text-sm text-[var(--muted)]">{preset.categories.map((category) => `${category.icon} ${category.name}`).join(" · ")} · {preset.ticketWidth} mm · TVA {shopVatRate(preset.defaultVat)} %</p> : null}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5" checked={samples} onChange={(event) => setSamples(event.target.checked)} />
        {t(locale, "setup.samples")}
      </label>
      <p className="text-xs leading-5 text-[var(--muted)]">{t(locale, "setup.samplesHint")}</p>
      <button type="button" className="h-12 rounded-2xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-60" disabled={pending} aria-busy={pending} onClick={() => {
        if (pending) return;
        setPending(true);
        void applyShopPreset(selected, samples).then((result) => {
          setTone(result.ok ? "ok" : "err");
          setMessage(result.ok ? t(locale, "setup.saved") : (result.error ?? ""));
          if (result.ok) router.refresh();
        }).finally(() => setPending(false));
      }}>{pending ? t(locale, "sale.saving") : t(locale, "setup.apply")}</button>
    </section>
  );
}

/** No saved profile keeps the current form. A profile shows only its own extra fields. */
export function showPresetField(fields: ShopPresetFields | null, key: keyof ShopPresetFields): boolean {
  if (!fields) return key === "barcode" || key === "weight" || key === "pack" || key === "wholesale";
  return fields[key];
}
