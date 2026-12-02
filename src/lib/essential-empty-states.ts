/** Short plain-French empty states for the ESSENTIEL list pages: one sentence, one button. */
export type EssentialEmptyCta = { description: string; label: string; href: string };

export const ESSENTIAL_EMPTY = {
  customers: { description: "Ajoutez votre premier client pour pouvoir lui faire une facture.", label: "Ajouter mon premier client", href: "/tiers/new?type=customer" },
  suppliers: { description: "Ajoutez un fournisseur pour enregistrer ses factures d’achat.", label: "Ajouter mon premier fournisseur", href: "/tiers/new?type=supplier" },
  salesInvoices: { description: "Vous n’avez pas encore de facture. Créez la première en quelques lignes.", label: "Créer ma première facture", href: "/facturation/factures/new" },
  purchaseInvoices: { description: "Enregistrez ici les factures que vous recevez de vos fournisseurs.", label: "Saisir ma première facture d’achat", href: "/achats/factures/new" },
  customerPayments: { description: "Quand un client vous paie, enregistrez son règlement ici.", label: "Enregistrer un règlement", href: "/facturation/paiements/new" },
  supplierPayments: { description: "Quand vous payez un fournisseur, enregistrez le règlement ici.", label: "Enregistrer un règlement", href: "/achats/paiements/new" },
  treasuryAccounts: { description: "Ajoutez votre compte bancaire ou votre caisse pour suivre votre argent.", label: "Ajouter un compte ou une caisse", href: "/tresorerie/comptes/new" },
} as const satisfies Record<string, EssentialEmptyCta>;
