/** Public marketing routes only. Safe to import from server or client code. */
export const PUBLIC_SITE_ORIGIN = "https://www.felexia.pro";

export const PUBLIC_SITE_PATHS = [
  "/",
  "/essentiel",
  "/pro",
  "/pricing",
  "/logiciel-facturation-maroc",
  "/facturation-electronique-maroc",
  "/declaration-tva-maroc",
  "/logiciel-comptabilite-maroc",
  "/logiciel-paie-maroc",
  "/logiciel-gestion-stock-maroc",
  "/logiciel-devis-facture-maroc",
  "/alternative-facture-excel-maroc",
  "/guides",
  "/verifier-ice",
  "/blog",
  "/blog/facturation-electronique-maroc-etat-des-lieux",
  "/blog/mentions-obligatoires-facture-maroc",
  "/blog/choisir-entre-essentiel-et-pro",
  "/blog/gestion-de-stock-au-maroc",
  "/blog/modele-facture-maroc-ice",
  "/blog/plf-2027-pme-maroc",
  "/blog/facture-auto-entrepreneur-maroc",
  "/blog/logiciel-gestion-pme-maroc",
  "/blog/facture-electronique-pdf-xml",
  "/blog/retenue-source-auto-entrepreneur-plf-2027",
  "/blog/ice-facture-maroc",
  "/blog/erp-maroc-pme",
  "/blog/avoir-facture-maroc",
  "/blog/numerotation-facture-maroc",
  "/blog/declaration-tva-export-simpl",
  "/blog/tva-encaissement-ou-debits-maroc",
  "/blog/deposer-declaration-tva-simpl",
  "/blog/if-ice-rc-tp-facture-maroc",
  "/blog/facture-acompte-maroc",
  "/blog/facture-proforma-vs-facture-maroc",
  "/blog/devis-bon-commande-livraison-facture-maroc",
  "/blog/facture-excel-ou-logiciel-maroc",
  "/blog/paie-cnss-amo-ir-maroc",
  "/blog/fichier-damancom-dns-bds",
  "/blog/etat-9421-traitements-salaires",
  "/blog/bulletin-paie-maroc-mentions",
  "/blog/journaux-comptables-pme-maroc",
  "/blog/export-comptable-fiduciaire-maroc",
  "/blog/modes-paiement-facture-maroc",
  "/blog/calendrier-fiscal-pme-maroc",
  "/blog/credit-tva-remboursement-maroc",
  "/blog/facture-electronique-questions-editeur-logiciel",
  "/blog/gestion-stock-excel-maroc",
  "/blog/prix-logiciel-gestion-maroc",
  "/blog/essai-gratuit-logiciel-gestion",
  "/blog/tva-maroc-pme",
  "/blog/relance-facture-impayee-maroc",
  "/blog/preparer-facture-electronique-pme",
  "/blog/delais-paiement-maroc-loi-69-21",
  "/blog/logiciel-gestion-comptable-erp-pme-maroc",
  "/blog/migrer-excel-logiciel-gestion",
  "/blog/suivi-tresorerie-pme-maroc",
  "/blog/mouvements-stock-pme",
  "/blog/nettoyer-base-clients-facture-electronique",
  "/blog/modele-devis-maroc",
  "/blog/balance-agee-creances-clients-maroc",
  "/blog/journal-de-caisse-pme-maroc",
  "/blog/rapprochement-bancaire-pme-maroc",
  "/blog/commande-fournisseur-circuit-achats-pme-maroc",
  "/blog/rupture-surstock-indicateurs-stock-pme",
  "/blog/inventaire-physique-31-decembre",
  "/blog/factures-fin-exercice-pme-maroc",
  "/blog/loi-finances-2027-apres-le-vote",
  "/blog/option-tva-mensuelle-avant-31-janvier",
  "/blog/retenue-source-tva-maroc",
  "/blog/calendrier-fiscal-2027-pme-maroc",
  "/blog/bareme-ir-2027-paie-pme-maroc",
  "/blog/acomptes-provisionnels-is-maroc",
  "/blog/avance-3-pourcent-importation-lf-2027-maroc",
  "/blog/regularisation-retenue-source-lf-2027-maroc",
  "/blog/declaration-traitements-salaires-2026-maroc",
  "/blog/declaration-remunerations-tiers-2026-maroc",
  "/blog/declaration-cnss-damancom-pme-maroc",
  "/blog/cpu-quatrieme-acompte-31-decembre-2026-maroc",
  "/blog/provisions-creances-douteuses-cloture-2026-maroc",
  "/blog/taux-is-2027-declaration-resultat-2026-maroc",
  "/blog/taxe-professionnelle-2027-pme-maroc",
  "/mentions-legales",
  "/conditions",
  "/confidentialite",
] as const;

export type PublicSitePath = (typeof PUBLIC_SITE_PATHS)[number];

/** Accept a pathname, never a full URL, query, fragment or private child route. */
export function isPublicSitePath(pathname: string): boolean {
  if (!pathname.startsWith("/") || pathname.startsWith("//") || /[\\?#]/.test(pathname)) return false;
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return PUBLIC_SITE_PATHS.some((path) => path === normalized);
}

/**
 * Visitor pages that show the floating WhatsApp button.
 * Marketing routes stay on the SEO allowlist. Auth entry pages are public too,
 * but they must not become indexable just because the button is present.
 * Locale prefixes (/ar, /en, /fr) follow the same pages when a localized URL is served.
 * The connected ERP (dashboard and modules) is intentionally absent.
 */
const WHATSAPP_AUTH_PATHS = ["/login", "/signup", "/mot-de-passe-oublie", "/reinitialiser-mot-de-passe", "/invitation", "/invitation/complete"] as const;
const PUBLIC_LOCALE_PREFIX = /^\/(?:ar|en|fr)(?=\/|$)/;

function normalizePathname(pathname: string): string | null {
  if (!pathname.startsWith("/") || pathname.startsWith("//") || /[\\?#]/.test(pathname)) return null;
  return pathname.replace(/\/+$/, "") || "/";
}

function isWhatsAppPath(pathname: string): boolean {
  return isPublicSitePath(pathname) || WHATSAPP_AUTH_PATHS.some((path) => path === pathname);
}

export function showsPublicWhatsApp(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  if (!normalized) return false;
  if (isWhatsAppPath(normalized)) return true;
  const withoutLocale = normalized.replace(PUBLIC_LOCALE_PREFIX, "") || "/";
  return withoutLocale !== normalized && isWhatsAppPath(withoutLocale);
}
