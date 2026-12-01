"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { BarChart3, Boxes, ChefHat, FileText, Landmark, LayoutGrid, Package, Receipt, Settings, Store, Users } from "lucide-react";
import { isRtl, isShopOwnerRole, shopShouldReloadTill, shopTillFeatures, shopVersionIsStale, t, type ShopLocale, type ShopPresetProfile, type ShopTillFeatures } from "@shop/core";
import { useShopTillCart } from "@/components/shop/shop-deployment";

const ShopLocaleContext = createContext<ShopLocale>("fr");

export function useShopLocale(): ShopLocale {
  return useContext(ShopLocaleContext);
}

function ShopDeploymentBanner({ initialId }: { initialId: string }) {
  const locale = useShopLocale();
  const till = useShopTillCart();
  const [latest, setLatest] = useState(initialId);
  const stale = shopVersionIsStale(initialId, latest);
  useEffect(() => {
    if (initialId === "local") return;
    let cancelled = false;
    const check = () => {
      void fetch("/api/version", { cache: "no-store", credentials: "omit" })
        .then((response) => (response.ok ? response.json() : null))
        .then((body: { id?: string } | null) => {
          const id = body?.id?.trim();
          if (!cancelled && id) setLatest(id);
        })
        .catch(() => undefined);
    };
    check();
    const timer = window.setInterval(check, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [initialId]);
  useEffect(() => {
    if (!shopShouldReloadTill(stale, till.onTill, till.lines)) return;
    window.location.reload();
  }, [stale, till.onTill, till.lines]);
  if (!stale) return null;
  return (
    <button type="button" className="flex min-h-11 w-full items-center justify-center rounded-[var(--radius-md)] border border-[var(--primary)] bg-[var(--card)] px-3 text-sm font-semibold text-[var(--primary)]" onClick={() => window.location.reload()}>
      {t(locale, "shop.version")}
    </button>
  );
}

const LINKS = [
  { href: "/boutique", key: "nav.caisse", icon: Store },
  { href: "/boutique/salle", key: "nav.floor", icon: LayoutGrid },
  { href: "/boutique/cuisine", key: "nav.kitchen", icon: ChefHat },
  { href: "/boutique/tickets", key: "nav.tickets", icon: Receipt },
  { href: "/boutique/devis", key: "nav.quotes", icon: FileText },
  { href: "/boutique/produits", key: "nav.products", icon: Package },
  { href: "/boutique/stock", key: "nav.stock", icon: Boxes, owner: true },
  { href: "/boutique/clients", key: "nav.customers", icon: Users },
  { href: "/boutique/rapports", key: "nav.reports", icon: BarChart3 },
  { href: "/boutique/cloture", key: "nav.close", icon: Landmark },
  { href: "/boutique/parametres", key: "nav.settings", icon: Settings, owner: true },
] as const;

export function ShopChrome({
  children,
  organization,
  role,
  initialLocale = "fr",
  preview = false,
  deploymentId = "local",
  profile = null,
}: {
  children: ReactNode;
  organization: string;
  role: string | null;
  initialLocale?: ShopLocale;
  preview?: boolean;
  deploymentId?: string;
  profile?: ShopPresetProfile | null;
}) {
  const till: ShopTillFeatures = shopTillFeatures(profile);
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
        <ShopDeploymentBanner initialId={deploymentId} />
        <nav className="flex gap-2 overflow-x-auto pb-1" aria-label={t(locale, "app.name")}>
          {LINKS.filter((link) => owner || !("owner" in link)).filter((link) => link.href !== "/boutique/salle" || till.floor).filter((link) => link.href !== "/boutique/cuisine" || till.kitchen).map((link) => {
            const Icon = link.icon;
            const className = "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 text-sm font-medium text-[var(--foreground)]";
            const body = <><Icon className="h-4 w-4" aria-hidden="true" />{t(locale, link.key)}</>;
            return preview ? <span key={link.href} className={className}>{body}</span> : <Link key={link.href} href={link.href} className={className}>{body}</Link>;
          })}
        </nav>
        {children}
      </div>
    </ShopLocaleContext.Provider>
  );
}
