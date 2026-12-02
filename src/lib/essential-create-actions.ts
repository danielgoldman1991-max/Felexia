/**
 * ESSENTIEL « + Créer » list: the most common actions first, then the other create pages
 * already available in ESSENTIEL. Shared by the sidebar button and the top bar menu.
 */
export type EssentialCreateAction = {
  key: string;
  label: string;
  href: string;
  main: boolean;
};

export const ESSENTIAL_CREATE_ACTIONS: readonly EssentialCreateAction[] = [
  { key: "invoice", label: "Facture", href: "/facturation/factures/new", main: true },
  { key: "customer", label: "Client", href: "/tiers/new?type=customer", main: true },
  { key: "purchase", label: "Facture d’achat", href: "/achats/factures/new", main: true },
  { key: "customer-payment", label: "Règlement reçu", href: "/facturation/paiements/new", main: true },
  { key: "supplier-payment", label: "Règlement versé", href: "/achats/paiements/new", main: false },
  { key: "supplier", label: "Fournisseur", href: "/tiers/new?type=supplier", main: false },
  { key: "credit-note", label: "Avoir client", href: "/facturation/avoirs/new", main: false },
  { key: "account", label: "Compte bancaire ou caisse", href: "/tresorerie/comptes/new", main: false },
  { key: "movement", label: "Entrée ou sortie d’argent", href: "/tresorerie/mouvements/new", main: false },
];
