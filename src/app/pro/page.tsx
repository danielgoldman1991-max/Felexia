import { ProductOfferPage, type ProductOfferContent } from "@/components/landing/ProductOfferPage";
import { createPublicMetadata } from "@/lib/seo";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { getProQuoteMailtoHref, getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import { LEGAL_CONFIG } from "@/lib/legal/legal-config";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";

export const metadata = createPublicMetadata({
  title: "ERP, stock et paie au Maroc | Felexia PRO",
  description: "ERP pour PME au Maroc : stock multi-emplacements, inventaire physique, achats, ventes et paie CNSS, en plus d’ESSENTIEL (facturation et déclaration TVA). Felexia PRO, sur devis.",
  path: "/pro",
});

const plan = getPlanDefinition("premium");
const content: ProductOfferContent = {
  name: "PRO",
  title: "Un ERP pour relier facturation, stock et paie au Maroc",
  introduction: "Stock multi-emplacements, inventaire physique, livraisons, préparation de paie et tableaux de bord, en plus de tout ESSENTIEL. Jusqu’à " + plan.limits.users + " utilisateurs, sur devis.",
  highlights: [
    "Inventaire physique par sessions de comptage",
    "Stock par emplacement et mouvements",
    "Plan comptable, grand livre et balance",
    "Fiches salariés et préparation de paie CNSS",
  ],
  price: "Sur devis",
  priceDetail: "Proposition selon vos métiers, vos parcours et le nombre d’utilisateurs.",
  priceNote: "PRO ne s’achète pas en ligne : la mise en place se prépare avec l’équipe Felexia. L’essai gratuit concerne ESSENTIEL.",
  facts: [
    { label: "Entreprise", value: String(plan.limits.organizations) },
    { label: "Utilisateurs", value: "Jusqu’à " + plan.limits.users },
    { label: "Socle ESSENTIEL", value: "Inclus" },
    { label: "Stockage", value: plan.limits.storageMb / 1024 + " Go" },
  ],
  ctaLabel: "Demander une démo ou un devis",
  ctaHref: "#demande-devis",
  ctaNote: "Le formulaire de cette page transmet votre demande à l’équipe Felexia.",
  whatsapp: { href: getProWhatsAppHref(), label: "Demander sur WhatsApp", barFacts: "Felexia PRO · Sur devis" },
  contactEmail: LEGAL_CONFIG.legalEmail.trim() || "contact@felexia.pro",
  quoteForm: {
    whatsappHref: getProWhatsAppHref(),
    mailtoHref: getProQuoteMailtoHref(),
    email: LEGAL_CONFIG.legalEmail.trim() || "contact@felexia.pro",
  },
  featureHeading: "Ce que PRO ajoute à ESSENTIEL",
  featureIntroduction: "Les achats avec réceptions, le stock multi-emplacements, l’inventaire physique, la comptabilité générale, les tableaux de bord et les dossiers du personnel. Le devis précise les fonctions retenues pour votre entreprise.",
  features: [
    {
      title: "Relier les étapes de la vente",
      description: "Suivez le parcours commercial avant et après la facture, de la commande jusqu’à la livraison et au retour client.",
      points: ["Prospects et commandes clients", "Livraisons et retours clients", "Jusqu’à " + plan.limits.users + " utilisateurs"],
    },
    {
      title: "Préparer les achats et les réceptions",
      description: "Complétez vos factures et règlements fournisseurs par la préparation des commandes et le suivi des marchandises reçues.",
      points: ["Commandes fournisseurs", "Réceptions liées aux commandes", "Suivi des documents d’achat"],
    },
    {
      title: "Suivre les emplacements et l’inventaire",
      description: "Retrouvez les mouvements de vos articles et les quantités par emplacement, puis comptez le stock sur le terrain et validez les écarts.",
      points: ["Emplacements de stockage", "Entrées, sorties et transferts", "Inventaire physique par sessions de comptage"],
    },
    {
      title: "Approfondir le suivi comptable et bancaire",
      description: "Consultez votre plan comptable, votre grand livre et votre balance. Préparez les rapprochements et les prévisions avec les données disponibles.",
      points: ["Plan comptable, grand livre et balance", "Rapprochement bancaire", "Prévisions de trésorerie selon vos hypothèses"],
    },
    {
      title: "Centraliser les dossiers du personnel",
      description: "Créez et modifiez les fiches des salariés, puis retrouvez les contrats enregistrés. Les autres consultations RH dépendent de leur périmètre disponible.",
      points: ["Création et modification des fiches salariés", "Création et liste des contrats", "Consultations RH et préparation de base de paie"],
    },
    {
      title: "Rassembler les pièces de gestion",
      description: "Retrouvez vos documents dans une bibliothèque liée à votre entreprise et préparez les éléments utiles aux travaux fiscaux avec vos conseils.",
      points: ["Bibliothèque documentaire et import de fichiers", "Consultation et téléchargement des pièces", "Pré-saisie des factures fournisseurs depuis un scan, à vérifier avant validation"],
    },
  ],
  workflowHeading: "De la commande à l’écriture comptable",
  workflowIntroduction: "Pour une vente de marchandises, chaque document reprend le précédent.",
  workflow: [
    { title: "De la commande à la livraison", description: "Retrouvez les articles et les quantités à livrer, puis suivez les livraisons et les retours dans votre cycle de vente." },
    { title: "Du terrain à l’inventaire", description: "Comptez un emplacement, validez l’écart et retrouvez l’historique des mouvements pour rapprocher le stock du terrain de votre gestion." },
    { title: "De l’opération au pilotage", description: "Rassemblez les mouvements, les factures, les règlements et les écritures pour suivre votre activité et échanger avec vos conseils." },
  ],
  electronicInvoicing: "Comme dans ESSENTIEL : factures PDF et XML, émission et archivage, une fois activés par l’administrateur. La transmission à la DGI n’est pas active aujourd’hui ; elle attend l’entrée en vigueur du texte au Maroc.",
  compareHeading: "PRO ou ESSENTIEL ?",
  compareIntroduction: "PRO reprend tout ESSENTIEL. Si vous ne faites ni stock, ni inventaire physique, ni paie, ESSENTIEL suffit.",
  scopeHeading: "Ce qui est préparé, et ce qui reste à votre charge",
  scopeIntroduction: "Ce qu’il faut savoir avant de demander un devis.",
  scope: [
    { title: "TVA déjà dans ESSENTIEL, paie préparée dans PRO", description: "La déclaration de TVA et l’export XML SIMPL-TVA sont dans le socle ESSENTIEL, inclus ici. La paie CNSS est une préparation de base ; ce n’est pas un cycle de paie complet livré. Les dépôts SIMPL, CNSS et Damancom restent à votre charge." },
    { title: "Certaines vues restent en consultation", description: "Plusieurs écrans RH, notamment les congés, présences et frais, sont des consultations sans parcours complet de création et d’approbation. Le détail complet des contrats et la génération d’attestations ne sont pas promis." },
    { title: "Les dépôts officiels restent manuels", description: "La liasse de gestion, le rapprochement bancaire et les fichiers TVA se préparent dans Felexia. Le télé-dépôt DGI ou Damancom et la signature qualifiée ne sont pas simulés." },
  ],
  questions: [
    { question: "Pourquoi PRO est-il uniquement sur devis ?", answer: "Le projet dépend des métiers concernés et des parcours que vous souhaitez mettre en place. Notre équipe précise les fonctions utilisables et vous transmet une proposition ; aucun prix PRO ni achat direct en ligne n’est proposé." },
    { question: "PRO comprend-il les fonctions ESSENTIEL ?", answer: "Oui. Le suivi courant des ventes, achats, clients, fournisseurs, règlements et trésorerie reste inclus. PRO ajoute les fonctions avancées prévues au devis, avec jusqu’à " + plan.limits.users + " utilisateurs pour votre entreprise." },
    { question: "La paie et la TVA peuvent-elles être utilisées sans validation professionnelle ?", answer: "Non. Ces fonctions servent à préparer et contrôler des données. Elles ne remplacent pas la validation de votre expert-comptable, de votre conseil fiscal ou de votre conseil social. Les déclarations officielles (DGI, CNSS) restent déposées par vous ou votre conseil." },
    { question: "Comment préparer une demande de devis utile ?", answer: "Indiquez les métiers concernés, le nombre d’utilisateurs et les parcours prioritaires : par exemple stock et inventaire physique, achats et réceptions, livraisons, suivi comptable ou dossiers du personnel. Notre équipe vous aide à cadrer le périmètre disponible." },
    { question: "Puis-je essayer PRO avec l’essai gratuit de " + DEFAULT_TRIAL_DURATION_LABEL + " ?", answer: "L’essai public gratuit concerne uniquement ESSENTIEL. Pour voir PRO sur vos propres parcours, demandez une démonstration avec le formulaire de cette page : il arrive directement à notre équipe, qui vous rappelle au numéro indiqué. Vous pouvez aussi démarrer ESSENTIEL tout de suite : vos données sont conservées à l’activation de PRO." },
    { question: "PRO convient-il à une PME de négoce ou de services ?", answer: "Pour le négoce, présentez vos besoins de livraisons, achats, mouvements de stock et inventaire physique. Pour les services, précisez vos étapes commerciales et votre suivi des règlements. Nous vérifions avec vous les parcours disponibles avant de définir votre projet." },
  ],
  nextHeading: "Demandez votre devis PRO",
  nextDescription: "Indiquez votre entreprise, votre activité, le nombre d’utilisateurs et les parcours prioritaires. Une démonstration est possible sur demande.",
  related: { href: "/essentiel", label: "Voir l’offre ESSENTIEL" },
  reading: [
    { href: "/blog/gestion-de-stock-au-maroc", label: "Gestion de stock au Maroc" },
    { href: "/blog/erp-maroc-pme", label: "ERP pour une PME au Maroc" },
  ],
};

export default function ProProductPage() {
  return <ProductOfferPage content={content} path="/pro" />;
}
