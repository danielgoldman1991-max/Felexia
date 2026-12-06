import type { PublicSitePath } from "@/lib/public-site";
import { ESSENTIEL_ANNUAL_OFFER_ACTIVE } from "@/lib/subscriptions/annual-offer";
import type { PublicFaqItem } from "@/lib/content/public-faq";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";

export type GuideLink = { href: string; label: string };

export type GuideTable = {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly string[])[];
};

/** Real application screenshots already published in the repository (demo company, fictitious data). */
export type GuideFigure = { src: string; alt: string; caption: string; width: number; height: number };

export type GuideSection = {
  heading: string;
  paragraphs: readonly string[];
  points?: readonly string[];
  table?: GuideTable;
  figures?: readonly GuideFigure[];
  /** Visible contextual links rendered under the section text. */
  links?: readonly GuideLink[];
  /** Repeat the trial call to action after this section. */
  cta?: boolean;
};

export type PublicGuide = {
  kind: "landing" | "article";
  slug?: string;
  path: PublicSitePath;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  introduction: string;
  publishedAt: string;
  sections: readonly GuideSection[];
  questions: readonly PublicFaqItem[];
  /** facts: price and card-free condition shown next to the hero trial button (and in the mobile bar). */
  cta: { label: string; href: string; note: string; facts?: string; bandTitle?: string; bandText?: string };
  related: readonly { href: string; label: string }[];
};

const essential = getPlanDefinition("essentiel");
const pro = getPlanDefinition("premium");
const money = (value: number) => value.toLocaleString("fr-FR");
const monthly = money(essential.monthlyPrice);
const yearly = money(essential.yearlyPrice);
const users = essential.limits.users;
const documents = essential.limits.commercialDocumentsPerMonth?.toLocaleString("fr-FR");
const storage = essential.limits.storageMb / 1024;
const proUsers = pro.limits.users;
const proStorage = pro.limits.storageMb / 1024;

const billingFacts = `ESSENTIEL est affiché à ${monthly} HT MAD par mois, ou ${yearly} HT MAD par an ${ESSENTIEL_ANNUAL_OFFER_ACTIVE ? "(2 mois offerts)" : "sans remise"}. L’essai dure ${DEFAULT_TRIAL_DURATION_LABEL} et ne demande pas de carte bancaire. PRO, l’ERP complet, est proposé uniquement sur devis.`;

export const LANDING_GUIDES: readonly PublicGuide[] = [
  {
    kind: "landing",
    path: "/logiciel-facturation-maroc",
    title: "Logiciel de facturation DGI au Maroc | Felexia",
    description: `Factures avec ICE et mentions obligatoires, journaux comptables, TVA et export SIMPL-TVA pour PME au Maroc. Dès ${monthly} MAD HT/mois, essai 15 jours sans carte.`,
    eyebrow: "Facturation et gestion comptable · Maroc",
    h1: "Mentions obligatoires DGI, ICE et TVA : logiciel de facturation au Maroc",
    introduction: `Felexia est un logiciel en ligne pour établir vos factures avec l’ICE et les mentions obligatoires, suivre les règlements, tenir les journaux comptables et préparer la déclaration de TVA avec l’export SIMPL-TVA. L’offre ESSENTIEL couvre ce quotidien à ${monthly} MAD HT par mois, après un essai gratuit de ${DEFAULT_TRIAL_DURATION_LABEL} sans carte bancaire. L’ERP PRO, sur devis, ajoute la comptabilité étendue, le stock, l’inventaire physique et la paie.`,
    publishedAt: "2026-11-03",
    sections: [
      {
        heading: "Facturation avec les mentions obligatoires : ICE, IF, RC, TVA et numérotation continue",
        paragraphs: [
          "Vous choisissez le client, puis vous saisissez des articles du catalogue ou des lignes libres. Chaque ligne porte sa quantité, son prix hors taxe et le taux de TVA que vous avez configuré pour l’opération. La facture distingue le HT, la TVA et le TTC, en dirhams, et vous vérifiez les montants avant de la valider.",
          "Le PDF reprend votre logo, vos coordonnées et l’ICE de votre entreprise, ainsi que l’ICE du client lorsqu’il figure sur sa fiche. L’ICE compte 15 chiffres : un numéro de 14 ou 16 chiffres est refusé dès la saisie. L’identifiant fiscal (IF) et le numéro de registre de commerce (RC) s’impriment dès qu’ils sont renseignés dans les paramètres de l’entreprise.",
          "La numérotation suit le compteur de l’entreprise, y compris pour une pièce annulée, qui garde son numéro. Une facture déjà émise ne se réécrit pas : elle se corrige par un avoir, relié à la facture d’origine, qui réduit le solde restant à encaisser.",
          "L’article 145 du code général des impôts fixe les mentions qu’une facture doit porter. Felexia place sur le document les informations que vous avez saisies ; la liste complète se relit avec votre conseil, et le guide des mentions obligatoires la détaille point par point.",
        ],
        points: [
          "ICE de l’entreprise et du client, contrôlé sur 15 chiffres",
          "IF et RC repris des paramètres de l’entreprise",
          "HT, TVA et TTC en dirhams, taux choisi ligne par ligne",
          "Numérotation continue, pièce annulée conservée",
          "Avoirs reliés à la facture d’origine",
          "Facture PDF avec votre logo et vos coordonnées",
        ],
        links: [
          { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions obligatoires d’une facture au Maroc" },
          { href: "/blog/ice-facture-maroc", label: "Où trouver l’ICE à mettre sur la facture" },
          { href: "/blog/numerotation-facture-maroc", label: "Numérotation des factures" },
          { href: "/blog/avoir-facture-maroc", label: "Corriger une facture par un avoir" },
        ],
      },
      {
        heading: "Gestion comptable intégrée : journaux dans ESSENTIEL, plan comptable CGNC dans PRO",
        paragraphs: [
          "Dans ESSENTIEL, chaque facture validée, chaque avoir et chaque règlement laisse une écriture dans le journal de vente, d’achat, de banque ou de caisse. Vous retrouvez la pièce et le montant au même endroit, sans les ressaisir dans un second outil. Ces journaux servent à suivre l’activité et à préparer l’échange avec votre comptable.",
          "Felexia PRO ajoute la comptabilité étendue : un plan comptable marocain organisé selon les classes du CGNC, le grand livre, la balance, le rapprochement bancaire et les prévisions de trésorerie. Une liasse de gestion — bilan, CPC et ESG — se prépare à partir des écritures, pour être relue. Ce n’est ni une liasse certifiée ni un dépôt fiscal.",
          "Felexia est un logiciel de gestion pour l’entreprise, pas un cabinet comptable. Les écritures, la liasse et les choix fiscaux se valident avec votre expert-comptable, qui garde son rôle ; le logiciel lui transmet des pièces mieux rangées.",
        ],
        links: [
          { href: "/logiciel-comptabilite-maroc", label: "Logiciel de comptabilité pour PME au Maroc" },
          { href: "/blog/journaux-comptables-pme-maroc", label: "Les journaux comptables d’une PME" },
        ],
      },
      {
        heading: "Déclaration de TVA et export SIMPL-TVA",
        paragraphs: [
          "La déclaration de TVA se prépare pour le mois ou le trimestre, selon la périodicité et le régime de l’entreprise, encaissement ou débits. Les montants viennent des factures de vente, des avoirs et des factures fournisseurs déjà enregistrés : vous ne recopiez pas vos ventes dans un tableau à part.",
          "Avant l’export, l’écran signale ce qui empêcherait un fichier exploitable : identifiant manquant, période incohérente, montant qui ne se recoupe pas. Vous corrigez la pièce, relancez le contrôle, puis téléchargez le relevé de déductions au format XML attendu par le téléservice SIMPL-TVA. Vous l’importez ensuite vous-même sur SIMPL, où vous validez le dépôt.",
          "La déclaration et l’export XML sont inclus dès ESSENTIEL, comme dans PRO. Le contrôle aide à préparer le relevé ; il ne choisit pas votre régime de TVA et ne remplace pas la relecture de votre conseil.",
        ],
        links: [
          { href: "/declaration-tva-maroc", label: "export XML SIMPL-TVA" },
          { href: "/blog/declaration-tva-export-simpl", label: "Tutoriel illustré de l’export SIMPL-TVA" },
          { href: "/blog/tva-maroc-pme", label: "La TVA au Maroc pour une PME" },
        ],
      },
      {
        heading: "Facture électronique : PDF, XML, émission et archivage",
        paragraphs: [
          "Depuis une facture ou un avoir client validé, vous générez le PDF et le fichier XML, puis vous émettez et archivez la version retenue. L’impression d’une pièce émise est servie depuis l’archive. L’administrateur de l’entreprise active la fonction dans Ventes → Facturation électronique → Configuration.",
          "Ce parcours est inclus dans ESSENTIEL et dans PRO. L’article 145-IX du code général des impôts pose le principe de la facture électronique, mais le décret d’application n’est pas publié : aucune date d’obligation ni aucun format officiel n’est annoncé ici. La transmission à la plateforme de l’administration et la signature électronique ne sont pas actives aujourd’hui ; les fonctions seront mises à jour à la publication des textes.",
        ],
        links: [
          { href: "/facturation-electronique-maroc", label: "Facture électronique au Maroc" },
          { href: "/blog/facture-electronique-pdf-xml", label: "PDF et XML d’une facture électronique" },
        ],
      },
      {
        heading: "Trésorerie, règlements et relances",
        paragraphs: [
          "Un encaissement, total ou partiel, se rattache à la facture et au compte bancaire ou à la caisse concerné. Le solde de la facture se met à jour et le mouvement apparaît dans la trésorerie. Les factures d’achat, leurs avoirs et les paiements fournisseurs suivent la même logique, pour voir ce qui reste à payer.",
          "La liste des factures impayées montre ce qui reste dû, client par client. Pour relancer, le guide dédié propose un calendrier et des modèles d’e-mail ou de WhatsApp à copier dans votre messagerie : le message part de chez vous, au moment que vous choisissez.",
          "Les comptes bancaires, les caisses et les transferts internes restent consultables en dirhams. Le rapprochement bancaire et les prévisions de trésorerie font partie de PRO.",
        ],
        links: [
          { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture impayée" },
          { href: "/blog/modes-paiement-facture-maroc", label: "Modes de paiement d’une facture" },
        ],
      },
      {
        heading: `ESSENTIEL ou PRO : ce que comprend chaque offre`,
        paragraphs: [
          `ESSENTIEL est affiché à ${monthly} MAD HT par mois, ou ${yearly} MAD HT par an ${ESSENTIEL_ANNUAL_OFFER_ACTIVE ? "(2 mois offerts)" : "sans remise"}, pour 1 entreprise, jusqu’à ${users} utilisateurs, ${documents} documents commerciaux par mois et ${storage} Go de stockage. PRO, l’ERP complet, est proposé uniquement sur devis, jusqu’à ${proUsers} utilisateurs et ${proStorage} Go ; aucun prix PRO n’est publié.`,
          "L’essai gratuit ouvre ESSENTIEL. Le stock, l’inventaire physique, les livraisons et la paie se demandent depuis la page PRO.",
        ],
        table: {
          caption: "Comparatif des offres ESSENTIEL et PRO",
          columns: ["Fonction", "ESSENTIEL", "PRO"],
          rows: [
            ["Prix", `${monthly} MAD HT/mois ou ${yearly} MAD HT/an`, "Sur devis"],
            ["Essai gratuit", `${DEFAULT_TRIAL_DURATION_LABEL}, sans carte bancaire`, "Pas d’essai public"],
            ["Utilisateurs", `Jusqu’à ${users}`, `Jusqu’à ${proUsers}`],
            ["Factures, avoirs, règlements, PDF avec ICE, IF et RC", "Inclus", "Inclus"],
            ["Factures d’achat et paiements fournisseurs", "Inclus", "Inclus"],
            ["Banque, caisse et mouvements", "Inclus", "Inclus, avec rapprochement et prévisions"],
            ["Journaux de vente, d’achat, de banque et de caisse", "Inclus", "Inclus"],
            ["Plan comptable CGNC, grand livre, balance, liasse de gestion", "—", "Inclus"],
            ["Déclaration de TVA et export XML SIMPL-TVA", "Inclus", "Inclus"],
            ["Facture électronique PDF/XML et archivage", "Inclus, après activation", "Inclus, après activation"],
            ["Devis, commandes et livraisons", "—", "Inclus"],
            ["Stock", "—", "Inclus"],
            ["RH et paie préparatoire", "—", "Inclus"],
          ],
        },
        links: [
          { href: "/pricing", label: "Tarifs ESSENTIEL et PRO" },
          { href: "/pro", label: "Périmètre de l’ERP PRO" },
        ],
        cta: true,
      },
      {
        heading: "Felexia, Excel ou logiciel installé : ce qui change",
        paragraphs: [
          "Beaucoup de PME commencent avec un modèle Excel ou un logiciel installé sur un poste. Les deux peuvent suffire au début ; la différence se voit quand les factures, les règlements et la TVA doivent se recouper chaque mois, ou quand plusieurs personnes travaillent sur les mêmes pièces.",
          "Si vous gardez Excel pour d’autres usages, vos clients et fournisseurs s’importent depuis un modèle CSV, avec un contrôle de l’ICE à l’aperçu. Dans l’autre sens, les listes s’exportent en CSV et chaque facture se télécharge en PDF.",
        ],
        table: {
          caption: "Felexia comparé à un tableur et à un logiciel installé",
          columns: ["Critère", "Tableur Excel", "Logiciel installé", "Felexia en ligne"],
          rows: [
            ["Numérotation", "Saisie à la main", "Selon le logiciel", "Compteur de l’entreprise, pièce annulée conservée"],
            ["ICE, IF et RC", "À recopier dans chaque modèle", "Selon le paramétrage", "Repris des paramètres et de la fiche client"],
            ["Règlements et solde", "Fichier ou onglet séparé", "Selon la version", "Règlement rattaché à la facture, solde visible"],
            ["TVA", "Totaux recalculés à la main", "Selon la version", "Déclaration préparée et export XML SIMPL-TVA"],
            ["Accès", "Le fichier, là où il est enregistré", "Le poste où il est installé", "Navigateur sur ordinateur, tablette ou téléphone"],
            ["Travail à plusieurs", "Versions du fichier à fusionner", "Licence par poste, selon l’éditeur", `Jusqu’à ${users} utilisateurs avec ESSENTIEL, droits par rôle`],
          ],
        },
        links: [
          { href: "/alternative-facture-excel-maroc", label: "alternative à Excel pour facturer au Maroc" },
          { href: "/blog/facture-excel-ou-logiciel-maroc", label: "Facturer sur Excel ou avec un logiciel" },
          { href: "/blog/modele-facture-maroc-ice", label: "Modèle de facture avec ICE" },
        ],
      },
      {
        heading: "Pour qui : PME, TPE et indépendants, partout au Maroc",
        paragraphs: [
          "ESSENTIEL vise les entreprises qui facturent chaque mois et veulent suivre leurs encaissements et leur TVA sans multiplier les fichiers : sociétés de services, agences, cabinets de conseil, commerçants, distributeurs, artisans et professions qui facturent des prestations.",
          "Les entreprises qui enchaînent livraisons, réceptions, stock multi-emplacements et inventaire physique — négoce, distribution, BTP ou atelier de production — trouvent ce circuit dans PRO, qui reprend tout ESSENTIEL.",
          "Felexia s’utilise dans le navigateur. Le même espace sert une PME à Casablanca, Rabat, Tanger, Marrakech, Agadir, Fès ou ailleurs au Maroc. Felexia n’a pas d’agence locale : l’aide passe par WhatsApp et par e-mail.",
        ],
        links: [
          { href: "/blog/logiciel-gestion-pme-maroc", label: "Choisir un logiciel de gestion pour PME" },
          { href: "/blog/choisir-entre-essentiel-et-pro", label: "Choisir entre ESSENTIEL et PRO" },
        ],
      },
      {
        heading: "Aperçu de l’application",
        paragraphs: [
          "Les captures ci-dessous viennent de l’application, sur une société de démonstration. Les noms, les numéros et les montants sont fictifs. Le tutoriel de la déclaration de TVA montre le parcours complet, écran par écran.",
        ],
        figures: [
          {
            src: "/images/guides/tva/tuto-tva-03-fiche-if-ice.webp",
            alt: "Fiche fournisseur Felexia où l’ICE et l’identifiant fiscal sont côte à côte, avec la mention requis pour déduire la TVA.",
            caption: "Fiche fournisseur : ICE et IF côte à côte. Numéros fictifs.",
            width: 1600,
            height: 1272,
          },
          {
            src: "/images/guides/tva/tuto-tva-07-detail-declaration.webp",
            alt: "Détail d’une déclaration de TVA Felexia, avec les totaux collectée, récupérable et due.",
            caption: "Déclaration de TVA : totaux collectée, récupérable et due. Montants fictifs.",
            width: 1600,
            height: 1585,
          },
        ],
        cta: true,
      },
    ],
    questions: [
      {
        question: "Quel est le meilleur logiciel de facturation pour une PME au Maroc ?",
        answer: `Celui qui couvre vos factures avec ICE, vos règlements et votre TVA sans ressaisie, à un prix connu d’avance. Felexia ESSENTIEL réunit factures, avoirs, règlements, journaux comptables et export SIMPL-TVA à ${monthly} MAD HT par mois. Le plus sûr est de le tester sur vos propres factures pendant l’essai gratuit de ${DEFAULT_TRIAL_DURATION_LABEL}.`,
      },
      {
        question: "Quel est le lien entre Felexia et la DGI ?",
        answer: "Felexia prépare vos documents et vos fichiers ; il ne les transmet pas à la DGI. Les factures portent les mentions que vous avez renseignées (ICE, IF, RC, numérotation continue), à relire au regard de l’article 145 du CGI. La déclaration de TVA s’exporte en XML et vous la déposez vous-même sur SIMPL. Le parcours de facture électronique est prêt, mais la connexion à la plateforme de la DGI et la signature électronique ne sont pas actives : elles dépendent des textes d’application.",
      },
      {
        question: "Felexia utilise-t-il le plan comptable marocain ?",
        answer: "Oui, dans PRO : le plan comptable suit les classes du CGNC, avec le grand livre, la balance et une liasse de gestion (bilan, CPC, ESG) préparée depuis les écritures, non certifiée. ESSENTIEL tient les journaux de vente, d’achat, de banque et de caisse.",
      },
      {
        question: "Combien coûte Felexia ?",
        answer: `ESSENTIEL coûte ${monthly} MAD HT par mois, ou ${yearly} MAD HT par an, pour 1 entreprise et jusqu’à ${users} utilisateurs. PRO est proposé uniquement sur devis, sans prix publié.`,
      },
      {
        question: "Felexia est-il prêt pour la facture électronique en 2026 ?",
        answer: "Le parcours PDF, XML, émission et archivage est disponible dans ESSENTIEL et dans PRO, après activation par l’administrateur. À ce jour, le décret d’application n’est pas publié : aucune date d’obligation ni aucun format officiel n’est fixé. La transmission et la signature ne sont pas actives ; les fonctions seront mises à jour à la publication des textes.",
      },
      {
        question: "Comment transmettre mes données à mon expert-comptable ?",
        answer: "Chaque facture se télécharge en PDF et plusieurs listes s’exportent en CSV. L’administrateur peut aussi préparer, dans Paramètres, une archive ZIP de l’entreprise : tiers, factures et lignes, règlements, articles et écritures. Un FEC préparatoire est disponible en comptabilité ; ce n’est pas une transmission officielle.",
      },
      {
        question: "L’essai gratuit demande-t-il une carte bancaire ?",
        answer: `Non. L’essai ESSENTIEL dure ${DEFAULT_TRIAL_DURATION_LABEL}, sans carte bancaire. À la fin, l’espace passe en consultation : vos données restent lisibles, et créer ou modifier des opérations demande un abonnement actif.`,
      },
      {
        question: "Où sont hébergées mes données ?",
        answer: "Le site est servi par Vercel. Les données de l’entreprise sont dans une base PostgreSQL Supabase, en région eu-west-1 (Irlande, Union européenne) : elles ne sont pas hébergées au Maroc. L’accès passe par le compte, le rôle et des règles par entreprise, et les communications sont chiffrées en transit.",
      },
      {
        question: "Le stock et l’inventaire sont-ils dans ESSENTIEL ?",
        answer: "Non. Le stock multi-emplacements, l’inventaire physique, les livraisons et la préparation de paie sont dans PRO. ESSENTIEL établit les factures, les avoirs et les règlements.",
      },
    ],
    cta: {
      label: `Essai gratuit ${DEFAULT_TRIAL_DURATION_LABEL}`,
      href: "/login?mode=register",
      facts: `${monthly} MAD HT/mois · Sans carte bancaire`,
      note: "La création du compte ouvre ensuite la confirmation de votre entreprise.",
      bandTitle: "Essayez ESSENTIEL sur vos propres factures",
      bandText: `${DEFAULT_TRIAL_DURATION_LABEL} gratuits, sans carte bancaire. Ensuite ${monthly} MAD HT par mois, ou ${yearly} MAD HT par an.`,
    },
    related: [
      { href: "/essentiel", label: "Détail de l’offre ESSENTIEL" },
      { href: "/logiciel-comptabilite-maroc", label: "Logiciel de comptabilité" },
      { href: "/declaration-tva-maroc", label: "Déclaration de TVA et export SIMPL-TVA" },
      { href: "/facturation-electronique-maroc", label: "Facture électronique au Maroc" },
      { href: "/logiciel-gestion-stock-maroc", label: "Gestion de stock avec PRO" },
      { href: "/blog/facture-auto-entrepreneur-maroc", label: "Facture d’auto-entrepreneur" },
      { href: "/blog/retenue-source-auto-entrepreneur-plf-2027", label: "Retenue à la source des auto-entrepreneurs" },
      { href: "/pricing", label: "Tarifs ESSENTIEL et PRO" },
    ],
  },
  {
    kind: "landing",
    path: "/facturation-electronique-maroc",
    title: "Facture électronique au Maroc | Felexia",
    description: "Facture électronique au Maroc : parcours PDF, XML, émission et archivage déjà complet, inclus ESSENTIEL et PRO. Connexion DGI et signature non activées.",
    eyebrow: "Facture électronique · Maroc",
    h1: "Facture électronique au Maroc : un parcours déjà complet",
    introduction: "Le parcours de facture électronique de Felexia est complet : génération PDF et XML, émission et archivage des factures et avoirs clients déjà validés. Il est inclus dans ESSENTIEL et dans PRO. Il n’attend plus que l’entrée en vigueur de la loi sur la facture électronique au Maroc.",
    publishedAt: "2026-11-03",
    sections: [
      {
        heading: "Ce que Felexia fait déjà : PDF, XML, émission et archivage",
        paragraphs: [
          "Depuis les factures et avoirs clients validés, vous générez les documents PDF et XML, puis vous émettez et archivez la version retenue. L’impression d’une pièce émise est servie depuis l’archive.",
          "Votre administrateur active la fonction depuis Ventes → Facturation électronique → Configuration. L’activation est propre à l’entreprise : Felexia ne l’ouvre pas en masse pour toutes les sociétés.",
        ],
        points: [
          "Génération PDF et XML",
          "Émission et archivage de la version retenue",
          "Téléchargements distincts",
          "Activation explicite par l’administrateur",
        ],
      },
      {
        heading: "Un parcours complet, prêt pour la loi",
        paragraphs: [
          "Le parcours de facture électronique de Felexia est complet : génération PDF et XML, émission, archivage de la version retenue et téléchargements. Il n’attend plus que l’entrée en vigueur de la loi sur la facture électronique au Maroc.",
          "Dès que la loi s’appliquera et que la plateforme officielle de la DGI sera ouverte, Felexia activera la connexion et la signature requises. D’ici là, Felexia ne transmet ni facture ni déclaration à l’administration.",
          "L’article 145-IX inscrit le principe d’une facture électronique. Le décret d’application n’est pas publié : aucun seuil, aucune date d’obligation et aucun format officiel ne sont annoncés ici. Le détail sourcé est dans l’état des lieux.",
        ],
      },
      {
        heading: "Inclus dans ESSENTIEL et dans PRO",
        paragraphs: [
          `${billingFacts} La facturation électronique documentaire est incluse dans les deux offres, y compris pendant l’essai ESSENTIEL une fois la fonction activée par l’administrateur.`,
          "Le logiciel de facturation du quotidien — clients, factures, avoirs et règlements — est décrit à part, ainsi que le périmètre stock de l’ERP PRO.",
        ],
      },
    ],
    questions: [
      {
        question: "Faut-il l’offre PRO pour la facture électronique ?",
        answer: "Non. La génération PDF/XML, l’émission et l’archivage sont inclus dans ESSENTIEL et dans PRO, après activation par l’administrateur de l’entreprise.",
      },
      {
        question: "Les fichiers sont-ils transmis à la DGI ?",
        answer: "Pas encore. Le parcours est complet ; la connexion et la signature seront activées lorsque la loi s’appliquera et que la plateforme officielle de la DGI sera ouverte.",
      },
      {
        question: "Qui active la fonction ?",
        answer: "L’administrateur de l’entreprise, depuis Ventes → Facturation électronique → Configuration. Chaque entreprise l’active pour elle-même ; elle n’est pas activée d’office.",
      },
      {
        question: "Que devient une facture déjà émise ?",
        answer: "La version émise est archivée. Son impression est servie depuis cette archive, distincte des essais de génération.",
      },
    ],
    cta: {
      label: "Découvrir ESSENTIEL",
      href: "/essentiel",
      note: `Essai de ${DEFAULT_TRIAL_DURATION_LABEL} sans carte bancaire, puis ${monthly} HT MAD par mois.`,
    },
    related: [
      { href: "/blog/facturation-electronique-maroc-etat-des-lieux", label: "Où en est la facture électronique" },
      { href: "/blog/facture-electronique-pdf-xml", label: "PDF et XML d’une facture" },
      { href: "/blog/facture-electronique-questions-editeur-logiciel", label: "5 questions à poser à l’éditeur" },
      { href: "/blog/declaration-tva-export-simpl", label: "Déclaration de TVA et export SIMPL-TVA" },
      { href: "/logiciel-facturation-maroc", label: "Logiciel de facturation au Maroc" },
      { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions obligatoires d’une facture" },
      { href: "/pricing", label: "Voir les tarifs" },
      { href: "/blog/choisir-entre-essentiel-et-pro", label: "ESSENTIEL ou PRO" },
      { href: "/pro", label: "Périmètre de l’ERP PRO" },
    ],
  },
  {
    kind: "landing",
    path: "/declaration-tva-maroc",
    title: "Export XML SIMPL-TVA : logiciel Maroc | Felexia",
    description: "Préparez l’export XML SIMPL-TVA, contrôlez identifiants et période, puis déposez le fichier vous-même sur SIMPL. Inclus dans ESSENTIEL, essai 15 jours.",
    eyebrow: "Export XML SIMPL-TVA · Maroc",
    h1: "Export XML SIMPL-TVA et déclaration de TVA au Maroc",
    introduction: "Felexia prépare la déclaration de TVA et le relevé XML SIMPL-TVA à partir des factures déjà enregistrées. Vous téléchargez le fichier, puis vous le déposez vous-même sur SIMPL. Aucune déclaration n’est transmise à la DGI.",
    publishedAt: "2026-11-19",
    sections: [
      {
        heading: "Préparer la période, mensuelle ou trimestrielle",
        paragraphs: [
          "Vous ouvrez une déclaration pour le mois ou le trimestre concerné. Les montants viennent des factures de vente, des avoirs et des factures fournisseurs déjà saisies, avec le régime et la périodicité de l’entreprise.",
          "Le même espace sert une PME à Casablanca, Rabat, Marrakech ou ailleurs au Maroc. Felexia n’a pas d’agence locale : la déclaration se prépare en ligne, puis le dépôt se fait sur le portail de la DGI.",
        ],
      },
      {
        heading: "Contrôler les anomalies avant l’export",
        paragraphs: [
          "Avant de produire le XML, l’écran signale ce qui empêcherait un fichier exploitable : identifiant manquant, période incohérente, montant qui ne se recoupe pas. Vous corrigez la pièce, puis vous relancez le contrôle.",
          "Ce contrôle aide à préparer le relevé. Il ne garantit pas l’acceptation du fichier par SIMPL, et il ne choisit pas le régime de TVA à votre place.",
        ],
      },
      {
        heading: "Télécharger le relevé XML et le déposer sur SIMPL",
        paragraphs: [
          "L’export SIMPL-TVA est le relevé de déductions au format XML attendu pour le téléservice. Vous le téléchargez depuis la déclaration, puis vous l’importez vous-même sur SIMPL, en mode EDI, avant de valider le dépôt.",
          "Felexia génère le fichier. Il ne se connecte pas à SIMPL, ne signe pas le dépôt et n’envoie rien à l’administration. Le pas à pas illustré est dans le tutoriel, avec des données fictives.",
        ],
      },
      {
        heading: "Inclus dès ESSENTIEL",
        paragraphs: [
          `${billingFacts} La déclaration de TVA et l’export XML sont dans ESSENTIEL comme dans PRO. Le stock, l’inventaire physique et la paie restent dans PRO.`,
          "Les fonctions fiscales sont préparatoires. Elles ne remplacent pas votre expert-comptable ni votre conseil fiscal.",
        ],
      },
    ],
    questions: [
      {
        question: "Le logiciel prépare-t-il l’export XML SIMPL-TVA ?",
        answer: "Oui. Felexia rassemble les factures de vente, les avoirs et les factures fournisseurs de la période, puis il produit le relevé de déductions au format XML. Vous téléchargez ce fichier depuis la déclaration. Le logiciel ne choisit pas votre régime à votre place.",
      },
      {
        question: "Qui dépose le fichier sur SIMPL ?",
        answer: "L’entreprise, ou son conseil, dépose le fichier elle-même sur le téléservice SIMPL. Felexia ne se connecte pas au portail, ne signe pas le dépôt et n’envoie rien à l’administration. Le dépôt n’est terminé que lorsque vous le validez sur SIMPL.",
      },
      {
        question: "L’export XML est-il inclus dans ESSENTIEL ?",
        answer: `Oui. La préparation de la déclaration et l’export XML SIMPL-TVA sont inclus dans ESSENTIEL, comme dans PRO. L’essai de ${DEFAULT_TRIAL_DURATION_LABEL} ouvre ESSENTIEL et ne demande pas de carte bancaire. Le dépôt sur SIMPL reste le vôtre, y compris pendant l’essai.`,
      },
      {
        question: "Quels contrôles ont lieu avant l’export ?",
        answer: "Avant le téléchargement, l’écran signale un identifiant manquant, une période qui n’est pas un mois ou un trimestre civil, ou un montant qui ne se recoupe pas. Vous corrigez la pièce, puis vous relancez le contrôle. Ce contrôle prépare un fichier exploitable. Il ne garantit pas que SIMPL acceptera le dépôt.",
      },
      {
        question: "La déclaration est-elle mensuelle ou trimestrielle ?",
        answer: "Vous ouvrez la déclaration selon la périodicité de l’entreprise : le mois civil, ou le trimestre civil. Felexia reprend le régime que vous avez indiqué, encaissement ou débits. Il n’impose ni l’un ni l’autre. Le choix se confirme avec votre conseil.",
      },
    ],
    cta: {
      label: "Essayer gratuitement",
      href: "/login?mode=register",
      note: `Essai ESSENTIEL de ${DEFAULT_TRIAL_DURATION_LABEL}, sans carte bancaire. Le dépôt SIMPL n’est pas inclus.`,
    },
    related: [
      { href: "/blog/declaration-tva-export-simpl", label: "Tutoriel export SIMPL-TVA" },
      { href: "/blog/tva-maroc-pme", label: "TVA au Maroc pour une PME" },
      { href: "/logiciel-comptabilite-maroc", label: "Logiciel de comptabilité" },
      { href: "/essentiel", label: "Offre ESSENTIEL" },
      { href: "/pricing", label: "tarifs ESSENTIEL, essai 15 jours" },
    ],
  },
  {
    kind: "landing",
    path: "/logiciel-comptabilite-maroc",
    title: "Logiciel de comptabilité au Maroc | Felexia",
    description: `Logiciel de comptabilité pour PME au Maroc : journaux, trésorerie et déclaration TVA (export XML SIMPL-TVA). Inclus dans ESSENTIEL à ${monthly} MAD HT/mois.`,
    eyebrow: "Comptabilité · Maroc",
    h1: "Logiciel de comptabilité pour PME au Maroc",
    introduction: "Felexia tient les journaux de vos ventes, de vos achats et de votre trésorerie, puis prépare la déclaration de TVA. C’est un outil de gestion pour l’entreprise, pas un logiciel de cabinet. Votre expert-comptable reste celui qui valide les écritures.",
    publishedAt: "2026-11-19",
    sections: [
      {
        heading: "Journaux de ventes, d’achats et de trésorerie",
        paragraphs: [
          "Dans ESSENTIEL, une facture validée, un avoir ou un règlement laisse une écriture dans le journal de vente, d’achat, de banque ou de caisse. Vous retrouvez la pièce et le montant au même endroit, en dirhams.",
          "Ces journaux servent à suivre l’activité et à préparer l’échange avec votre comptable. Ils ne constituent pas une comptabilité certifiée.",
        ],
        links: [
          { href: "/logiciel-facturation-maroc", label: "Facturation et gestion comptable au même endroit" },
        ],
      },
      {
        heading: "Déclaration de TVA et export SIMPL-TVA",
        paragraphs: [
          "La déclaration de TVA et l’export XML du relevé de déductions sont dans le même socle. Vous contrôlez la période, vous téléchargez le fichier, et vous le déposez vous-même sur SIMPL.",
          "Felexia n’envoie ni la déclaration ni les factures à la DGI. La connexion officielle et la signature électronique ne sont pas activées.",
        ],
        links: [
          { href: "/declaration-tva-maroc", label: "export XML SIMPL-TVA" },
        ],
      },
      {
        heading: "Ce que PRO ajoute, et ce que votre conseil valide",
        paragraphs: [
          "PRO, sur devis, ajoute le plan comptable, le grand livre, la balance, le rapprochement bancaire et les prévisions de trésorerie. Une liasse de gestion — bilan, CPC, ESG — peut être préparée à partir des écritures. Ce n’est pas une liasse certifiée et ce n’est pas un dépôt fiscal.",
          "Les taux, le rattachement des comptes et la liasse se relisent avec votre expert-comptable. Felexia prépare des états. Il ne se substitue pas à cette validation.",
        ],
      },
    ],
    questions: [
      {
        question: "La comptabilité de base est-elle dans ESSENTIEL ?",
        answer: `Oui. Les journaux, les écritures liées aux factures et aux règlements, et la déclaration de TVA avec l’export SIMPL-TVA sont dans ESSENTIEL, à ${monthly} HT MAD par mois. Le plan comptable, le grand livre et la balance sont dans PRO.`,
      },
      {
        question: "Felexia remplace-t-il l’expert-comptable ?",
        answer: "Non. Le logiciel aide à rassembler les pièces et à préparer des états. La validation comptable et fiscale reste celle de votre conseil.",
      },
      {
        question: "Felexia dépose-t-il la liasse ?",
        answer: "Non. PRO peut préparer une liasse de gestion à partir des écritures, pour la relire. Elle n’est ni certifiée ni transmise à l’administration.",
      },
      {
        question: "Où commence-t-on ?",
        answer: `Par l’essai ESSENTIEL de ${DEFAULT_TRIAL_DURATION_LABEL}, sans carte bancaire, si vous facturez et suivez les journaux. Le plan comptable et le grand livre se demandent avec PRO, sur devis.`,
      },
    ],
    cta: {
      label: "Essayer gratuitement",
      href: "/login?mode=register",
      note: `Journaux et déclaration TVA dans ESSENTIEL. PRO, pour le grand livre et la balance, est sur devis.`,
    },
    related: [
      { href: "/declaration-tva-maroc", label: "Déclaration de TVA et SIMPL" },
      { href: "/blog/tva-maroc-pme", label: "TVA au Maroc pour une PME" },
      { href: "/essentiel", label: "Offre ESSENTIEL" },
      { href: "/pro", label: "Comptabilité étendue dans PRO" },
      { href: "/pricing", label: "tarifs ESSENTIEL, essai 15 jours" },
    ],
  },
  {
    kind: "landing",
    path: "/logiciel-paie-maroc",
    title: "Logiciel de paie CNSS au Maroc | Felexia",
    description: "Logiciel de paie pour PME au Maroc : bulletins, CNSS, AMO et IR, dans Felexia PRO. Les dépôts Damancom et SIMPL restent effectués par l’entreprise.",
    eyebrow: "Paie · Maroc",
    h1: "Logiciel de paie pour PME au Maroc",
    introduction: "Felexia PRO prépare les dossiers du personnel et les bulletins. La CNSS, l’AMO et l’IR se calculent dans cet espace pour être relus. Les dépôts Damancom et SIMPL restent faits par l’entreprise. PRO est sur devis.",
    publishedAt: "2026-11-19",
    sections: [
      {
        heading: "Dossiers, périodes et bulletins",
        paragraphs: [
          "Vous enregistrez les salariés et leurs contrats, puis vous ouvrez une période de paie. Le bulletin préparatoire reprend le salaire de base. Un bulletin plus complet peut ajouter les primes, l’ancienneté, les heures supplémentaires, les indemnités et les avances du mois.",
          "Le bulletin se consulte et s’imprime. Il reste une préparation : la validation finale et le paiement ne sont pas un cycle de paie clos à votre place.",
        ],
      },
      {
        heading: "CNSS, AMO et IR, sans dépôt Damancom",
        paragraphs: [
          "L’écran CNSS / AMO liste les éléments déclarables et signale un numéro CNSS qui n’a pas 9 chiffres. Vous pouvez télécharger un bordereau de salaires préparatoire, au format texte. Ce fichier n’est pas un dépôt Damancom.",
          "L’IR du salaire est estimé à partir des paramètres enregistrés. Un état 9421 préparatoire cumule la base imposable et l’IR retenu sur l’année. Ce n’est pas le dépôt EDI officiel.",
        ],
      },
      {
        heading: "Ce qui reste hors du logiciel",
        paragraphs: [
          "Felexia ne télé-déclare pas la CNSS, ne génère pas le fichier Damancom officiel et ne verse rien à l’administration. Les congés, les présences et les notes de frais ne forment pas, à eux seuls, un circuit d’approbation complet.",
          "Les barèmes et les montants se valident avec votre conseil social et votre expert-comptable. La paie est dans PRO, pas dans ESSENTIEL.",
        ],
      },
    ],
    questions: [
      {
        question: "La paie est-elle dans ESSENTIEL ?",
        answer: "Non. Les dossiers du personnel, les bulletins, la CNSS, l’AMO et l’IR préparatoires sont dans Felexia PRO, sur devis. ESSENTIEL couvre la facturation, les journaux et la déclaration de TVA.",
      },
      {
        question: "Felexia dépose-t-il la CNSS sur Damancom ?",
        answer: "Non. Le bordereau téléchargé est préparatoire. Le dépôt Damancom, comme le dépôt SIMPL de la TVA, est fait par l’entreprise.",
      },
      {
        question: "Le bulletin est-il un bulletin officiel ?",
        answer: "C’est le bulletin préparé dans Felexia, à partir des éléments saisis. Il ne remplace pas la validation de votre conseil, ni une déclaration sociale déjà déposée.",
      },
      {
        question: "Comment demander PRO ?",
        answer: "Depuis la page PRO, remplissez le formulaire de démo ou de devis : il arrive directement à notre équipe. Indiquez le nombre de salariés et ce que vous voulez préparer.",
      },
    ],
    cta: {
      label: "Voir Felexia PRO",
      href: "/pro",
      note: "PRO est sur devis. Aucun prix de paie n’est affiché en ligne.",
    },
    related: [
      { href: "/pro", label: "Périmètre de l’ERP PRO" },
      { href: "/blog/erp-maroc-pme", label: "ERP pour une PME au Maroc" },
      { href: "/essentiel", label: "Ce qui est déjà dans ESSENTIEL" },
      { href: "/pricing", label: "tarifs ESSENTIEL, essai 15 jours" },
    ],
  },
  {
    kind: "landing",
    path: "/logiciel-gestion-stock-maroc",
    title: "Logiciel de gestion de stock Maroc | Felexia",
    description: "Logiciel de gestion de stock au Maroc : mouvements, réceptions et livraisons, reliés aux ventes et aux achats. Fonction de Felexia PRO, sur devis.",
    eyebrow: "Stock · Maroc",
    h1: "Logiciel de gestion de stock pour PME au Maroc",
    introduction: "Felexia PRO relie les quantités aux documents : commande fournisseur, réception, commande client, livraison et retour. ESSENTIEL facture et encaisse, sans suivi d’emplacements. Le stock se prépare sur devis.",
    publishedAt: "2026-11-19",
    sections: [
      {
        heading: "Emplacements, entrées, sorties et transferts",
        paragraphs: [
          "Vous retrouvez les articles suivis, leur quantité et les emplacements. Une entrée, une sortie, un transfert ou un ajustement laisse un mouvement daté. L’historique sert à expliquer pourquoi une quantité a changé.",
          "Un transfert déplace la marchandise d’un emplacement à un autre. Il ne la fait pas sortir de l’entreprise. Une alerte signale les articles passés sous leur seuil.",
        ],
      },
      {
        heading: "Réceptions fournisseurs et livraisons clients",
        paragraphs: [
          "Côté achats, la commande fournisseur puis la réception disent ce qui est arrivé. La facture fournisseur, elle, dit ce qui est dû : les deux pièces ne se remplacent pas. Côté ventes, la commande puis la livraison ou le retour suivent les quantités sorties.",
          "La facture de vente et le règlement restent le socle ESSENTIEL, inclus dans PRO. Le stock nommé ici est celui de PRO.",
        ],
      },
      {
        heading: "Inventaire physique, sans valorisation imposée",
        paragraphs: [
          "Une session d’inventaire physique permet de compter un emplacement, puis de valider l’écart. Elle n’invente pas une méthode comptable et ne remplace pas l’avis de votre expert-comptable sur la valorisation.",
          "Felexia n’est pas une caisse de magasin. Il n’y a pas de point de vente boutique ou restaurant dans ce parcours.",
        ],
      },
    ],
    questions: [
      {
        question: "Le stock est-il dans ESSENTIEL ?",
        answer: "Non. Les emplacements, les mouvements, les réceptions et les livraisons sont dans Felexia PRO, sur devis. ESSENTIEL couvre les factures, les règlements, les journaux et la déclaration de TVA.",
      },
      {
        question: "Une réception tient-elle lieu de facture ?",
        answer: "Non. La réception suit la marchandise liée à la commande. La facture fournisseur et le paiement suivent le montant dû.",
      },
      {
        question: "Puis-je faire un inventaire ?",
        answer: "Oui, dans PRO : une session compte un emplacement et enregistre l’écart. Ce comptage ne vaut pas une valorisation comptable validée.",
      },
      {
        question: "Comment voir le détail ?",
        answer: "L’article Gestion de stock au Maroc reprend le circuit, avec un exemple fictif. La mise en place se demande sur la page PRO.",
      },
    ],
    cta: {
      label: "Demander un devis PRO",
      href: "/pro",
      note: "Le formulaire de la page PRO arrive directement à notre équipe. PRO est proposé sur devis.",
    },
    related: [
      { href: "/blog/gestion-de-stock-au-maroc", label: "Gestion de stock au Maroc" },
      { href: "/logiciel-gestion-stock-maroc", label: "Commandes, livraisons et stock" },
      { href: "/pro", label: "ERP PRO" },
      { href: "/blog/erp-maroc-pme", label: "ERP pour une PME" },
      { href: "/essentiel", label: "Facturer sans stock, avec ESSENTIEL" },
    ],
  },
  {
    kind: "landing",
    path: "/logiciel-devis-facture-maroc",
    title: "Logiciel devis et facture ICE Maroc | Felexia",
    description: "Devis puis facture avec l’ICE du client, pour une PME au Maroc. La facture est dans ESSENTIEL, le devis dans PRO. Essai 15 jours sans carte.",
    eyebrow: "Devis et factures · ICE",
    h1: "Logiciel de devis et de factures avec ICE, pour PME au Maroc",
    introduction: "Felexia sert à préparer un devis, puis la facture qui reprend l’ICE du client et la TVA que vous avez saisie. La facture, les avoirs et les règlements sont dans ESSENTIEL. Le devis est dans PRO, sur devis. Le stock et la paie sont décrits à part, sur la page PRO.",
    publishedAt: "2026-11-19",
    sections: [
      {
        heading: "Un devis qui porte l’ICE du client",
        paragraphs: [
          "Dans PRO, le devis décrit la proposition : client, lignes, quantités, prix hors taxe et taux de TVA saisi. L’ICE enregistré sur la fiche client peut figurer sur le document, avec les coordonnées de votre entreprise. Le devis n’est pas une facture : il n’entre pas dans la série des numéros et il ne se dépose pas.",
          "Le stock, les emplacements et la paie ne font pas partie de ce parcours. Ils se consultent sur la page PRO, qui reprend aussi les commandes et les livraisons.",
        ],
        links: [
          { href: "/pro", label: "stock et paie dans l’ERP PRO" },
          { href: "/blog/modele-devis-maroc", label: "Modèle de devis au Maroc" },
        ],
      },
      {
        heading: "La facture : ICE, TVA et mentions à relire",
        paragraphs: [
          "ESSENTIEL établit la facture de vente. Le PDF reprend l’ICE de l’entreprise et celui du client lorsqu’il est sur la fiche, l’IF et le RC s’ils sont renseignés, puis le HT, la TVA et le TTC. L’ICE est contrôlé sur 15 chiffres à la saisie.",
          "L’article 145 du code général des impôts liste les mentions d’une facture. Felexia place sur le document les informations que vous avez saisies. La relecture, et le choix des taux, restent les vôtres, avec votre conseil. Un avoir corrige une facture déjà émise sans réutiliser son numéro.",
        ],
        links: [
          { href: "/logiciel-facturation-maroc", label: "logiciel de facturation DGI au Maroc" },
          { href: "/blog/ice-facture-maroc", label: "Où trouver l’ICE et le mettre sur la facture" },
          { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions exigées sur une facture" },
        ],
      },
      {
        heading: "Du devis accepté à la facture",
        paragraphs: [
          "La facture reprend ce qui a été accepté, puis livré ou exécuté, pas forcément chaque ligne du premier devis. Elle prend le numéro suivant de la série des factures. Le numéro du devis ne devient pas un numéro de facture.",
          `${billingFacts} L’essai ouvre ESSENTIEL. Il ne donne pas le module de devis, qui se demande avec PRO.`,
        ],
        links: [
          { href: "/blog/devis-bon-commande-livraison-facture-maroc", label: "Du devis à la facture" },
          { href: "/alternative-facture-excel-maroc", label: "alternative à Excel pour facturer au Maroc" },
        ],
        cta: true,
      },
    ],
    questions: [
      {
        question: "Le devis est-il dans ESSENTIEL ?",
        answer: "Non. Le devis est dans PRO, sur devis. ESSENTIEL établit les factures, les avoirs et les règlements, avec l’ICE saisi sur les fiches. L’essai gratuit ouvre ESSENTIEL, pas le module de devis.",
      },
      {
        question: "L’ICE du client apparaît-il sur le devis et sur la facture ?",
        answer: "Oui, lorsqu’il est enregistré sur la fiche et qu’il compte 15 chiffres. Le PDF reprend aussi l’ICE de votre entreprise. Felexia ne vérifie pas ce numéro auprès de l’administration.",
      },
      {
        question: "Le numéro du devis devient-il le numéro de la facture ?",
        answer: "Non. La facture prend le numéro suivant de sa propre série. Une pièce déjà émise se corrige par un avoir, sans réutiliser le numéro d’origine.",
      },
      {
        question: "Où voir le stock et la paie ?",
        answer: "Sur la page PRO. Le stock, les livraisons et la préparation de paie ne sont pas le sujet de cette page. PRO est proposé sur devis, sans prix publié.",
      },
    ],
    cta: {
      label: `Essai gratuit ${DEFAULT_TRIAL_DURATION_LABEL}`,
      href: "/login?mode=register",
      facts: `${monthly} MAD HT/mois · Sans carte bancaire`,
      note: "L’essai ouvre ESSENTIEL : factures avec ICE. Le devis se demande avec PRO.",
      bandTitle: "Essayez les factures avec l’ICE",
      bandText: `${DEFAULT_TRIAL_DURATION_LABEL} gratuits, sans carte bancaire. Le devis est dans PRO, sur devis.`,
    },
    related: [
      { href: "/logiciel-facturation-maroc", label: "logiciel de facturation DGI au Maroc" },
      { href: "/pro", label: "stock et paie dans l’ERP PRO" },
      { href: "/blog/modele-devis-maroc", label: "Modèle de devis au Maroc" },
      { href: "/alternative-facture-excel-maroc", label: "alternative à Excel pour facturer au Maroc" },
      { href: "/pricing", label: "tarifs ESSENTIEL, essai 15 jours" },
    ],
  },
  {
    kind: "landing",
    path: "/alternative-facture-excel-maroc",
    title: "Alternative à Excel pour facturer au Maroc | Felexia",
    description: "Comparez Excel et un logiciel sur les mentions, la numérotation, l’ICE, la TVA, l’export XML SIMPL-TVA et les relances. Essai 15 jours sans carte.",
    eyebrow: "Facturer · Excel ou logiciel",
    h1: "Alternative à Excel pour facturer au Maroc",
    introduction: "Un classeur peut suffire les premiers mois. La différence se voit quand les mentions, les numéros, l’ICE, la TVA et les relances doivent se retrouver d’un mois sur l’autre. Cette page pose des critères. Elle ne classe pas les outils et elle ne cite aucun volume de clients.",
    publishedAt: "2026-12-06",
    sections: [
      {
        heading: "Mentions demandées sur une facture",
        paragraphs: [
          "L’article 145 du code général des impôts liste ce qu’une facture doit porter. Dans Felexia, le PDF reprend les informations que vous avez saisies : identité de l’entreprise, ICE, IF et RC s’ils sont renseignés, lignes, HT, TVA et TTC. Un modèle Excel n’impose aucune de ces cases.",
          "La relecture reste la vôtre. Le logiciel ne décide pas qu’une pièce est prête à être déposée, et il ne la transmet pas à l’administration.",
        ],
        links: [
          { href: "/logiciel-facturation-maroc", label: "logiciel de facturation DGI au Maroc" },
          { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions exigées sur une facture" },
        ],
      },
      {
        heading: "Numérotation continue",
        paragraphs: [
          "Felexia attribue le numéro suivant avec le compteur de l’entreprise. Une pièce annulée garde son numéro. La suivante ne reprend pas un trou laissé à la main.",
          "Dans un tableur, le numéro se saisit. Deux personnes qui enregistrent le même jour peuvent écrire le même numéro, ou en sauter un, sans que le fichier le signale.",
        ],
        links: [
          { href: "/blog/numerotation-facture-maroc", label: "Numérotation des factures" },
        ],
      },
      {
        heading: "ICE du client",
        paragraphs: [
          "L’ICE saisi sur la fiche client, contrôlé sur 15 chiffres, est repris sur la facture. Un numéro trop court ou trop long est refusé dès la saisie. Felexia ne vérifie pas ce numéro auprès de l’administration.",
          "Dans un classeur, l’ICE se recopie sur chaque modèle. Rien n’empêche d’oublier la case du client, ou de coller l’identifiant fiscal à sa place.",
        ],
        links: [
          { href: "/blog/ice-facture-maroc", label: "Où trouver l’ICE et le mettre sur la facture" },
          { href: "/logiciel-devis-facture-maroc", label: "logiciel de devis et facture avec ICE" },
        ],
      },
      {
        heading: "TVA et export XML SIMPL-TVA",
        paragraphs: [
          "Chaque ligne porte le taux que vous avez choisi. La facture distingue le HT, la TVA et le TTC. La déclaration se prépare à partir des factures, des avoirs et des factures fournisseurs déjà enregistrés, pour le mois ou le trimestre.",
          "Vous téléchargez le relevé XML, puis vous le déposez vous-même sur SIMPL. Un tableur ne produit pas ce fichier. Felexia non plus ne le dépose pas à votre place.",
        ],
        links: [
          { href: "/declaration-tva-maroc", label: "export XML SIMPL-TVA" },
        ],
      },
      {
        heading: "Relances des factures encore dues",
        paragraphs: [
          "La liste des factures montre ce qui reste à encaisser, client par client, après un règlement total ou partiel rattaché à la pièce. Vous voyez le solde sans ouvrir un second onglet.",
          "Pour relancer, vous reprenez ce solde dans un message que vous envoyez depuis votre messagerie, au moment que vous choisissez. Felexia ne contacte pas le client à votre place. Le guide de relance propose un calendrier et des modèles à copier.",
        ],
        links: [
          { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture encore due" },
        ],
        cta: true,
      },
    ],
    questions: [
      {
        question: "Excel peut-il porter les mentions d’une facture ?",
        answer: "Oui, si vous les saisissez dans le modèle. Rien dans le tableur ne les exige. Felexia reprend sur le PDF les informations déjà enregistrées : identité, ICE, montants de TVA. La liste de l’article 145 se relit avec votre conseil.",
      },
      {
        question: "Que devient la numérotation ?",
        answer: "Le compteur de l’entreprise donne le numéro suivant, et une pièce annulée conserve le sien. Dans Excel, le numéro reste une cellule. Deux fichiers peuvent diverger sans que personne ne le voie au moment de l’enregistrement.",
      },
      {
        question: "L’ICE du client est-il repris ?",
        answer: "Oui, lorsqu’il est sur la fiche et qu’il compte 15 chiffres. Un ICE de 14 ou de 16 chiffres est refusé à la saisie. Felexia ne contrôle pas le numéro auprès de l’administration.",
      },
      {
        question: "Peut-on préparer l’export XML SIMPL-TVA ?",
        answer: "Oui, dans ESSENTIEL comme dans PRO. Le fichier se télécharge après les contrôles de la période. Vous l’importez ensuite vous-même sur SIMPL. Ni Excel ni Felexia ne valident le dépôt à votre place.",
      },
      {
        question: "Les relances partent-elles toutes seules ?",
        answer: `Non. Vous voyez les factures encore dues, puis vous envoyez le message. L’essai ESSENTIEL dure ${DEFAULT_TRIAL_DURATION_LABEL} et ne demande pas de carte bancaire. Aucun classement d’outils n’est publié sur cette page.`,
      },
    ],
    cta: {
      label: `Essai gratuit ${DEFAULT_TRIAL_DURATION_LABEL}`,
      href: "/login?mode=register",
      facts: `${monthly} MAD HT/mois · Sans carte bancaire`,
      note: "15 jours pour facturer sur vos pièces, sans carte bancaire.",
      bandTitle: "Essayez la facturation hors du tableur",
      bandText: `Essai ESSENTIEL de ${DEFAULT_TRIAL_DURATION_LABEL}, sans carte bancaire. Ensuite ${monthly} MAD HT par mois, ou ${yearly} MAD HT par an.`,
    },
    related: [
      { href: "/logiciel-facturation-maroc", label: "logiciel de facturation DGI au Maroc" },
      { href: "/declaration-tva-maroc", label: "export XML SIMPL-TVA" },
      { href: "/logiciel-devis-facture-maroc", label: "logiciel de devis et facture avec ICE" },
      { href: "/blog/facture-excel-ou-logiciel-maroc", label: "Excel ou un logiciel de facturation" },
      { href: "/pricing", label: "tarifs ESSENTIEL, essai 15 jours" },
    ],
  },
];

export const GUIDES: readonly PublicGuide[] = [...LANDING_GUIDES];

export function getGuide(path: PublicGuide["path"]): PublicGuide {
  const guide = GUIDES.find((item) => item.path === path);
  if (!guide) throw new Error("Missing public guide: " + path);
  return guide;
}
