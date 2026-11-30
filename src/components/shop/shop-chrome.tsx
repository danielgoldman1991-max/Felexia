"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { isRtl, isShopOwnerRole, t, type ShopLocale } from "@shop/core";

const ShopLocaleContext = createContext<ShopLocale>("fr");

export function useShopLocale(): ShopLocale {
  return useContext(ShopLocaleContext);
}

const LINKS = [
  { href: "/boutique", key: "nav.caisse" },
  { href: "/boutique/tickets", key: "nav.tickets" },
  { href: "/boutique/devis", key: "nav.quotes" },
  { href: "/boutique/produits", key: "nav.products" },
  { href: "/boutique/stock", key: "nav.stock", owner: true },
  { href: "/boutique/clients", key: "nav.customers" },
  { href: "/boutique/rapports", key: "nav.reports" },
  { href: "/boutique/cloture", key: "nav.close" },
  { href: "/boutique/parametres", key: "nav.settings", owner: true },
] as const;

export function ShopChrome({
  children,
  organization,
  role,
  initialLocale = "fr",
  preview = false,
}: {
  children: ReactNode;
  organization: string;
  role: string | null;
  initialLocale?: ShopLocale;
  preview?: boolean;
}) {
  const [locale, setLocale] = useState<ShopLocale>(initialLocale);
  const owner = isShopOwnerRole(role);

  useEffect(() => {
    window.localStorage.setItem("felexia-shop-locale", locale);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = "/boutique/manifest.webmanifest";
    document.head.appendChild(link);
    return () => link.remove();
  }, [locale]);

  return (
    <ShopLocaleContext.Provider value={locale}>
      <div dir={isRtl(locale) ? "rtl" : "ltr"} lang={locale === "ar" ? "ar" : "fr"} className="shop-root space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--primary)]">{t(locale, "app.name")}</p>
            <h1 className="text-2xl font-semibold text-[var(--foreground)]">{organization}</h1>
            <p className="text-sm text-[var(--muted)]">{t(locale, "app.tagline")}</p>
          </div>
          <div className="flex gap-2">
            {(["fr", "ar"] as const).map((value) => (
              <button key={value} type="button" onClick={() => setLocale(value)} className={`h-11 rounded-[var(--radius-md)] px-4 text-sm font-semibold ${locale === value ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "border border-[var(--border)] bg-[var(--card)]"}`} aria-pressed={locale === value}>
                {t(locale, value === "fr" ? "lang.fr" : "lang.ar")}
              </button>
            ))}
          </div>
        </header>
        {preview ? <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--muted)]">{t(locale, "common.preview")}</p> : null}
        <nav className="flex gap-2 overflow-x-auto pb-1" aria-label={t(locale, "app.name")}>
          {LINKS.filter((link) => owner || !("owner" in link)).map((link) => (
            preview ? <span key={link.href} className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm">{t(locale, link.key)}</span>
              : <Link key={link.href} href={link.href} className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm font-medium text-[var(--foreground)]">{t(locale, link.key)}</Link>
          ))}
        </nav>
        {children}
      </div>
    </ShopLocaleContext.Provider>
  );
}
