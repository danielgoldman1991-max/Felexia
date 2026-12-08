"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, BarChart3, Boxes, ChefHat, FileText, Landmark, LayoutGrid, Menu, Package, Receipt, Settings, Store, Users, X } from "lucide-react";
import { isRtl, isShopOwnerRole, shopShouldReloadTill, shopTillFeatures, shopVersionIsStale, t, type ShopLocale, type ShopPresetProfile, type ShopTillFeatures } from "@shop/core";
import { useShopTillCart } from "@/components/shop/shop-deployment";
import { ShopStaffSessionProvider } from "@/components/shop/staff-session";
import { setShopLocaleAction } from "@/lib/shop/locale-action";
import { clearLegacyShopLocaleCookie, parseShopLocale, shopLocaleCookie, SHOP_LOCALE_COOKIE, SHOP_LOCALE_STORAGE } from "@/lib/shop/locale";

const ShopLocaleContext = createContext<ShopLocale>("fr");
const ShopLocaleSetterContext = createContext<((locale: ShopLocale) => void) | null>(null);
const ShopPathContext = createContext({
  produits: "/boutique/produits",
  parametres: "/boutique/parametres",
  home: "/boutique",
  print: (id: string) => `/boutique/impression/${id}/ticket`,
});

export function useShopPaths(): { produits: string; parametres: string; home: string; print: (id: string) => string } {
  return useContext(ShopPathContext);
}

export function useShopLocale(): ShopLocale {
  return useContext(ShopLocaleContext);
}

export function useSetShopLocale(): (locale: ShopLocale) => void {
  return useContext(ShopLocaleSetterContext) ?? (() => undefined);
}

export function commitShopLocale(locale: ShopLocale) {
  window.localStorage.setItem(SHOP_LOCALE_STORAGE, locale);
  document.cookie = clearLegacyShopLocaleCookie();
  document.cookie = shopLocaleCookie(locale, window.location.protocol === "https:");
  void setShopLocaleAction(locale);
}

function shopLocaleCookiePresent(): boolean {
  return document.cookie.split(";").some((part) => part.trim().startsWith(`${SHOP_LOCALE_COOKIE}=`));
}

export function ShopLocaleFrame({ initialLocale, children }: { initialLocale: ShopLocale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<ShopLocale>(initialLocale);
  const restored = useRef(false);
  const setLocale = useCallback((value: ShopLocale) => {
    setLocaleState(value);
    commitShopLocale(value);
  }, []);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (shopLocaleCookiePresent()) return;
    const stored = parseShopLocale(window.localStorage.getItem(SHOP_LOCALE_STORAGE));
    if (!stored || stored === locale) return;
    commitShopLocale(stored);
    window.location.reload();
  }, [locale]);
  return (
    <ShopLocaleContext.Provider value={locale}>
      <ShopLocaleSetterContext.Provider value={setLocale}>
        <div dir={isRtl(locale) ? "rtl" : "ltr"} lang={locale === "ar" ? "ar" : "fr"} data-shop-locale={locale} className="min-h-dvh">
          {children}
        </div>
      </ShopLocaleSetterContext.Provider>
    </ShopLocaleContext.Provider>
  );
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

const HOSPITALITY = new Set(["cafe", "restaurant", "bar", "hotel"]);

const STANDALONE_LINKS = [
  { href: "/shop/app", key: "nav.caisse", icon: Store },
  { href: "/shop/app/salle", key: "nav.floor", icon: LayoutGrid, when: "floor" },
  { href: "/shop/app/cuisine", key: "nav.kitchen", icon: ChefHat, when: "kitchen" },
  { href: "/shop/app/tickets", key: "nav.tickets", icon: Receipt },
  { href: "/shop/app/devis", key: "nav.quotes", icon: FileText, when: "service" },
  { href: "/shop/app/produits", key: "nav.products", icon: Package },
  { href: "/shop/app/produits", key: "nav.categories", icon: LayoutGrid },
  { href: "/shop/app/stock", key: "nav.stock", icon: Boxes },
  { href: "/shop/app/clients", key: "nav.customers", icon: Users },
  { href: "/shop/app/rapports", key: "nav.reports", icon: BarChart3 },
  { href: "/shop/app/cloture", key: "nav.close", icon: Landmark, when: "service" },
  { href: "/shop/app/parametres", key: "nav.staff", icon: Users },
  { href: "/shop/app/parametres", key: "nav.shopSettings", icon: Settings },
  { href: "/shop/app/abonnement", key: "nav.subscription", icon: Landmark },
] as const;

export function ShopChrome({
  children,
  organization,
  role,
  initialLocale = "fr",
  preview = false,
  deploymentId = "local",
  profile = null,
  standalone = false,
}: {
  children: ReactNode;
  organization: string;
  role: string | null;
  initialLocale?: ShopLocale;
  preview?: boolean;
  deploymentId?: string;
  profile?: ShopPresetProfile | null;
  standalone?: boolean;
}) {
  const till: ShopTillFeatures = shopTillFeatures(profile);
  const sharedSet = useContext(ShopLocaleSetterContext);
  const sharedLocale = useContext(ShopLocaleContext);
  const [ownLocale, setOwnLocale] = useState<ShopLocale>(initialLocale);
  const locale = sharedSet ? sharedLocale : ownLocale;
  const setLocale = (value: ShopLocale) => {
    if (sharedSet) sharedSet(value);
    else setOwnLocale(value);
    if (standalone) commitShopLocale(value);
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const owner = isShopOwnerRole(role);
  const service = profile != null && HOSPITALITY.has(profile.id);
  const links = standalone
    ? STANDALONE_LINKS.filter((link) => !("when" in link) || (link.when === "floor" ? profile != null && till.floor : link.when === "kitchen" ? profile != null && till.kitchen : service))
    : LINKS.filter((link) => owner || !("owner" in link)).filter((link) => link.href !== "/boutique/salle" || till.floor).filter((link) => link.href !== "/boutique/cuisine" || till.kitchen);

  useEffect(() => {
    if (standalone || sharedSet) return;
    window.localStorage.setItem(SHOP_LOCALE_STORAGE, locale);
  }, [locale, sharedSet, standalone]);
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const worker = standalone ? "/shop/sw.js" : "/boutique/sw.js";
      const scope = standalone ? "/shop/" : "/boutique/";
      navigator.serviceWorker.register(worker, { scope }).catch(() => undefined);
    }
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = standalone ? "/shop/manifest.webmanifest" : "/boutique/manifest.webmanifest";
    document.head.appendChild(link);
    return () => link.remove();
  }, [standalone]);

  return (
    <ShopLocaleContext.Provider value={locale}>
    <ShopPathContext.Provider value={standalone ? { produits: "/shop/app/produits", parametres: "/shop/app/parametres", home: "/shop/app", print: (id: string) => `/shop/app/impression/${id}/ticket` } : { produits: "/boutique/produits", parametres: "/boutique/parametres", home: "/boutique", print: (id: string) => `/boutique/impression/${id}/ticket` }}>
      <div dir={isRtl(locale) ? "rtl" : "ltr"} lang={locale === "ar" ? "ar" : "fr"} className="shop-root shop-loyverse">
        <header className="flex items-center gap-3">
          <button type="button" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)]" aria-label={t(locale, "app.name")} aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu className="h-6 w-6" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-semibold text-[var(--foreground)]">{organization}</p>
            <p className="truncate text-xs text-[var(--muted)]">{t(locale, "app.name")}</p>
          </div>
          <div className="flex gap-2">
            {(["fr", "ar"] as const).map((value) => (
              <button key={value} type="button" onClick={() => setLocale(value)} className={`h-12 rounded-[var(--radius-md)] px-4 text-sm font-semibold ${locale === value ? "bg-[#2454d8] text-white" : "border border-[var(--border)] bg-[var(--card)]"}`} aria-pressed={locale === value}>
                {t(locale, value === "fr" ? "lang.fr" : "lang.ar")}
              </button>
            ))}
          </div>
        </header>
        {preview ? <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--muted)]">{t(locale, "common.preview")}</p> : null}
        <ShopDeploymentBanner initialId={deploymentId} />
        {menuOpen ? (
          <div className="fixed inset-0 z-[70] flex">
            <nav className="flex h-full w-[min(100%,320px)] flex-col gap-1 overflow-y-auto bg-[var(--card)] p-4 shadow-xl" aria-label={t(locale, "app.name")}>
              <div className="mb-3 flex items-center justify-between">
                <p className="text-lg font-semibold">{t(locale, "app.name")}</p>
                <button type="button" className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border)]" aria-label={t(locale, "common.back")} onClick={() => setMenuOpen(false)}><X className="h-5 w-5" aria-hidden="true" /></button>
              </div>
              {links.map((link) => {
                const Icon = link.icon;
                const label = standalone ? t(locale, link.key) : link.href === "/boutique" ? t(locale, "nav.sales") : link.href === "/boutique/tickets" ? t(locale, "nav.receipts") : link.href === "/boutique/cloture" ? t(locale, "nav.shift") : link.href === "/boutique/produits" ? t(locale, "nav.items") : t(locale, link.key);
                const className = "inline-flex min-h-12 items-center gap-3 rounded-2xl px-3 text-base font-semibold text-[var(--foreground)]";
                const body = <><Icon className="h-5 w-5 text-[#2454d8]" aria-hidden="true" />{label}</>;
                return preview && !standalone ? <span key={link.key} className={className}>{body}</span> : <Link key={link.key} href={link.href} className={className} onClick={() => setMenuOpen(false)}>{body}</Link>;
              })}
              {standalone ? null : preview ? <span className="mt-auto inline-flex min-h-12 items-center gap-3 px-3 text-base font-semibold"><ArrowLeft className="shop-mirror h-5 w-5" aria-hidden="true" />{t(locale, "nav.backPro")}</span> : <Link href="/dashboard" className="mt-auto inline-flex min-h-12 items-center gap-3 px-3 text-base font-semibold" onClick={() => setMenuOpen(false)}><ArrowLeft className="shop-mirror h-5 w-5" aria-hidden="true" />{t(locale, "nav.backPro")}</Link>}
            </nav>
            <button type="button" className="h-full flex-1 bg-black/40" aria-label={t(locale, "common.back")} onClick={() => setMenuOpen(false)} />
          </div>
        ) : null}
        <ShopStaffSessionProvider>{children}</ShopStaffSessionProvider>
      </div>
    </ShopPathContext.Provider>
    </ShopLocaleContext.Provider>
  );
}
