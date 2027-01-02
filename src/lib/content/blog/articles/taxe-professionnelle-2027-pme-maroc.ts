import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "02/01/2027";

const article: BlogArticle = {
  slug: "taxe-professionnelle-2027-pme-maroc",
  path: "/blog/taxe-professionnelle-2027-pme-maroc",
  title: "Taxe professionnelle 2027 : guide PME | Felexia",
  description: "Taxe professionnelle 2027 : redevables, valeur locative, taux, exonération de cinq ans, déclaration au 31 janvier et numéro TP sur les factures.",
  h1: "Taxe professionnelle en 2027 : qui paie, quelle base, et quelles déclarations en janvier",
  category: "tva-fiscalite",
  publishedAt: "2027-01-02",
  updatedAt: "2027-01-02",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-taxe-professionnelle-2027-pme-maroc.webp",
    avif: "/images/blog/blog-taxe-professionnelle-2027-pme-maroc.avif",
    alt: "Déclaration des éléments de la taxe professionnelle et locaux d’une PME, en bleu et menthe Felexia",
    width: 1600,
    height: 900,
  },
  essentials: [
    "La loi n° 47-06 soumet à la taxe professionnelle toute personne qui exerce au Maroc une activité professionnelle, sous réserve des exonérations de l’article 6.",
    "La base est la valeur locative. Pour les établissements industriels et les autres activités, elle ne peut être inférieure à 3 % du prix de revient des terrains, constructions, agencements, matériel et outillages.",
    "Les taux lus sont 10 %, 20 % et 30 %, selon la classe de la nomenclature. Une activité nouvellement créée est exonérée cinq ans, hors les exclusions de l’article 6-II-1°.",
    "La déclaration des éléments imposables, ou de leurs modifications, se dépose au plus tard le 31 janvier de l’année suivante. Le 31 janvier 2027 est un dimanche. Felexia imprime le numéro s’il est saisi. Il ne calcule pas la taxe.",
  ],
  introduction: [
    "Le 2 janvier 2027, la taxe de l’année se lit sur les faits du mois de janvier. Pour une PME, trois questions suffisent : suis-je redevable, quelle valeur locative, et une déclaration tombe-t-elle avant la fin du mois ?",
    "Le numéro de taxe professionnelle sur la facture est déjà décrit dans ",
    { href: "/blog/mentions-obligatoires-facture-maroc", label: "le guide des mentions" },
    ". Ici : le redevable, la base, les taux, l’exonération de cinq ans, les déclarations de janvier, le paiement et ce que Felexia imprime.",
  ],
  blocks: [
    h2("textes", "Les textes lus le 2 janvier 2027"),
    p("La loi n° 47-06, modifiée par la loi n° 07-20, a été lue dans le recueil 2025 de la Direction générale des collectivités territoriales. La loi n° 14-25, Bulletin officiel n° 7418 du 3 juillet 2025, confie cette taxe aux services de la Direction générale des impôts et le recouvrement à ses receveurs. Elle ne réécrit ni les taux, ni la valeur locative, ni le 31 janvier."),
    p("Le portail tax.gov.ma a répondu 503 le 2 janvier 2027. La page de la Direction générale des impôts sur la taxe professionnelle n’a donc pas été rouverte ce jour-là. L’accueil du Secrétariat général du gouvernement affiche encore le Bulletin du 14 décembre 2026. Le recueil et le Bulletin n° 7418 priment."),
    h2("qui", "Qui est redevable"),
    p("L’article 5 assujettit toute personne physique ou morale, marocaine ou étrangère, qui exerce au Maroc une activité professionnelle. Les fonds sans personnalité morale, gérés par un organisme public ou privé, sont imposés au nom de cet organisme. Les activités sont classées dans la nomenclature annexée à la loi."),
    p("L’article 6-I-A-25° exonère les personnes physiques dont le revenu professionnel n’est déterminé ni au résultat net réel, ni au résultat net simplifié, ni au régime de l’auto-entrepreneur. Une société n’entre pas dans ce 25°. Les autres exonérations se lisent sur le dossier."),
    h2("base", "La valeur locative, pas le chiffre d’affaires"),
    p("L’article 7 établit la taxe sur la valeur locative annuelle brute, normale et actuelle des magasins, usines, ateliers, dépôts et de tous locaux servant à l’activité. Cette valeur se détermine par baux, par comparaison, ou par appréciation directe."),
    p("Pour les établissements industriels et les autres activités, la taxe porte sur l’établissement muni de ses moyens matériels, y compris les biens loués ou acquis en crédit-bail. La valeur locative ne peut être inférieure à 3 % du prix de revient des terrains, constructions, agencements, matériel et outillages. Pour un crédit-bail, le prix de revient est celui du contrat initial, même après la levée d’option."),
    p("Plusieurs activités dans un même local suivent le taux de l’activité principale. Plusieurs redevables dans un même local sont imposés séparément, au prorata de la partie occupée. Les hôtels ont des coefficients propres, de 2 % à 1 %, selon le prix de revient. Une PME de services ne reprend pas ces coefficients."),
    {
      type: "table",
      caption: "Base et taux lus dans la loi n° 47-06",
      columns: ["Élément", "Règle lue", "À ne pas faire"],
      rows: [
        ["Base", "Valeur locative, plancher de 3 % du prix de revient", "Prendre le chiffre d’affaires comme base"],
        ["Classe 3", "10 % de la valeur locative", "Appliquer 30 % sans lire la nomenclature"],
        ["Classe 2", "20 %", "Choisir la classe sur le seul nom commercial"],
        ["Classe 1", "30 %", "Oublier que la classe suit l’activité"],
      ],
    },
    h2("taux", "Taux, année entière, et exonération de cinq ans"),
    p("L’article 9 fixe 10 % pour la classe 3, 20 % pour la classe 2 et 30 % pour la classe 1. Le droit minimum du même article vise les redevables de l’article 10-I-2°-b, pas toute société. Une taxe inférieure à 200 dirhams n’est pas émise."),
    p("L’article 8 établit la taxe au lieu des locaux, pour l’année entière, d’après les faits de janvier. Une activité commencée après janvier, et les extensions neuves, n’entrent qu’au 1er janvier qui suit la fin des cinq ans. Une réduction après janvier compte l’année suivante. Un matériel d’occasion acquis après janvier n’est imposable qu’au 1er janvier suivant."),
    p("L’article 6-II-1° exonère une activité nouvellement créée pendant cinq ans à compter de l’année du début. Le changement d’exploitant et le transfert ne sont pas une création. La même durée couvre les investissements neufs. Sont exclus les établissements d’entreprises sans siège au Maroc attributaires de marchés, le crédit, Bank Al-Maghrib, la Caisse de dépôt et de gestion, les assurances hors intermédiaires, et les agences immobilières."),
    h2("janvier", "Les déclarations dont le délai écrit est le 31 janvier"),
    p("L’article 12 demande l’inscription au rôle dans les trente jours du début d’activité. Ce délai n’est pas le 31 janvier. L’article 13 vise les redevables qui tiennent une comptabilité. Ils déclarent, par établissement, terrains, constructions, agencements, matériel et outillages, avec la date d’acquisition, de mise en service ou d’installation, le lieu et le prix de revient, au plus tard le 31 janvier de l’année qui suit le début d’activité."),
    p("Les mêmes redevables déclarent les modifications qui augmentent ou réduisent les éléments imposables, au plus tard le 31 janvier de l’année qui suit la modification. Une modification faite en 2026 se déclare donc au plus tard le 31 janvier 2027. Ce n’est pas une déclaration annuelle de chiffre d’affaires. Les articles lus ne fixent pas, pour la taxe professionnelle, une déclaration de chiffre d’affaires au mois de janvier."),
    p("L’article 15 demande, en cas de chômage partiel ou total, une déclaration au plus tard le 31 janvier de l’année suivante. L’article 16 donne quarante-cinq jours pour une cession, une cessation, un transfert ou un changement de forme juridique, et trois mois aux ayants droit en cas de décès. L’article 17 organise un recensement annuel. Le redevable y indique l’activité, son importance, les locaux et la valeur locative."),
    p("Le 31 janvier 2027 est un dimanche. L’article 174 reporte au premier jour ouvrable qui suit un délai qui expire un jour férié ou chômé légal. Le jour retenu se confirme auprès du service local. Les déclarations se remettent contre récépissé au service du siège, du principal établissement ou du domicile fiscal."),
    {
      type: "table",
      caption: "Délais écrits pour la taxe professionnelle",
      columns: ["Obligation", "Article", "Délai lu"],
      rows: [
        ["Inscription au rôle", "12", "30 jours après le début d’activité"],
        ["Éléments imposables, début d’activité", "13", "31 janvier de l’année suivante"],
        ["Modifications des éléments", "13", "31 janvier de l’année suivante"],
        ["Chômage d’établissement", "15", "31 janvier de l’année suivante"],
        ["Cession, cessation, transfert", "16", "45 jours"],
      ],
    },
    h2("paiement", "Rôle, avis, et paiement"),
    p("L’article 10 établit la taxe par voie de rôle. Le paiement par anticipation vise notamment ceux qui le demandent par écrit, et les redevables sans local qui acquittent le droit minimum. Depuis la loi n° 14-25, le receveur de l’administration fiscale recouvre la taxe professionnelle."),
    p("L’article 130 dit que l’avis d’imposition mentionne le montant, la date de mise en recouvrement et la date d’exigibilité. Les textes lus ne fixent pas un jour unique de paiement pour toutes les sociétés. L’avis reçu prime. L’article 147 applique 10 %, puis 5 % le premier mois et 0,50 % par mois ou fraction de mois, aux versements spontanés hors délai. Pour le recouvrement d’un rôle, la majoration est de 0,50 % par mois, à compter du premier jour du mois qui suit l’émission."),
    h2("penalites", "Les majorations de déclaration"),
    p("L’article 140 sanctionne le défaut d’inscription dans le délai : 15 % de la taxe due ou qui aurait été due, sans descendre sous 500 dirhams. L’article 141 vise le défaut, le retard, ou la déclaration insuffisante des éléments imposables : imposition d’après les éléments de l’administration, et majoration de 15 %. L’article 142 vise le défaut d’affichage du numéro dans l’établissement, après un délai de régularisation de trente jours : 15 % de la taxe de l’année de constatation. L’article 143 fait perdre le dégrèvement de chômage si la déclaration de l’article 15 n’est pas produite."),
    h2("facture", "Le numéro de taxe professionnelle sur la facture"),
    p("L’article 145-III-2° du Code général des impôts demande, sur la facture, le numéro d’identification fiscale et le numéro d’article d’imposition à la taxe professionnelle. Ce numéro n’est ni l’ICE, ni l’identifiant fiscal. L’article 14 de la loi n° 47-06 demande aussi d’afficher le numéro dans chaque établissement. Le détail des mentions est dans ",
      { href: "/blog/mentions-obligatoires-facture-maroc", label: "le guide des mentions obligatoires" },
      "."),
    h2("felexia", "Ce que Felexia imprime, et ce qu’il ne calcule pas"),
    p("Felexia ne calcule pas la valeur locative et ne dépose pas la déclaration. La fiche société a une case Patente. Si le numéro est saisi, les documents l’impriment sous la mention TP, avec l’IF et l’ICE. Un numéro absent n’apparaît pas."),
    p("PRO tient la classe 2 du plan comptable. Felexia n’a pas de registre qui prépare la déclaration des éléments imposables. Prix de revient, date et lieu d’affectation se tiennent avec le comptable."),
    {
      type: "checklist",
      title: "Avant le 31 janvier 2027",
      items: [
        "L’activité a-t-elle commencé en 2026, ou des éléments imposables ont-ils changé en 2026 ?",
        "La liste par établissement indique le prix de revient, la date et le lieu d’affectation.",
        "L’exonération de cinq ans, et ses exclusions, sont relues sur la date de début.",
        "La classe de la nomenclature est celle de l’activité, pas un taux choisi au hasard.",
        "Le numéro de taxe professionnelle est saisi dans la fiche société, puis relu sur une facture.",
        "L’avis de paiement, s’il est déjà reçu, porte ses propres dates d’exigibilité.",
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Croire que toute PME dépose chaque année une déclaration de chiffre d’affaires pour cette taxe."],
      ["Oublier la déclaration de modification au 31 janvier de l’année suivante."],
      ["Prendre 3 % du prix de revient pour le taux de la taxe, alors que c’est le plancher de la valeur locative."],
      ["Appliquer le droit minimum à toute société, alors que l’article 9-II vise l’article 10-I-2°-b."],
      ["Laisser la case Patente vide, puis chercher le numéro sur la facture."],
    ]),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "La classe, la valeur locative, le plancher de 3 %, l’exonération de cinq ans et le point de savoir si une modification de 2026 doit être déclarée se jugent sur le dossier. Cette page cite les textes. Elle ne liquide aucune taxe.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        "Le numéro saisi dans la fiche société s’imprime sur les documents. La déclaration, le rôle et le paiement restent ceux de l’entreprise.",
      ]],
    },
  ],
  questions: [
    {
      question: "Une PME doit-elle déclarer son chiffre d’affaires pour la taxe professionnelle en janvier ?",
      answer: "Les articles 12 à 16 lus ne prévoient pas une déclaration de chiffre d’affaires. L’article 13 demande les éléments imposables, ou leurs modifications, au plus tard le 31 janvier de l’année suivante.",
    },
    {
      question: "Le 31 janvier 2027 est-il le délai de la déclaration des éléments imposables ?",
      answer: "L’article 13 écrit le 31 janvier de l’année qui suit le début d’activité ou la modification. Le 31 janvier 2027 est un dimanche. L’article 174 reporte au premier jour ouvrable un délai qui expire un jour férié ou chômé légal.",
    },
    {
      question: "Quels sont les taux de la taxe professionnelle ?",
      answer: "L’article 9 fixe 10 % pour la classe 3, 20 % pour la classe 2 et 30 % pour la classe 1, sur la valeur locative. La classe suit la nomenclature annexée à la loi.",
    },
    {
      question: "Une nouvelle entreprise est-elle exonérée ?",
      answer: "L’article 6-II-1° exonère une activité nouvellement créée pendant cinq ans à compter de l’année du début. Le changement d’exploitant et le transfert ne sont pas une création. Certaines activités sont exclues.",
    },
    {
      question: "Felexia calcule-t-il la taxe professionnelle ?",
      answer: "Non. Il imprime le numéro s’il est saisi dans la fiche société. La base, le taux, la déclaration et le paiement restent ceux de l’entreprise.",
    },
  ],
  cta: {
    label: `Essayer Felexia ${offer.trial}, sans carte bancaire`,
    href: "/login?mode=register",
    note: offer.offerPitch,
  },
  related: [
    { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions obligatoires de la facture" },
    { href: "/blog/ice-facture-maroc", label: "ICE sur la facture" },
    { href: "/blog/calendrier-fiscal-2027-pme-maroc", label: "Calendrier fiscal 2027" },
    { href: "/blog/taux-is-2027-declaration-resultat-2026-maroc", label: "Taux d’IS et résultat 2026" },
    { href: "/blog/modele-facture-maroc-ice", label: "Modèle de facture" },
  ],
  sources: [
    { label: "Direction générale des collectivités territoriales — Fiscalité des collectivités territoriales, 2025. Loi n° 47-06 telle que modifiée par la loi n° 07-20. Articles 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 130, 140, 141, 142, 143, 147 et 174.", href: "https://pnct.swct2.ma/sites/default/files/pnct/2025-05/Fiscalit%C3%A9%20des%20CTs%20VF%2019%2012%202024.pdf", consulted },
    { label: "Secrétariat général du gouvernement — Bulletin officiel n° 7418 du 3 juillet 2025, édition de traduction officielle. Loi n° 14-25 : articles 167 et 167 bis, administration et recouvrement de la taxe professionnelle.", href: "https://www.sgg.gov.ma/BO/FR/2873/2025/BO_7418_Fr.pdf", consulted },
    { label: "Secrétariat général du gouvernement — page d’accueil consultée le 2 janvier 2027. Dernier Bulletin officiel affiché : 14 décembre 2026.", href: "https://www.sgg.gov.ma/Accueil.aspx", consulted },
    { label: "Ministère de l’Économie et des Finances — Code général des impôts, édition 2026. Article 145-III-2° : identifiant fiscal et numéro d’article d’imposition à la taxe professionnelle.", href: "https://www.finances.gov.ma/Publication/dgi/2025/CGI-2026-FR.pdf", consulted },
    { label: "Direction générale des impôts — page Taxe professionnelle, interrogée le 2 janvier 2027. Réponse 503. La page n’a pas été rouverte ce jour-là.", href: "https://www.tax.gov.ma/wps/portal/DGI/Vos-impots-procedures/Taxe-professionnelle", consulted },
    { label: "Felexia — fiche société, case Patente, et impression du numéro TP sur les documents.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. La loi n° 47-06, le Bulletin officiel et le Code général des impôts priment. Mis à jour le 02/01/2027.",
};

export default article;
