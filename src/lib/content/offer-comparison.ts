import { getPlanDefinition } from "@/lib/subscriptions/plans";

/**
 * ESSENTIEL / PRO comparison shown on /pricing, /essentiel and /pro.
 * Every row maps to a feature gated by the plan catalogue (src/lib/subscriptions/plans.ts).
 * Stock, inventory, payroll and RH stay PRO only. Keep wording factual and never claim an active DGI connection.
 */
export type OfferCell = boolean | string;
export type OfferRow = { label: string; essentiel: OfferCell; pro: OfferCell };
export type OfferGroup = { title: string; rows: readonly OfferRow[] };

const essentiel = getPlanDefinition("essentiel");
const pro = getPlanDefinition("premium");
const number = (value: number) => value.toLocaleString("fr-FR").replace(/\s/g, "\u00a0");

export const OFFER_COMPARISON: readonly OfferGroup[] = [
  {
    title: "Ventes et facturation",
    rows: [
      { label: "Factures PDF avec logo, ICE et IF", essentiel: true, pro: true },
      { label: "Avoirs et règlements clients, y compris partiels", essentiel: true, pro: true },
      { label: "Prospects et commandes clients", essentiel: false, pro: true },
      { label: "Bons de livraison et retours clients", essentiel: false, pro: true },
      { label: "Relances des factures impayées", essentiel: false, pro: true },
    ],
  },
  {
    title: "Achats",
    rows: [
      { label: "Fournisseurs, factures et avoirs fournisseurs", essentiel: true, pro: true },
      { label: "Commandes fournisseurs et réceptions", essentiel: false, pro: true },
    ],
  },
  {
    title: "Trésorerie",
    rows: [
      { label: "Comptes bancaires, caisses et mouvements", essentiel: true, pro: true },
      { label: "Rapprochement bancaire et prévisions", essentiel: false, pro: true },
    ],
  },
  {
    title: "Comptabilité et TVA",
    rows: [
      { label: "Journaux de vente, d’achat, de banque et de caisse", essentiel: true, pro: true },
      { label: "Déclaration de TVA et export XML SIMPL-TVA", essentiel: true, pro: true },
      { label: "Factures PDF/XML et archivage, prêt pour la facture électronique", essentiel: true, pro: true },
      { label: "Plan comptable, grand livre et balance", essentiel: false, pro: true },
    ],
  },
  {
    title: "Stock et personnel",
    rows: [
      { label: "Catalogue d’articles", essentiel: true, pro: true },
      { label: "Stock par emplacement, entrées, sorties et transferts", essentiel: false, pro: true },
      { label: "Inventaire physique par sessions de comptage", essentiel: false, pro: true },
      { label: "Fiches salariés, contrats et préparation de paie CNSS", essentiel: false, pro: true },
    ],
  },
  {
    title: "Données et équipe",
    rows: [
      { label: "Import des clients et fournisseurs (CSV)", essentiel: true, pro: true },
      { label: "Export PDF, CSV et archive ZIP de votre entreprise", essentiel: true, pro: true },
      { label: "Gestion documentaire et tableaux de bord", essentiel: false, pro: true },
      { label: "Utilisateurs", essentiel: "Jusqu’à " + essentiel.limits.users, pro: "Jusqu’à " + pro.limits.users },
      {
        label: "Documents commerciaux",
        essentiel: essentiel.limits.commercialDocumentsPerMonth === null ? "Sans plafond" : number(essentiel.limits.commercialDocumentsPerMonth) + " / mois",
        pro: pro.limits.commercialDocumentsPerMonth === null ? "Sans plafond" : number(pro.limits.commercialDocumentsPerMonth) + " / mois",
      },
      { label: "Stockage", essentiel: number(essentiel.limits.storageMb / 1024) + " Go", pro: number(pro.limits.storageMb / 1024) + " Go" },
    ],
  },
];

export const ESSENTIEL_MONTHLY_LABEL = number(essentiel.monthlyPrice) + " MAD HT/mois";
export const ESSENTIEL_YEARLY_LABEL = number(essentiel.yearlyPrice) + " MAD HT/an";
