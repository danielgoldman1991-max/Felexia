import { ProductOfferPage, type ProductOfferContent } from "@/components/landing/ProductOfferPage";
import { createPublicMetadata } from "@/lib/seo";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { getProQuoteHref, getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import { LEGAL_CONFIG } from "@/lib/legal/legal-config";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";

export const metadata = createPublicMetadata({
  title: "ERP, stock et paie au Maroc | Felexia PRO",
  description: "ERP pour PME au Maroc : devis, stock, achats, ventes et paie CNSS, en plus d’ESSENTIEL (facturation et déclaration TVA). Felexia PRO, sur devis.",
  path: "/pro",
});

const plan = getPlanDefinition("premium");
const content: ProductOfferContent = {
  name: "PRO",
  eyebrow: "Felexia PRO · ERP au Maroc",
  title: "Un ERP pour relier facturation, stock et paie au Maroc",
  introduction: "Reliez devis, achats, stock et paie avec Felexia PRO. Le socle ESSENTIEL est inclus, avec la facturation et la déclaration de TVA. La mise en place se prépare sur devis.",
  price: "Sur devis",
  priceDetail: "Une proposition adaptée à votre entreprise et aux fonctions utiles à votre organisation.",
  priceNote: "La mise en place de PRO se prépare avec l’équipe Felexia. L’essai public gratuit concerne ESSENTIEL ; PRO ne s’achète pas directement en ligne.",
  facts: [
    { label: "Entreprise", value: String(plan.limits.organizations) },
    { label: "Utilisateurs", value: "Jusqu’à " + plan.limits.users },
    { label: "Socle ESSENTIEL", value: "Inclus" },
    { label: "Stockage", value: plan.limits.storageMb / 1024 + " Go" },
  ],
  ctaLabel: "Demander un devis PRO",
  ctaHref: "#demande-devis",
  ctaNote: "Un court formulaire transmet votre demande à l’équipe Felexia. WhatsApp et e-mail restent disponibles.",
  contactEmail: LEGAL_CONFIG.legalEmail.trim() || "contact@felexia.pro",
  quoteForm: {
    whatsappHref: getProWhatsAppHref(),
    mailtoHref: getProQuoteHref(),
    email: LEGAL_CONFIG.legalEmail.trim() || "contact@felexia.pro",
  },
  featureHeading: "Ventes, achats, stock et comptabilité au même endroit.",
  featureIntroduction: "PRO prolonge la gestion quotidienne avec des parcours commerciaux et des outils de pilotage. Le devis précise les fonctions utilisables et le périmètre de votre mise en place.",
  features: [
    {
      title: "Relier les étapes de la vente",
      description: "Suivez le parcours commercial avant et après la facture, depuis le devis et la commande jusqu’à la livraison et au retour client.",
      points: ["Prospects, devis et commandes clients", "Conversion d’un devis en commande", "Livraisons et retours clients"],
    },
    {
      title: "Préparer les achats et les réceptions",
      description: "Complétez vos factures et règlements fournisseurs par la préparation des commandes et le suivi des marchandises reçues.",
      points: ["Commandes fournisseurs", "Réceptions liées aux commandes", "Suivi des documents d’achat"],
    },
    {
      title: "Suivre les emplacements et les mouvements",
      description: "Retrouvez les mouvements de vos articles et les quantités par emplacement pour rapprocher les opérations du terrain de votre gestion.",
      points: ["Emplacements de stockage", "Entrées, sorties et transferts", "Historique des mouvements de stock"],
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
  workflowHeading: "Un même fil entre la vente et le terrain.",
  workflowIntroduction: "Pour une vente de marchandises, chaque étape apporte une information utile à l’équipe suivante.",
  workflow: [
    { title: "Du devis à la commande", description: "Préparez votre proposition commerciale et convertissez le devis retenu en commande client pour garder le lien entre les documents." },
    { title: "De la commande à la livraison", description: "Retrouvez les articles et les quantités à livrer, puis suivez les livraisons et les retours dans votre cycle de vente." },
    { title: "De l’opération au pilotage", description: "Rassemblez les mouvements, les factures, les règlements et les écritures pour suivre votre activité et échanger avec vos conseils." },
  ],
  electronicInvoicing: "Comme dans ESSENTIEL, le parcours PDF/XML, l’émission et l’archivage sont complets après activation. Il n’attend plus que l’entrée en vigueur de la loi sur la facture électronique au Maroc. La transmission à la DGI n’est pas encore active.",
  scopeHeading: "Un périmètre clair avant votre mise en place.",
  scopeIntroduction: "Un ERP couvre plusieurs métiers. Nous distinguons les opérations disponibles, les outils préparatoires et les fonctions qui restent à venir pour construire un projet adapté à votre activité.",
  scope: [
    { title: "TVA déjà dans ESSENTIEL, paie préparée dans PRO", description: "La déclaration de TVA et l’export XML SIMPL-TVA sont dans le socle ESSENTIEL, inclus ici. La paie CNSS est une préparation de base ; ce n’est pas un cycle de paie complet livré. Les dépôts SIMPL, CNSS et Damancom restent à votre charge." },
    { title: "Certaines vues restent en consultation", description: "Plusieurs écrans RH, notamment les congés, présences et frais, sont des consultations sans parcours complet de création et d’approbation. Le détail complet des contrats et la génération d’attestations ne sont pas promis." },
    { title: "Les dépôts officiels restent manuels", description: "La liasse de gestion, le rapprochement bancaire et les fichiers TVA se préparent dans Felexia. Le télé-dépôt DGI ou Damancom et la signature qualifiée ne sont pas simulés." },
  ],
  questions: [
    { question: "Pourquoi PRO est-il uniquement sur devis ?", answer: "Le projet dépend des métiers concernés et des parcours que vous souhaitez mettre en place. Notre équipe précise les fonctions utilisables et vous transmet une proposition ; aucun prix PRO ni achat direct en ligne n’est proposé." },
    { question: "PRO comprend-il les fonctions ESSENTIEL ?", answer: "Oui. Le suivi courant des ventes, achats, clients, fournisseurs, règlements et trésorerie reste inclus. PRO ajoute les fonctions avancées prévues au devis, avec jusqu’à " + plan.limits.users + " utilisateurs pour votre entreprise." },
    { question: "La paie et la TVA peuvent-elles être utilisées sans validation professionnelle ?", answer: "Non. Ces fonctions servent à préparer et contrôler des données. Elles ne remplacent pas la validation de votre expert-comptable, de votre conseil fiscal ou de votre conseil social. Les déclarations officielles (DGI, CNSS) restent déposées par vous ou votre conseil." },
    { question: "Comment préparer une demande de devis utile ?", answer: "Indiquez les métiers concernés, le nombre d’utilisateurs et les parcours prioritaires : par exemple devis et livraisons, achats et réceptions, stock, suivi comptable ou dossiers du personnel. Notre équipe vous aide à cadrer le périmètre disponible." },
    { question: "Puis-je essayer PRO avec l’essai gratuit de " + DEFAULT_TRIAL_DURATION_LABEL + " ?", answer: "L’essai public gratuit concerne uniquement ESSENTIEL. Pour découvrir les parcours PRO et discuter d’une démonstration adaptée, envoyez le formulaire de demande de devis de cette page : il arrive directement à notre équipe. WhatsApp et e-mail restent possibles." },
    { question: "PRO convient-il à une PME de négoce ou de services ?", answer: "Pour le négoce, présentez vos besoins de devis, commandes, livraisons, achats et mouvements de stock. Pour les services, précisez vos étapes commerciales et votre suivi des règlements. Nous vérifions avec vous les parcours disponibles avant de définir votre projet." },
  ],
  nextHeading: "Parlons des besoins de votre entreprise.",
  nextDescription: "Indiquez votre entreprise, votre activité, le nombre d’utilisateurs et votre besoin principal. Vous pouvez aussi demander une démonstration des parcours qui vous intéressent.",
  related: { href: "/essentiel", label: "Commencer avec ESSENTIEL" },
  reading: [
    { href: "/blog/gestion-de-stock-au-maroc", label: "Gestion de stock au Maroc" },
    { href: "/blog/erp-maroc-pme", label: "ERP pour une PME au Maroc" },
  ],
};

export default function ProProductPage() {
  return <ProductOfferPage content={content} path="/pro" />;
}
