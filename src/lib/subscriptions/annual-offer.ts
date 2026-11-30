/**
 * Offre annuelle ESSENTIEL « 2 mois offerts » (décision du propriétaire du 30/11/2026 : 990 MAD HT/an).
 *
 * Inactive tant que la variable NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER ne contient pas l'identifiant
 * d'un Price Stripe annuel de 990,00 MAD (à créer avec l'accord du propriétaire). Sans elle, rien ne change :
 * 1 188 MAD HT/an et le Price STRIPE_PRICE_ESSENTIEL_YEARLY actuel.
 *
 * La variable est publique (NEXT_PUBLIC_) parce que le prix s'affiche aussi dans des composants client ;
 * un identifiant de Price Stripe n'est pas un secret. Elle est lue au build : redéployer après l'avoir définie.
 */
const configured = (process.env.NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER ?? "").trim();

export const ESSENTIEL_ANNUAL_OFFER_ACTIVE = /^price_[A-Za-z0-9]+$/.test(configured);
export const ESSENTIEL_ANNUAL_OFFER_PRICE_ID: string | null = ESSENTIEL_ANNUAL_OFFER_ACTIVE ? configured : null;
export const ESSENTIEL_STANDARD_YEARLY_PRICE = 1188;
export const ESSENTIEL_ANNUAL_OFFER_PRICE = 990;
export const ESSENTIEL_YEARLY_PRICE = ESSENTIEL_ANNUAL_OFFER_ACTIVE ? ESSENTIEL_ANNUAL_OFFER_PRICE : ESSENTIEL_STANDARD_YEARLY_PRICE;

/** Courte mention d'économie (ou de parité) à afficher à côté du prix annuel. */
export const ESSENTIEL_YEARLY_SAVINGS_LABEL = ESSENTIEL_ANNUAL_OFFER_ACTIVE ? "2 mois offerts" : "sans remise";
