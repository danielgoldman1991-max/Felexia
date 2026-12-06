/**
 * Offre annuelle ESSENTIEL « 2 mois offerts » (décision du propriétaire du 06/12/2026 : 990 MAD HT/an).
 *
 * Le prix affiché est toujours 990 MAD HT/an. Les identifiants de Price ne sont pas modifiés ici.
 * STRIPE_PRICE_ESSENTIEL_YEARLY reste le Price historique. NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER
 * ne remplace ce Price au checkout que s'il contient un identifiant price_*. Sans cet identifiant,
 * le checkout annuel continue de viser le Price historique, que le contrôle de montant refuse
 * tant que ce Price ne facture pas 990,00 MAD.
 */
const configured = (process.env.NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER ?? "").trim();

/** Tarif annuel publié. Distinct de l'identifiant Stripe, qui reste optionnel. */
export const ESSENTIEL_ANNUAL_OFFER_ACTIVE = true;
export const ESSENTIEL_ANNUAL_OFFER_PRICE_ID: string | null = /^price_[A-Za-z0-9]+$/.test(configured) ? configured : null;
/** Montant encore porté par le Price annuel historique et par la fonction SQL d'essai. Il n'est plus affiché. */
export const ESSENTIEL_STANDARD_YEARLY_PRICE = 1188;
export const ESSENTIEL_ANNUAL_OFFER_PRICE = 990;
export const ESSENTIEL_YEARLY_PRICE = ESSENTIEL_ANNUAL_OFFER_PRICE;
export const ESSENTIEL_YEARLY_SAVINGS_LABEL = "2 mois offerts";
