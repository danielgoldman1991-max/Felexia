"use client";

import { useState } from "react";
import { t, type ShopLocale } from "@shop/core";

export function ShopFailure({ reset }: { reset?: () => void }) {
  const [locale, setLocale] = useState<ShopLocale>("fr");
  return (
    <main dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} className="mx-auto flex min-h-[50vh] max-w-lg flex-col justify-center gap-4 px-4 py-10 text-[#14213d]">
      <h1 className="text-2xl font-semibold">{t(locale, "shop.errorTitle")}</h1>
      <p className="text-base leading-7">{t(locale, "shop.errorBody")}</p>
      <div className="flex flex-wrap gap-2">
        {reset ? <button type="button" className="inline-flex min-h-12 items-center rounded-2xl bg-[#2454d8] px-4 font-semibold text-white" onClick={reset}>{t(locale, "shop.errorRetry")}</button> : null}
        <button type="button" className="inline-flex min-h-12 items-center rounded-2xl border border-[#d6dbe8] px-4 font-semibold" onClick={() => setLocale(locale === "fr" ? "ar" : "fr")}>{locale === "fr" ? "العربية" : "Français"}</button>
      </div>
    </main>
  );
}
