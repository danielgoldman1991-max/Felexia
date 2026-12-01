"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { SHOP_PRESETS, presetWidthOverride, shopPresetIdOf, shopPresetLabel, shopVatRate, t, type ShopPresetFields, type ShopPresetId } from "@shop/core";
import { applyShopPreset, saveShopSettings } from "@/lib/shop/actions";
import { useShopLocale } from "@/components/shop/shop-chrome";

export function ShopPresetPicker({
  current,
  firstRun = false,
  storedWidth = null,
  pricesIncludeTax,
  rates,
}: {
  current: string | null;
  firstRun?: boolean;
  storedWidth?: 58 | 80 | null;
  pricesIncludeTax: boolean;
  rates: { name: string; rate: number }[];
}) {
  const locale = useShopLocale();
  const router = useRouter();
  const [selected, setSelected] = useState<ShopPresetId | null>(shopPresetIdOf(current));
  const replacing = !firstRun && Boolean(current);
  const [samples, setSamples] = useState(true);
  const [widthTouched, setWidthTouched] = useState(false);
  const [width, setWidth] = useState<58 | 80>(storedWidth ?? (SHOP_PRESETS.find((item) => item.id === (shopPresetIdOf(current) ?? "grocery"))?.ticketWidth ?? 80));
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const preset = SHOP_PRESETS.find((item) => item.id === selected) ?? null;
  function choose(id: ShopPresetId) {
    setSelected(id);
    if (!widthTouched && storedWidth == null) {
      const next = SHOP_PRESETS.find((item) => item.id === id);
      if (next) setWidth(next.ticketWidth);
    }
  }
  return (
    <section className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4">
      <h2 className="font-semibold">{t(locale, "setup.preset")}</h2>
      <p className="text-sm text-[var(--muted)]">{t(locale, "setup.switch")}</p>
      {message ? <p className={`text-sm font-semibold ${tone === "err" ? "text-[var(--danger)]" : "text-[var(--primary)]"}`} role="status">{message}</p> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label={t(locale, "setup.preset")}>
        {SHOP_PRESETS.map((item) => {
          const active = item.id === selected;
          return (
            <button key={item.id} type="button" role="radio" aria-checked={active} data-preset={item.id} onPointerDown={(event) => { if (event.button !== 0) return; choose(item.id); }} onClick={() => choose(item.id)} className={`relative min-h-28 overflow-hidden rounded-2xl border p-2 text-start outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2454d8] ${active ? "border-[#2454d8] bg-[#2454d8] text-white" : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)]"}`}>
              {active ? <span className="absolute end-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#2454d8]"><Check className="h-5 w-5" aria-hidden="true" /></span> : null}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={shopPresetLabel(item, locale)} className="h-16 w-full rounded-xl object-cover" />
              <span className="mt-2 block text-sm font-semibold leading-5">{shopPresetLabel(item, locale)}</span>
            </button>
          );
        })}
      </div>
      {preset ? <p className="text-sm text-[var(--muted)]">{preset.categories.map((category) => `${category.icon} ${category.name}`).join(" · ")} · {t(locale, "sale.tax")} {shopVatRate(preset.defaultVat)} %</p> : null}
      <label className="block text-sm" htmlFor="shop-preset-width">{t(locale, "settings.width")}
        <select id="shop-preset-width" name="width" autoComplete="off" className="mt-1 h-11 w-full rounded border border-[var(--border)] bg-[var(--background)] px-2" value={width} onChange={(event) => { setWidthTouched(true); setWidth(event.target.value === "58" ? 58 : 80); }}>
          <option value={80}>80 mm</option>
          <option value={58}>58 mm</option>
        </select>
      </label>
      {storedWidth != null ? <p className="text-xs leading-5 text-[var(--muted)]">{t(locale, "setup.widthHint")}</p> : null}
      <label className="flex min-h-11 items-center gap-2 text-sm" htmlFor="shop-preset-samples">
        <input id="shop-preset-samples" name="samples" type="checkbox" autoComplete="off" className="h-5 w-5" checked={samples} onChange={(event) => setSamples(event.target.checked)} />
        {t(locale, replacing ? "setup.replace" : "setup.samples")}
      </label>
      <p className="text-xs leading-5 text-[var(--muted)]">{t(locale, replacing ? "setup.replaceHint" : "setup.samplesHint")}</p>
      <button type="button" className="h-12 rounded-2xl bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-60" disabled={pending || !selected || !preset} aria-busy={pending} onClick={() => {
        if (pending || !selected || !preset) return;
        setPending(true);
        const override = presetWidthOverride(storedWidth, preset.ticketWidth, width);
        void applyShopPreset(selected, samples, replacing && samples).then(async (result) => {
          if (!result.ok) {
            setTone("err");
            setMessage(result.error ?? "");
            return;
          }
          if (override != null) {
            const saved = await saveShopSettings(override, pricesIncludeTax, rates);
            if (!saved.ok) {
              setTone("err");
              setMessage(saved.error ?? "");
              router.refresh();
              return;
            }
          }
          setTone("ok");
          setMessage(t(locale, "setup.saved"));
          router.refresh();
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
