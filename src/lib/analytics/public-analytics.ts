import { PUBLIC_SITE_ORIGIN, isPublicSitePath, type PublicSitePath } from "@/lib/public-site";

export const ANALYTICS_CHOICE_KEY = "felexia:analytics-consent:v1";
export const ANALYTICS_SETTINGS_EVENT = "felexia:analytics-settings";
export const GOOGLE_TAGS_READY_EVENT = "felexia:google-tags-ready";
export const ANALYTICS_CHOICE_DAYS = 180;
const CHOICE_LIFETIME = ANALYTICS_CHOICE_DAYS * 24 * 60 * 60 * 1_000;
const COOKIE_LIFETIME = CHOICE_LIFETIME / 1_000;
const TITLES: Record<PublicSitePath, string> = {
  "/": "Felexia — Gestion d’entreprise au Maroc",
  "/pricing": "Tarifs ESSENTIEL et PRO — Felexia",
  "/essentiel": "Gestion ESSENTIEL — Felexia",
  "/pro": "ERP PRO sur devis — Felexia",
  "/mentions-legales": "Mentions légales — Felexia",
  "/confidentialite": "Confidentialité — Felexia",
  "/conditions": "Conditions générales — Felexia",
  "/logiciel-facturation-maroc": "Logiciel de facturation au Maroc — Felexia",
  "/facturation-electronique-maroc": "Facture électronique au Maroc — Felexia",
  "/declaration-tva-maroc": "Déclaration TVA et export SIMPL — Felexia",
  "/logiciel-comptabilite-maroc": "Logiciel de comptabilité au Maroc — Felexia",
  "/logiciel-paie-maroc": "Logiciel de paie CNSS au Maroc — Felexia",
  "/logiciel-gestion-stock-maroc": "Logiciel de gestion de stock — Felexia",
  "/logiciel-devis-facture-maroc": "Devis et factures au Maroc — Felexia",
  "/alternative-facture-excel-maroc": "Alternative à Excel pour facturer — Felexia",
  "/guides": "Guides et ressources — Felexia",
  "/verifier-ice": "Vérifier un ICE — Felexia",
  "/blog": "Guides gestion PME — Felexia",
  "/blog/facturation-electronique-maroc-etat-des-lieux": "Facture électronique au Maroc — Felexia",
  "/blog/mentions-obligatoires-facture-maroc": "Mentions obligatoires facture Maroc — Felexia",
  "/blog/choisir-entre-essentiel-et-pro": "ESSENTIEL ou PRO — Felexia",
  "/blog/gestion-de-stock-au-maroc": "Gestion de stock au Maroc — Felexia",
  "/blog/modele-facture-maroc-ice": "Modèle de facture Maroc ICE — Felexia",
  "/blog/plf-2027-pme-maroc": "PLF 2027 : projet d’octobre, loi publiée — Felexia",
  "/blog/facture-auto-entrepreneur-maroc": "Facture auto-entrepreneur Maroc — Felexia",
  "/blog/logiciel-gestion-pme-maroc": "Logiciel de gestion PME Maroc — Felexia",
  "/blog/facture-electronique-pdf-xml": "PDF, XML et facture électronique — Felexia",
  "/blog/retenue-source-auto-entrepreneur-plf-2027": "Retenue auto-entrepreneur 2027 — Felexia",
  "/blog/ice-facture-maroc": "ICE facture Maroc — Felexia",
  "/blog/erp-maroc-pme": "ERP Maroc pour une PME — Felexia",
  "/blog/avoir-facture-maroc": "Avoir facture Maroc — Felexia",
  "/blog/numerotation-facture-maroc": "Numérotation facture Maroc — Felexia",
  "/blog/declaration-tva-export-simpl": "Déclaration TVA et export SIMPL — Felexia",
  "/blog/tva-maroc-pme": "TVA au Maroc pour une PME — Felexia",
  "/blog/relance-facture-impayee-maroc": "Relancer une facture impayée — Felexia",
  "/blog/tva-encaissement-ou-debits-maroc": "TVA encaissement ou débits — Felexia",
  "/blog/deposer-declaration-tva-simpl": "Déposer le relevé sur SIMPL — Felexia",
  "/blog/if-ice-rc-tp-facture-maroc": "IF, ICE, RC et TP — Felexia",
  "/blog/facture-acompte-maroc": "Facture d’acompte — Felexia",
  "/blog/facture-proforma-vs-facture-maroc": "Pro forma ou facture — Felexia",
  "/blog/devis-bon-commande-livraison-facture-maroc": "Devis, commande, facture — Felexia",
  "/blog/facture-excel-ou-logiciel-maroc": "Excel ou logiciel de facturation — Felexia",
  "/blog/paie-cnss-amo-ir-maroc": "Paie CNSS, AMO et IR — Felexia",
  "/blog/fichier-damancom-dns-bds": "Damancom, DNS et BDS — Felexia",
  "/blog/etat-9421-traitements-salaires": "État 9421 préparatoire — Felexia",
  "/blog/bulletin-paie-maroc-mentions": "Bulletin de paie — Felexia",
  "/blog/journaux-comptables-pme-maroc": "Journaux comptables PME — Felexia",
  "/blog/export-comptable-fiduciaire-maroc": "Export pour la fiduciaire — Felexia",
  "/blog/modes-paiement-facture-maroc": "Modes de paiement SIMPL — Felexia",
  "/blog/calendrier-fiscal-pme-maroc": "Calendrier fiscal PME — Felexia",
  "/blog/credit-tva-remboursement-maroc": "Crédit de TVA — Felexia",
  "/blog/facture-electronique-questions-editeur-logiciel": "5 questions à l’éditeur — Felexia",
  "/blog/gestion-stock-excel-maroc": "Gestion de stock Excel — Felexia",
  "/blog/prix-logiciel-gestion-maroc": "Prix logiciel de gestion — Felexia",
  "/blog/essai-gratuit-logiciel-gestion": "Essai gratuit logiciel de gestion — Felexia",
  "/blog/preparer-facture-electronique-pme": "Préparer la facture électronique — Felexia",
  "/blog/delais-paiement-maroc-loi-69-21": "Délais de paiement, loi 69-21 — Felexia",
  "/blog/logiciel-gestion-comptable-erp-pme-maroc": "Logiciel de gestion comptable et ERP — Felexia",
  "/blog/migrer-excel-logiciel-gestion": "Passer d’Excel à un logiciel de gestion — Felexia",
  "/blog/suivi-tresorerie-pme-maroc": "Suivi de trésorerie d’une PME au Maroc — Felexia",
  "/blog/mouvements-stock-pme": "Mouvements de stock d’une PME — Felexia",
  "/blog/nettoyer-base-clients-facture-electronique": "Nettoyer sa base clients avant la facture électronique — Felexia",
  "/blog/modele-devis-maroc": "Modèle de devis au Maroc — Felexia",
  "/blog/balance-agee-creances-clients-maroc": "Balance âgée et créances clients — Felexia",
  "/blog/journal-de-caisse-pme-maroc": "Journal de caisse d’une petite entreprise — Felexia",
  "/blog/rapprochement-bancaire-pme-maroc": "Rapprochement bancaire d’une PME — Felexia",
  "/blog/commande-fournisseur-circuit-achats-pme-maroc": "Commande fournisseur et circuit d’achat — Felexia",
  "/blog/rupture-surstock-indicateurs-stock-pme": "Rupture et surstock, indicateurs de stock — Felexia",
  "/blog/inventaire-physique-31-decembre": "Inventaire au 31 décembre — Felexia",
  "/blog/factures-fin-exercice-pme-maroc": "Factures de fin d’exercice — Felexia",
  "/blog/loi-finances-2027-apres-le-vote": "Loi de finances 2027 publiée — Felexia",
  "/blog/option-tva-mensuelle-avant-31-janvier": "Option TVA mensuelle avant le 31 janvier — Felexia",
  "/blog/retenue-source-tva-maroc": "Retenue à la source de la TVA — Felexia",
  "/blog/calendrier-fiscal-2027-pme-maroc": "Calendrier fiscal 2027 au Maroc — Felexia",
  "/blog/bareme-ir-2027-paie-pme-maroc": "Barème IR 2027 et paie PME — Felexia",
  "/blog/acomptes-provisionnels-is-maroc": "Acomptes provisionnels d'IS au Maroc — Felexia",
  "/blog/avance-3-pourcent-importation-lf-2027-maroc": "Avance de 3 % à l’importation — Felexia",
  "/blog/regularisation-retenue-source-lf-2027-maroc": "Régularisation de la retenue à la source — Felexia",
  "/blog/declaration-traitements-salaires-2026-maroc": "Déclaration des traitements et salaires 2026 — Felexia",
  "/blog/declaration-remunerations-tiers-2026-maroc": "Déclaration des honoraires versés à des tiers — Felexia",
  "/blog/declaration-cnss-damancom-pme-maroc": "Déclaration CNSS mensuelle sur Damancom — Felexia",
  "/blog/cpu-quatrieme-acompte-31-decembre-2026-maroc": "CPU : 4e acompte avant le 31 décembre — Felexia",
  "/blog/provisions-creances-douteuses-cloture-2026-maroc": "Créances douteuses à la clôture 2026 — Felexia",
  "/blog/taux-is-2027-declaration-resultat-2026-maroc": "IS 2027 : taux et résultat fiscal 2026 — Felexia",
  "/blog/taxe-professionnelle-2027-pme-maroc": "Taxe professionnelle 2027 : guide PME — Felexia",
};
const PRODUCTION_ORIGINS = [PUBLIC_SITE_ORIGIN, "https://felexia.pro"];
const SEARCH_REFERRERS = new Set([
  "https://www.google.com", "https://www.google.co.ma", "https://www.google.fr",
  "https://www.bing.com", "https://bing.com", "https://duckduckgo.com",
]);
/** Literal campaign taxonomy shared with the paused Google Ads import pack. */
export const PUBLIC_AD_CAMPAIGNS: Record<string, readonly string[]> = {
  felexia_brand_maroc: ["brand_a", "brand_b"],
  felexia_essentiel_maroc: ["essentiel_a", "essentiel_b"],
  felexia_pro_maroc: ["pro_a", "pro_b"],
};
export type PublicCampaignParameters = {
  campaign_source: "google";
  campaign_medium: "cpc";
  campaign_name: string;
  campaign_content: string;
};

export type AnalyticsChoice = "accepted" | "refused" | null;
export type AnalyticsSnapshot = { available: boolean; choice: AnalyticsChoice };
export type MarketingEvent = "trial_cta_click" | "pro_quote_click" | "whatsapp_click" | "contact_click" | "newsletter_signup" | "guide_download";
export const PUBLIC_MARKETING_EVENT = "felexia:marketing-event";

export function trackPublicMarketingEvent(name: "newsletter_signup" | "guide_download" | "pro_quote_click"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PUBLIC_MARKETING_EVENT, { detail: name }));
}
type Gtag = (...args: unknown[]) => void;
type AnalyticsWindow = Window & {
  gtag?: Gtag;
  dataLayer?: unknown[];
  felexiaStartAnalytics?: (measurementId: string, parameters: Record<string, string>) => boolean;
  [key: `ga-disable-${string}`]: boolean;
};

export function validMeasurementId(value: string | undefined): string | null {
  return value && /^G-[A-Z0-9]+$/.test(value) ? value : null;
}

export function publicPath(pathname: string): PublicSitePath | null {
  if (!isPublicSitePath(pathname)) return null;
  return (pathname.replace(/\/+$/, "") || "/") as PublicSitePath;
}

export function parseAnalyticsChoice(value: string | null, now: number): AnalyticsChoice {
  if (!value) return null;
  try {
    const stored: unknown = JSON.parse(value);
    if (!stored || typeof stored !== "object") return null;
    const item = stored as Record<string, unknown>;
    if (item.version !== 1 || (item.analytics !== "accepted" && item.analytics !== "refused")) return null;
    if (typeof item.updatedAt !== "number" || !Number.isFinite(item.updatedAt) || item.updatedAt > now || now - item.updatedAt >= CHOICE_LIFETIME) return null;
    return item.analytics;
  } catch { return null; }
}

/** Only fixed public locations or known search-engine origins; no query, fragment or private path. */
export function safeInitialReferrer(value: string): string {
  try {
    const url = new URL(value);
    if (PRODUCTION_ORIGINS.includes(url.origin)) {
      const path = publicPath(url.pathname);
      return path ? PUBLIC_SITE_ORIGIN + path : "";
    }
    return SEARCH_REFERRERS.has(url.origin) ? url.origin + "/" : "";
  } catch { return ""; }
}

/**
 * Return fixed campaign labels only. No arbitrary UTM, click identifier, query,
 * fragment, search term or personal value crosses the public measurement boundary.
 * This parser does not persist or rewrite the supplied URL.
 */
export function publicCampaignForUrl(value: string): PublicCampaignParameters | null {
  try {
    const url = new URL(value);
    if (!PRODUCTION_ORIGINS.includes(url.origin) || !publicPath(url.pathname)) return null;
    const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];
    if (keys.some((key) => url.searchParams.getAll(key).length !== 1)) return null;
    if (url.searchParams.get("utm_source") !== "google" || url.searchParams.get("utm_medium") !== "cpc") return null;
    const name = url.searchParams.get("utm_campaign")!;
    const content = url.searchParams.get("utm_content")!;
    if (!Object.prototype.hasOwnProperty.call(PUBLIC_AD_CAMPAIGNS, name) || !PUBLIC_AD_CAMPAIGNS[name].includes(content)) return null;
    return { campaign_source: "google", campaign_medium: "cpc", campaign_name: name, campaign_content: content };
  } catch { return null; }
}

/** Classifies a destination locally. The destination, link text and query never become event parameters. */
export function marketingEventForHref(href: string, base: string): MarketingEvent | null {
  try {
    const url = new URL(href, base);
    if (PRODUCTION_ORIGINS.includes(url.origin) && url.pathname === "/login" && url.searchParams.get("mode") === "register") return "trial_cta_click";
    if (url.protocol === "mailto:") return url.searchParams.get("subject") === "Felexia PRO — demande de devis" ? "pro_quote_click" : "contact_click";
    if (url.origin === "https://wa.me" && url.pathname === "/212614505090") return "whatsapp_click";
    if (PRODUCTION_ORIGINS.includes(url.origin) && publicPath(url.pathname) && url.hash === "#contact") return "contact_click";
    return null;
  } catch { return null; }
}

/**
 * Inert HTTPS document: a direct GET only defines a bootstrap function. No Google
 * script, cookie or event exists before the consenting public parent invokes it.
 * All interpolated values are fixed application constants, never request input.
 */
export function analyticsRuntimeDocument(): string {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><title>Felexia — mesure publique consentie</title></head><body><script>
(function(){
  var started = false;
  var titles = ${JSON.stringify(TITLES)};
  var origins = ${JSON.stringify(PRODUCTION_ORIGINS)};
  var searchReferrers = ${JSON.stringify([...SEARCH_REFERRERS])};
  var campaigns = ${JSON.stringify(PUBLIC_AD_CAMPAIGNS)};
  var canonical = ${JSON.stringify(PUBLIC_SITE_ORIGIN)};
  function publicPath(value){
    if(typeof value !== 'string' || value.charAt(0) !== '/' || value.slice(0,2) === '//' || /[\\\\?#]/.test(value)) return null;
    var path = value.replace(/\\/+$/, '') || '/';
    return Object.prototype.hasOwnProperty.call(titles,path) ? path : null;
  }
  function safeReferrer(value){
    try {
      var url = new URL(value);
      if(origins.indexOf(url.origin) !== -1){ var path = publicPath(url.pathname); return path ? canonical + path : ''; }
      return searchReferrers.indexOf(url.origin) !== -1 ? url.origin + '/' : '';
    } catch(error){ return ''; }
  }
  function safeCampaign(parameters){
    var name = parameters.campaign_name;
    var content = parameters.campaign_content;
    if(parameters.campaign_source !== 'google' || parameters.campaign_medium !== 'cpc' || !Object.prototype.hasOwnProperty.call(campaigns,name) || campaigns[name].indexOf(content) === -1) return {};
    return {campaign_source:'google',campaign_medium:'cpc',campaign_name:name,campaign_content:content};
  }
  window.felexiaStartAnalytics = function(id,parameters){
    if(started || window.parent === window || typeof id !== 'string' || !/^G-[A-Z0-9]+$/.test(id) || !parameters) return false;
    try {
      if(origins.indexOf(window.location.origin) === -1 || window.parent.location.origin !== window.location.origin || !publicPath(window.parent.location.pathname)) return false;
      var choice = JSON.parse(window.localStorage.getItem(${JSON.stringify(ANALYTICS_CHOICE_KEY)}));
      var age = Date.now() - choice.updatedAt;
      if(choice.version !== 1 || choice.analytics !== 'accepted' || typeof choice.updatedAt !== 'number' || !Number.isFinite(age) || age < 0 || age >= ${CHOICE_LIFETIME}) return false;
      var location = new URL(parameters.page_location);
      var path = publicPath(location.pathname);
      if(location.origin !== canonical || !path || parameters.page_location !== canonical + path) return false;
      var config = {
        send_to:id,page_location:canonical+path,page_title:titles[path],page_referrer:safeReferrer(parameters.page_referrer),
        send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
        cookie_domain:'felexia.pro',cookie_path:'/',cookie_expires:${COOKIE_LIFETIME},cookie_update:false,cookie_flags:'SameSite=Lax;Secure'
      };
      Object.assign(config,safeCampaign(parameters));
      started = true;
      window['ga-disable-'+id] = false;
      window.dataLayer = [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      window.gtag('set',{allow_google_signals:false,allow_ad_personalization_signals:false,ads_data_redaction:true,url_passthrough:false});
      window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});
      window.gtag('js',new Date());
      window.gtag('config',id,config);
      var script = document.createElement('script');
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.src = 'https://www.googletagmanager.com/gtag/js?id='+id;
      document.head.appendChild(script);
      return true;
    } catch(error){ return false; }
  };
})();
</script></body></html>`;
}

/**
 * Measurement starts only after a stored opt-in on a public page. Page views use the
 * parent gtag instance (one gtag.js for Ads and GA4). Private routes send nothing and
 * never receive the raw URL, document title, auth state or organisation identifiers.
 */
export class PublicAnalyticsController {
  private readonly measurementId: string | null;
  private configured = false;
  private sentPath: string | null = null;
  private campaign: PublicCampaignParameters | null = null;
  private previousPublicLocation: string;
  private snapshot: AnalyticsSnapshot = { available: false, choice: null };

  constructor(
    private readonly browser: Window,
    private readonly doc: Document,
    measurementId: string | undefined,
    private readonly notify: (snapshot: AnalyticsSnapshot) => void,
  ) {
    this.measurementId = validMeasurementId(measurementId);
    this.previousPublicLocation = safeInitialReferrer(doc.referrer);
  }

  getSnapshot(): AnalyticsSnapshot { return this.snapshot; }

  start(): () => void {
    this.readChoice();
    this.sync();
    this.doc.addEventListener("click", this.onClick, true);
    this.browser.addEventListener("popstate", this.sync);
    this.browser.addEventListener("pageshow", this.sync);
    this.browser.addEventListener("pagehide", this.suspend);
    this.browser.addEventListener("storage", this.onStorage);
    this.browser.addEventListener(PUBLIC_MARKETING_EVENT, this.onMarketing);
    this.browser.addEventListener(GOOGLE_TAGS_READY_EVENT, this.sync);
    return () => {
      this.doc.removeEventListener("click", this.onClick, true);
      this.browser.removeEventListener("popstate", this.sync);
      this.browser.removeEventListener("pageshow", this.sync);
      this.browser.removeEventListener("pagehide", this.suspend);
      this.browser.removeEventListener("storage", this.onStorage);
      this.browser.removeEventListener(PUBLIC_MARKETING_EVENT, this.onMarketing);
      this.browser.removeEventListener(GOOGLE_TAGS_READY_EVENT, this.sync);
      this.suspend();
    };
  }

  setChoice(choice: Exclude<AnalyticsChoice, null>): void {
    if (!this.snapshot.available) return;
    if (choice === "refused") this.suspend();
    try {
      const stored = JSON.stringify({ version: 1, analytics: choice, updatedAt: Date.now() });
      this.browser.localStorage.setItem(ANALYTICS_CHOICE_KEY, stored);
      if (this.browser.localStorage.getItem(ANALYTICS_CHOICE_KEY) !== stored) throw new Error("Consent storage unavailable");
      this.updateSnapshot({ available: true, choice });
    } catch {
      this.suspend();
      this.updateSnapshot({ available: false, choice: null });
    }
    if (choice === "refused" || !this.snapshot.available) this.clearCookies();
    this.sync();
  }

  /** Called after route changes; never forwards raw queries or document.title. */
  sync = (): void => {
    this.readChoice();
    const path = this.currentPath();
    if (!path || !this.snapshot.available || this.snapshot.choice !== "accepted") {
      this.suspend();
      return;
    }
    const campaign = publicCampaignForUrl(this.browser.location.href);
    if (campaign) this.campaign = campaign;
    this.ensureConfigured();
    this.flushPageView(path);
  };

  private currentPath(): PublicSitePath | null {
    return PRODUCTION_ORIGINS.includes(this.browser.location.origin) ? publicPath(this.browser.location.pathname) : null;
  }

  private updateSnapshot(snapshot: AnalyticsSnapshot): void {
    if (this.snapshot.available === snapshot.available && this.snapshot.choice === snapshot.choice) return;
    this.snapshot = snapshot;
    this.notify(snapshot);
  }

  private readChoice(): void {
    if (!this.measurementId || !PRODUCTION_ORIGINS.includes(this.browser.location.origin)) {
      this.updateSnapshot({ available: false, choice: null });
      return;
    }
    try {
      const choice = parseAnalyticsChoice(this.browser.localStorage.getItem(ANALYTICS_CHOICE_KEY), Date.now());
      this.updateSnapshot({ available: true, choice });
      if (choice !== "accepted") this.clearCookies();
    } catch {
      this.updateSnapshot({ available: false, choice: null });
      this.clearCookies();
    }
  }

  private onStorage = (event: StorageEvent): void => {
    if (event.key !== ANALYTICS_CHOICE_KEY && event.key !== null) return;
    this.suspend();
    this.readChoice();
    this.sync();
  };

  private onMarketing = (event: Event): void => {
    const name = "detail" in event ? (event as CustomEvent<unknown>).detail : null;
    if (name === "newsletter_signup" || name === "guide_download" || name === "pro_quote_click") this.sendEvent(name);
  };

  private onClick = (event: MouseEvent): void => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link || !this.currentPath()) return;
    const eventName = marketingEventForHref(link.href, PUBLIC_SITE_ORIGIN);
    if (eventName) this.sendEvent(eventName);
    // Let the public click be delivered while Next loads the destination. The caller
    // suspends the disposable runtime in a layout effect at the private route commit.
  };

  private parameters(path: PublicSitePath): Record<string, string> {
    return {
      send_to: this.measurementId!,
      page_location: PUBLIC_SITE_ORIGIN + path,
      page_title: TITLES[path],
      page_referrer: this.previousPublicLocation,
      ...this.campaign,
    };
  }

  private parent(): AnalyticsWindow {
    return this.browser as AnalyticsWindow;
  }

  private ensureConfigured(): void {
    const gtag = this.parent().gtag;
    if (!this.measurementId || this.configured || typeof gtag !== "function") return;
    const path = this.currentPath();
    if (!path) return;
    this.parent()[`ga-disable-${this.measurementId}`] = false;
    gtag("config", this.measurementId, {
      send_to: this.measurementId,
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: "felexia.pro",
      cookie_path: "/",
      cookie_expires: COOKIE_LIFETIME,
      cookie_update: false,
      cookie_flags: "SameSite=Lax;Secure",
      ...this.parameters(path),
    });
    this.configured = true;
  }

  private flushPageView(path: PublicSitePath): void {
    const runtime = this.runtime();
    if (!runtime?.gtag || this.sentPath === path) return;
    runtime.gtag("event", "page_view", this.parameters(path));
    this.sentPath = path;
    this.previousPublicLocation = PUBLIC_SITE_ORIGIN + path;
  }

  private sendEvent(name: MarketingEvent): void {
    const path = this.currentPath();
    const runtime = this.runtime();
    if (path && runtime?.gtag) runtime.gtag("event", name, this.parameters(path));
  }

  private runtime(): AnalyticsWindow | null {
    this.readChoice();
    if (!this.snapshot.available || this.snapshot.choice !== "accepted") {
      this.suspend();
      return null;
    }
    if (!this.currentPath() || !this.configured || typeof this.parent().gtag !== "function") return null;
    return this.parent();
  }

  private suspend = (): void => {
    const runtime = this.parent();
    if (this.configured && this.measurementId) {
      runtime[`ga-disable-${this.measurementId}`] = true;
    }
    this.configured = false;
    this.sentPath = null;
    this.campaign = null;
  };

  private clearCookies(): void {
    const names = this.doc.cookie.split(";").map((cookie) => cookie.split("=", 1)[0].trim()).filter((name) => /^_ga(?:_[A-Za-z0-9]+)?$/.test(name) || name === "_gid" || /^_gat(?:_[A-Za-z0-9_-]+)?$/.test(name));
    for (const name of names) {
      for (const domain of ["", "; Domain=www.felexia.pro", "; Domain=.www.felexia.pro", "; Domain=felexia.pro", "; Domain=.felexia.pro"]) {
        this.doc.cookie = `${name}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/${domain}; SameSite=Lax; Secure`;
      }
    }
  }
}
