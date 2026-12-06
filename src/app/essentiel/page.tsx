import { ProductOfferPage, type ProductOfferContent } from "@/components/landing/ProductOfferPage";
import { ESSENTIEL_ANNUAL_OFFER_ACTIVE } from "@/lib/subscriptions/annual-offer";
import { createPublicMetadata } from "@/lib/seo";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";

const plan = getPlanDefinition("essentiel");
const number = (value: number) => value.toLocaleString("fr-FR").replace(/\s/g, "\u00a0");
const documentLimit = plan.limits.commercialDocumentsPerMonth;
const documents = documentLimit === null ? "Sans plafond mensuel" : number(documentLimit) + " / mois";

export const metadata = createPublicMetadata({
  title: "Facturation et TVA au Maroc | Felexia ESSENTIEL",
  description: "Factures, règlements, journaux et déclaration TVA (export XML SIMPL-TVA) pour PME au Maroc. ESSENTIEL : " + number(plan.monthlyPrice) + " MAD HT/mois, essai 15 jours sans carte.",
  path: "/essentiel",
});

const content: ProductOfferContent = {
  name: "ESSENTIEL",
  title: "Logiciel de facturation et de déclaration TVA au Maroc",
  introduction: "Factures avec votre ICE, règlements, achats, banque et caisse, journaux et TVA : la gestion courante de votre TPE ou PME, en ligne.",
  highlights: [
    "Factures et avoirs PDF avec logo, ICE et IF",
    "Règlements clients, reste à encaisser",
    "Déclaration de TVA et export XML SIMPL-TVA",
    "Jusqu’à " + plan.limits.users + " utilisateurs, sans installation",
  ],
  price: number(plan.monthlyPrice),
  priceUnit: "MAD HT/mois",
  priceDetail: "Ou " + number(plan.yearlyPrice) + " MAD HT/an, payé en une fois. " + (ESSENTIEL_ANNUAL_OFFER_ACTIVE ? "2 mois offerts." : "Même tarif, sans remise."),
  priceNote: "Essai de " + DEFAULT_TRIAL_DURATION_LABEL + " sans carte bancaire. Votre espace se crée après l’inscription et la confirmation de votre entreprise.",
  facts: [
    { label: "Entreprise", value: String(plan.limits.organizations) },
    { label: "Utilisateurs", value: "Jusqu’à " + plan.limits.users },
    { label: "Documents commerciaux", value: documents },
    { label: "Stockage", value: number(plan.limits.storageMb / 1024) + " Go" },
  ],
  ctaLabel: "Essai gratuit " + DEFAULT_TRIAL_DURATION_LABEL,
  ctaHref: "/login?mode=register",
  ctaFacts: number(plan.monthlyPrice) + " MAD HT/mois · Sans carte bancaire",
  ctaNote: "Ensuite " + number(plan.monthlyPrice) + " MAD HT/mois pour votre entreprise, jusqu’à " + plan.limits.users + " utilisateurs.",
  featureHeading: "Ce que vous gérez avec ESSENTIEL",
  featureIntroduction: "La gestion courante d’une TPE ou d’une PME : ce qui est facturé, ce qui est encaissé, ce qui reste à payer, et la TVA du mois.",
  features: [
    {
      title: "Facturer et suivre les encaissements",
      description: "Créez vos factures de vente avec vos articles ou des lignes libres, puis retrouvez les règlements associés et le solde à encaisser.",
      points: ["Clients et coordonnées de facturation", "Factures, avoirs et règlements clients", "Factures PDF avec votre logo, vos coordonnées et votre ICE"],
    },
    {
      title: "Organiser les achats fournisseurs",
      description: "Centralisez les factures d’achat, leurs avoirs et les paiements effectués pour garder une lecture claire de vos dettes fournisseurs.",
      points: ["Fiches fournisseurs et contacts", "Factures et avoirs fournisseurs", "Suivi des montants réglés et restant à payer"],
    },
    {
      title: "Suivre la banque et la caisse",
      description: "Retrouvez les encaissements, décaissements et mouvements de vos comptes. Reliez les règlements de vos factures à votre trésorerie.",
      points: ["Comptes bancaires et caisses", "Mouvements et transferts internes", "Suivi des soldes en MAD"],
    },
    {
      title: "Retrouver vos chiffres et vos documents",
      description: "Consultez les journaux et écritures de vos opérations, vos indicateurs de gestion et les exports disponibles pour préparer vos échanges avec votre comptable.",
      points: ["Journaux de vente, d’achat, de banque et de caisse", "Consultation des écritures et de leurs pièces liées", "Exports des données de gestion"],
    },
    {
      title: "Déclaration de TVA et relevé XML pour SIMPL-TVA",
      description: "Vous préparez la déclaration dans Felexia et vous exportez le XML du relevé de déductions. Vous le déposez vous-même sur SIMPL : vous gardez la main sur chaque dépôt.",
      points: ["Déclaration mensuelle ou trimestrielle", "Export XML SIMPL-TVA", "Contrôle avant le dépôt, qui reste le vôtre"],
    },
  ],
  workflowHeading: "Une facture, du brouillon au règlement",
  workflowIntroduction: "Pour une prestation ou une vente de produits, sans ressaisir dans un tableur.",
  workflow: [
    { title: "Préparer la facture", description: "Choisissez le client, renseignez vos lignes et vérifiez les montants avant de finaliser votre document." },
    { title: "Enregistrer le règlement", description: "Rattachez le paiement à la facture et au compte bancaire ou à la caisse concernée, y compris pour un règlement partiel." },
    { title: "Suivre ce qui reste", description: "Retrouvez le solde de la facture, les mouvements de trésorerie et les écritures correspondantes dans votre espace." },
  ],
  electronicInvoicing: "Factures PDF et XML, émission et archivage : le parcours est en place dans ESSENTIEL, une fois activé par l’administrateur de votre espace. La connexion à la plateforme officielle n’est pas active aujourd’hui ; elle attend l’entrée en vigueur du texte au Maroc.",
  compareHeading: "ESSENTIEL ou PRO ?",
  compareIntroduction: "La TVA et l’export SIMPL sont dans les deux offres. Le stock, l’inventaire physique et la paie sont réservés à PRO.",
  scopeHeading: "Bon à savoir avant de commencer",
  scopeIntroduction: "Les limites de l’offre et ce qui se passe après l’essai.",
  scope: [
    { title: "Une entreprise, une équipe restreinte", description: "L’offre comprend " + plan.limits.organizations + " entreprise et jusqu’à " + plan.limits.users + " utilisateurs. Les droits de chaque compte déterminent les actions accessibles." },
    { title: "Un essai pour vos nouveaux comptes", description: "Les nouveaux essais ESSENTIEL durent " + DEFAULT_TRIAL_DURATION_LABEL + ". À l’échéance, un abonnement actif est nécessaire pour poursuivre les créations et modifications ; vos données restent consultables selon vos droits." },
    { title: "Des chiffres à valider avec vos conseils", description: "Les journaux et exports facilitent le suivi de gestion. Les travaux comptables, fiscaux et sociaux restent à vérifier avec les professionnels qui accompagnent votre entreprise." },
  ],
  questions: [
    { question: "Que comprend le prix de " + number(plan.monthlyPrice) + " MAD HT/mois ?", answer: "Votre espace entreprise, les fonctions de gestion ESSENTIEL, jusqu’à " + plan.limits.users + " utilisateurs, vos documents commerciaux (" + documents + ") et " + number(plan.limits.storageMb / 1024) + " Go de stockage. En annuel : " + number(plan.yearlyPrice) + " MAD HT payés en une fois, 2 mois offerts." },
    { question: "Faut-il une carte bancaire pour commencer ?", answer: "Non. L’essai ESSENTIEL de " + DEFAULT_TRIAL_DURATION_LABEL + " est gratuit et ne demande pas de carte bancaire. Créez votre compte, puis confirmez votre entreprise pour accéder à votre espace." },
    { question: "Puis-je travailler avec mes propres clients et fournisseurs ?", answer: "Oui. Vous pouvez créer leurs fiches et saisir vos documents dans votre propre entreprise. Vous pouvez aussi préparer des factures avec des lignes libres, sans devoir créer chaque prestation dans le catalogue d’articles." },
    { question: "Puis-je afficher mon logo et mon ICE sur mes factures ?", answer: "Oui. Renseignez le logo, les coordonnées et l’ICE de votre entreprise dans vos paramètres. Ces informations figurent sur les factures PDF ; vérifiez-les avant de transmettre vos documents à vos clients." },
    { question: "La déclaration de TVA est-elle incluse ?", answer: "Oui. ESSENTIEL prépare la déclaration et l’export XML SIMPL-TVA, comme PRO. Vous téléchargez le fichier et vous le déposez vous-même sur SIMPL." },
    { question: "Quand choisir PRO plutôt qu’ESSENTIEL ?", answer: "PRO convient si vous suivez le stock sur plusieurs emplacements, l’inventaire physique, les livraisons, les réceptions ou la préparation de paie. La déclaration de TVA est déjà dans ESSENTIEL. PRO est proposé sur devis." },
  ],
  nextHeading: "Essayez ESSENTIEL " + DEFAULT_TRIAL_DURATION_LABEL.replace(" ", "\u00a0") + ", sans carte bancaire",
  nextDescription: "Créez votre compte, confirmez votre entreprise et préparez votre première facture dans la foulée.",
  related: { href: "/pro", label: "Voir l’offre PRO" },
  reading: [
    { href: "/blog/declaration-tva-export-simpl", label: "Tutoriel déclaration TVA" },
    { href: "/logiciel-facturation-maroc", label: "Logiciel de facturation et de gestion comptable" },
  ],
};

export default function EssentialProductPage() {
  return <ProductOfferPage content={content} path="/essentiel" />;
}
