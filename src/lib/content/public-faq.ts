import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { ESSENTIEL_ANNUAL_OFFER_ACTIVE } from "@/lib/subscriptions/annual-offer";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";

export type PublicFaqItem = { question: string; answer: string };

const essential = getPlanDefinition("essentiel");
const price = essential.monthlyPrice.toLocaleString("fr-FR");
const yearly = essential.yearlyPrice.toLocaleString("fr-FR");

/**
 * Visible homepage FAQ (8). Structured data must reuse these exact strings.
 * The remaining questions stay public on /pricing.
 */
export const HOME_FAQS: readonly PublicFaqItem[] = [
  {
    question: "Que comprend l’offre Essentiel ?",
    answer:
      "ESSENTIEL couvre la facturation (factures, avoirs, PDF, mentions ICE, IF et RC), les règlements, les journaux comptables, la déclaration de TVA et l’export XML SIMPL-TVA, ainsi que la facturation électronique PDF/XML avec archivage, jusqu’à 3 utilisateurs. Vous préparez la déclaration dans Felexia et vous la déposez vous-même sur SIMPL. Le stock multi-emplacements, l’inventaire physique, les livraisons, les réceptions et la préparation de paie sont dans PRO.",
  },
  {
    question: "Comment fonctionne l’essai gratuit ?",
    answer: `Créez votre compte et votre espace entreprise pour découvrir l’offre Essentiel pendant ${DEFAULT_TRIAL_DURATION_LABEL}, sans carte bancaire.`,
  },
  {
    question: "Comment obtenir une proposition PRO ?",
    answer:
      "PRO est proposé uniquement sur devis. Contactez notre équipe pour présenter votre activité et vos besoins ; nous vous préparons une proposition. L’essai gratuit concerne ESSENTIEL. Votre entreprise conserve son espace et ses données lors de l’activation de PRO.",
  },
  {
    question: "Les factures sont-elles transmises à la DGI ?",
    answer:
      "Le parcours PDF/XML, l’émission et l’archivage sont complets. La transmission à la DGI, avec la connexion et la signature, sera activée à l’entrée en vigueur de la loi sur la facture électronique au Maroc ; elle n’est pas active aujourd’hui.",
  },
  {
    question: "La déclaration de TVA est-elle incluse dans ESSENTIEL ?",
    answer:
      "Oui, y compris l’export XML du relevé de déductions SIMPL-TVA, aussi dans PRO. Vous préparez la déclaration dans Felexia et vous la déposez vous-même sur SIMPL.",
  },
  {
    question: "Que se passe-t-il après les 15 jours ?",
    answer:
      "À la fin de l’essai, l’espace passe en consultation : les données restent lisibles et les exports déjà prévus restent disponibles. Créer ou modifier des opérations demande un abonnement ESSENTIEL actif. Le tarif publié ensuite est celui affiché sur la page Tarifs.",
  },
  {
    question: "Où sont stockées mes données ?",
    answer:
      "Le site est servi par Vercel. Les données de l’entreprise sont dans la base PostgreSQL Supabase de production, en région eu-west-1. L’accès passe par le compte, le rôle et des règles par entreprise. Les communications sont chiffrées en transit. Le propriétaire ou l’administrateur peut exporter les données de son entreprise à tout moment depuis Paramètres.",
  },
  {
    question: "Qui m’aide si je bloque ?",
    answer:
      "Une personne de l’équipe Felexia vous aide : écrivez sur WhatsApp au +212 6 14 50 50 90, ou à contact@felexia.pro. Pour votre première facture, nous pouvons la créer avec vous, pas à pas.",
  },
];

/** Questions retirées de l’accueil. Elles restent visibles sur /pricing, avec le même texte. */
export const FURTHER_FAQS: readonly PublicFaqItem[] = [
  {
    question: "Puis-je personnaliser mes factures ?",
    answer:
      "Oui. Ajoutez votre logo, les coordonnées et l’ICE de votre entreprise. Configurez vos informations et votre numérotation pour retrouver votre identité sur les factures PDF.",
  },
  {
    question: "Felexia fonctionne-t-il sur mobile ?",
    answer:
      "Oui. Votre espace est accessible dans votre navigateur sur ordinateur, tablette et téléphone. Vous pouvez retrouver vos factures, vos règlements et votre trésorerie depuis ces appareils.",
  },
  {
    question: "Que change l’offre PRO ?",
    answer:
      "PRO reprend ESSENTIEL, déclaration de TVA comprise, et ajoute les prospects, les commandes, les livraisons, les achats et réceptions, le stock multi-emplacements, l’inventaire physique, la comptabilité étendue, les prévisions de trésorerie, la pré-saisie des factures fournisseurs depuis un scan, les tableaux de bord et les RH, jusqu’à 25 utilisateurs.",
  },
  {
    question: "La facturation électronique est-elle incluse ?",
    answer:
      "Oui, dans ESSENTIEL comme dans PRO. À partir de vos factures et avoirs clients validés, générez les documents PDF/XML, puis émettez et archivez la version retenue. Votre administrateur active cette fonctionnalité depuis Ventes → Facturation électronique → Configuration.",
  },
  {
    question: "Felexia dépose-t-il la déclaration auprès de la DGI ?",
    answer:
      "Non. Felexia prépare le fichier et l’entreprise le dépose elle-même sur SIMPL, comme pour la CNSS ou Damancom. Vous gardez la main sur chaque dépôt.",
  },
  {
    question: "Puis-je exporter mes factures et partir ?",
    answer:
      "Oui. Chaque facture se télécharge en PDF, et plusieurs listes s’exportent en CSV. Le propriétaire ou l’administrateur trouve aussi, dans Paramètres, « Exporter les données » : une archive ZIP de son entreprise seulement (tiers, factures et lignes, règlements, articles, écritures, et salariés si l’offre est PRO). Un FEC préparatoire reste disponible en comptabilité : ce n’est pas une transmission officielle.",
  },
  {
    question: "Puis-je importer mes clients depuis Excel ?",
    answer:
      "Oui, pour les clients et les fournisseurs. Dans Tiers, « Importer » propose un modèle CSV, que l’on ouvre dans Excel avec le séparateur point-virgule. L’aperçu refuse un ICE qui n’a pas 15 chiffres et un doublon de nom ou d’ICE. Rien n’est enregistré avant la confirmation, et les lignes sont ajoutées seulement à l’entreprise ouverte. Un résumé indique le nombre de contacts créés. L’import des salariés reste à part, dans le module RH de PRO.",
  },
];

/** Visible pricing FAQ (also the /pricing FAQPage JSON-LD). Facts come from the plan catalogue and the CGU (art. 6 to 9). */
export const PRICING_FAQS: readonly PublicFaqItem[] = [
  {
    question: `Qu’est-ce qui est inclus à ${price} MAD HT/mois ?`,
    answer: `La facturation (factures, avoirs, PDF avec ICE et IF), les règlements, les achats fournisseurs, la banque et la caisse, les journaux comptables et la déclaration de TVA avec l’export XML SIMPL-TVA. Jusqu’à ${essential.limits.users} utilisateurs, ${essential.limits.commercialDocumentsPerMonth?.toLocaleString("fr-FR")} documents commerciaux par mois et ${essential.limits.storageMb / 1024} Go de stockage. Le stock, l’inventaire physique et la paie sont dans PRO.`,
  },
  {
    question: "Mensuel ou annuel : quelle différence ?",
    answer: `${ESSENTIEL_ANNUAL_OFFER_ACTIVE ? `L’annuel vous fait gagner 2 mois : ${price} MAD HT par mois, ou ${yearly} MAD HT payés en une fois pour douze mois.` : `Le prix est le même : ${price} MAD HT par mois, ou ${yearly} MAD HT payés en une fois pour douze mois, sans remise.`} L’abonnement se renouvelle selon la formule choisie. Les prix sont hors taxes : la TVA applicable s’ajoute.`,
  },
  {
    question: "Y a-t-il un engagement ?",
    answer: "L’essai est sans engagement. Une fois abonné, vous pouvez résilier : la résiliation prend effet à la fin de la période déjà payée (le mois ou l’année en cours). Pensez à exporter vos données avant de clôturer le compte. Le détail figure dans les conditions générales, article 9.",
  },
  {
    question: "L’essai est-il vraiment sans carte ?",
    answer: `Oui. L’essai ESSENTIEL de ${DEFAULT_TRIAL_DURATION_LABEL} est gratuit et ne demande pas de carte bancaire. Créez votre compte, puis confirmez votre entreprise pour accéder à votre espace.`,
  },
  {
    question: `Que se passe-t-il à la fin des ${DEFAULT_TRIAL_DURATION_LABEL} ?`,
    answer: "Rien n’est prélevé, puisque aucune carte n’a été demandée. Pour continuer à utiliser ESSENTIEL, vous choisissez le mensuel ou l’annuel et vous activez votre abonnement avec nous. Sans abonnement, l’accès peut être suspendu (conditions générales, article 7) ; vos données restent rattachées à votre entreprise.",
  },
  {
    question: "Comment se fait le paiement ?",
    answer: `À la fin de l’essai, vous choisissez le mensuel (${price} MAD HT/mois) ou l’annuel (${yearly} MAD HT/an). Pour activer votre abonnement, écrivez-nous sur WhatsApp au +212 6 14 50 50 90 ou à contact@felexia.pro : nous vous envoyons le moyen de paiement. Pour PRO, les modalités de paiement sont précisées dans le devis.`,
  },
  {
    question: "Puis-je passer d’ESSENTIEL à PRO ?",
    answer: "Oui, sur devis. Vous gardez la même entreprise et les mêmes données : les modules PRO (stock, inventaire physique, commandes et réceptions, RH et paie) s’ajoutent à votre espace. Écrivez-nous sur WhatsApp ou par e-mail avec votre activité et le nombre d’utilisateurs.",
  },
  {
    question: "Pourquoi PRO n’a-t-il pas de prix public ?",
    answer: `PRO dépend des métiers à mettre en place : stock et inventaire physique, livraisons, réceptions, comptabilité ou dossiers du personnel. La proposition se fait avec vous, sans achat direct en ligne. L’essai gratuit de ${DEFAULT_TRIAL_DURATION_LABEL} concerne uniquement ESSENTIEL.`,
  },
  {
    question: "La facture électronique est-elle comprise dans le prix ?",
    answer: "Oui, dans ESSENTIEL comme dans PRO. Les factures PDF et XML, l’émission et l’archivage sont en place après activation par l’administrateur de votre espace. Felexia est prêt pour la facture électronique ; la connexion à la plateforme officielle n’est pas active et attend l’entrée en vigueur du texte.",
  },
];
