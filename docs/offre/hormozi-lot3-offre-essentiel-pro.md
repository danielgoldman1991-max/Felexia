# Lot 3 : restructuration des offres (préparation, NON activée)

Statut : **préparé, non activé**. Rien dans ce document ne change le site ni la facturation.
Origine : audit ventes et conversion Hormozi du 30/11/2026 (« Devis dans ESSENTIEL, essai PRO, annuel 990 MAD HT »).

## Pourquoi ce lot n'est pas activé dans le code

La facturation existante rend ces changements non triviaux, et une partie se décide hors du dépôt :

1. **Annuel 990 MAD HT (au lieu de 1 188)**
   - Le prix vient de `SUBSCRIPTION_PLANS` (`src/lib/subscriptions/plans.ts`, `essentiel.yearlyPrice = 1188`).
   - `assertStripePriceMatchesPlan` (`src/lib/stripe.ts`) refuse tout paiement si le Price Stripe configuré ne vaut pas **exactement** `yearlyPrice × 100`. Changer `yearlyPrice` à 990 sans créer d'abord un nouveau Price Stripe annuel à 990,00 MAD casserait le paiement annuel (erreur `BILLING_PRICE_MISMATCH`).
   - Il faut donc, dans l'ordre : (a) décision du propriétaire sur le montant ; (b) création d'un nouveau Price Stripe annuel (990,00 MAD, `recurring.interval = year`) ; (c) mise à jour de la variable d'environnement du Price annuel ESSENTIEL dans Vercel ; (d) `yearlyPrice: 990` dans le code ; (e) les textes « sans remise » (9 fichiers, voir plus bas). Les abonnés annuels existants gardent leur Price actuel tant qu'on ne les migre pas.
2. **Devis inclus dans ESSENTIEL**
   - Les droits sont dans `PREMIUM_FEATURES` (`"quotes"`, et les devis sont refusés côté ESSENTIEL par les gardes de modules/fonctions).
   - Déplacer `"quotes"` vers `ESSENTIEL_FEATURES` change les droits de toutes les entreprises ESSENTIEL et touche la synchronisation des modules en base (`npm run sync:essentiel-modules`, table `organization_modules`). C'est un changement de données de production : à faire après validation, avec sauvegarde et test sur une entreprise de démonstration.
   - Les textes « Les devis ne sont pas dans ESSENTIEL » / « Les devis, c'est PRO » sont répartis dans la FAQ, `/essentiel`, `/pricing`, l'assistant (`src/lib/support/knowledge*.ts`) et plusieurs articles : ils doivent changer **dans le même déploiement** que les droits.
3. **Essai PRO / PRO à prix public**
   - PRO est volontairement « sur devis » (`isPlanQuoteOnly`, `PRO_QUOTE_REQUIRED`). Les montants `1290 / 12900` dans `plans.ts` sont marqués « historiques, non publics ». Publier un prix PRO ou ouvrir un essai PRO en libre-service est une décision commerciale, pas une correction de texte.

## Décisions nécessaires (propriétaire)

| Décision | Options | Effet |
|---|---|---|
| Prix annuel ESSENTIEL | garder 1 188 / passer à 990 (2 mois offerts) / autre | création d'un Price Stripe + env Vercel |
| Devis dans ESSENTIEL | oui / non / limité (ex. nombre de devis par mois) | droits + base + textes |
| PRO | rester sur devis / prix public « à partir de » / essai guidé | page `/pro`, tarifs, assistant |
| Garanties (« première facture en 48 h », « 30 jours remboursé ») | oui / non / autre formulation | CGV + textes ; à valider juridiquement |

## Plan d'activation proposé (après décisions)

1. PR « textes + plan » : `yearlyPrice`, textes « sans remise » → « 2 mois offerts », FAQ et assistant, avec le contrôle `verify-light-launch` mis à jour.
2. Avant fusion : Price Stripe créé et env Vercel mise à jour (preview d'abord, puis production).
3. PR « devis dans ESSENTIEL » séparée : `plans.ts` + `plan-modules.ts` + textes, puis `sync:essentiel-modules` après sauvegarde.
4. Vérifier : un paiement annuel test en mode test Stripe, un devis créé sur une entreprise ESSENTIEL de démonstration.

## Fichiers qui mentionnent « sans remise » aujourd'hui

- `src/components/landing/LandingPricing.tsx`
- `src/app/essentiel/page.tsx`
- `src/lib/support/knowledge.ts`, `src/lib/support/knowledge-reply.ts`
- `src/lib/content/public-faq.ts`, `src/lib/content/guides.ts`
- `src/lib/content/blog/articles/choisir-entre-essentiel-et-pro.ts`, `prix-logiciel-gestion-maroc.ts`, `logiciel-gestion-pme-maroc.ts`
