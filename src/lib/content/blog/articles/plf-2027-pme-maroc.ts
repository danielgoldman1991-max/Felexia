import { publicOfferCopy } from "@/lib/content/blog/offers";
import { h2, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "29/12/2026";

const article: BlogArticle = {
  slug: "plf-2027-pme-maroc",
  path: "/blog/plf-2027-pme-maroc",
  title: "PLF 2027 : projet d’octobre, loi publiée | Felexia",
  description: "Projet de loi de finances 2027 du 23 octobre : ce qu’il prévoyait pour les PME, et ce que la loi publiée a modifié, dont l’avance d’importation.",
  h1: "Projet de loi de finances 2027 : ce que le texte d’octobre prévoyait",
  category: "tva-fiscalite",
  publishedAt: "2026-11-10",
  updatedAt: "2026-12-29",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  cover: {
    webp: "/images/blog/blog-plf-2027-pme-maroc.webp",
    avif: "/images/blog/blog-plf-2027-pme-maroc.avif",
    alt: "Illustration d’une balance portant un pourcentage, d’un calendrier vierge et d’une pile de pièces, en bleu et or.",
    width: 1600,
    height: 900,
  },
  essentials: [
    "Cette page décrit le projet n° 60-26 tel qu’il était daté du 23 octobre 2026. Ce n’est plus le texte applicable.",
    "Le projet écrivait une avance de 5 % à l’importation, pendant soixante mois, avec une attestation de moins de six mois. La loi publiée fixe 3 %, vingt-quatre mois et quatre-vingt-dix jours.",
    "Le projet ne listait ni l’article 117-IV ni l’article 145-IX. La loi publiée les modifie, au 1er janvier 2027.",
    "La loi définitive, ses dates et ses articles sont dans le guide de la loi publiée. Cette page reste un historique du projet.",
  ],
  introduction: [
    "Le ministère date le corps du projet et la note de présentation du 23 octobre 2026. Quatre mesures visaient alors une partie des PME : restitution de TVA, dépôt bancaire, avance à l’importation, TVA sur la marge. Le vote du 7 décembre a modifié une partie de ces écrits.",
    "La loi promulguée est dans ",
    { href: "/blog/loi-finances-2027-apres-le-vote", label: "le guide de la loi de finances 2027 publiée" },
    ". Ici : le projet d’octobre, et seulement les écarts utiles avec le Bulletin officiel n° 7568 bis.",
  ],
  blocks: [
    h2("projet", "Ce que le projet du 23 octobre écrivait"),
    p("Le document s’intitule « Projet de loi de finances n° 60-26 pour l’année budgétaire 2027 ». L’article 7-I listait les articles du CGI à modifier au 1er janvier 2027. L’article 145 n’y figurait pas. L’article 117-IV non plus. Quatre mesures concernaient une partie des PME."),
    {
      type: "table",
      caption: "Projet du 23 octobre 2026 — mesures alors proposées, pas encore une loi",
      columns: ["Mesure", "Ce que le projet écrivait", "Date proposée"],
      rows: [
        ["Restitution de TVA retenue", "Art. 240 : excédent des art. 117-IV et V restitué sur demande après le trimestre. L’art. 103-6° serait abrogé.", "1er janvier 2027"],
        ["Dépôt bancaire", "Art. 11-II et 106-II : le dépôt ajouté aux modes de paiement, à côté du virement.", "1er janvier 2027"],
        ["Avance à l’import", "Art. 170-I et 173-IV : 5 % de la valeur en douane, soixante mois, attestation de moins de six mois.", "1er juillet 2027"],
        ["TVA sur la marge", "Art. 90-5°, 96-13° et 125 sexies : option des marchands de biens immeubles bâtis.", "Ventes dès le 1er juillet 2027"],
      ],
    },
    h2("ecarts", "Ce que la loi publiée a changé"),
    p("La loi n° 60-26, Bulletin officiel n° 7568 bis du 11 décembre 2026, conserve plusieurs intentions du projet et en change les chiffres. Le tableau ne reprend que les écarts lus dans les deux textes. Le détail applicable est dans le guide de la loi publiée."),
    {
      type: "table",
      caption: "Projet du 23 octobre et loi publiée au Bulletin officiel n° 7568 bis",
      columns: ["Point", "Projet d’octobre", "Loi publiée"],
      rows: [
        ["Avance à l’importation", "5 %, soixante mois, attestation de six mois", "3 %, vingt-quatre mois, attestation de 90 jours, pages 2017 et 2018"],
        ["Dispense des 50 millions", "Absente du projet lu", "Pendant vingt-quatre mois, avec attestation"],
        ["Restitution de l’article 240", "Demande après le trimestre", "Après le mois ou le trimestre, délai d’un an, restitution sous 30 jours"],
        ["Article 117-IV", "Absent de la liste de l’article 7-I", "Attestation de moins de 90 jours, page 2015"],
        ["Article 145-IX", "Absent de la liste de l’article 7-I", "Faculté d’utiliser un système de facturation électronique, page 2016"],
        ["Dépôt bancaire et marge", "Déjà écrits dans le projet", "Conservés, marge au 1er juillet 2027"],
      ],
    },
    p("L’avance de 3 % est confirmée par les articles 170-I-B et 173-IV. L’article 7-IV-15 l’applique aux importations à compter du 1er juillet 2027. Le guide dédié est ",
      { href: "/blog/avance-3-pourcent-importation-lf-2027-maroc", label: "l’avance de 3 % à l’importation" },
      "."),
    h2("lire", "Comment lire cette page aujourd’hui"),
    p("Ne changez pas une facture, une paie ou une déclaration sur la foi du projet d’octobre. Les 5 %, les soixante mois et l’attestation de six mois du projet ne sont pas la règle publiée. Les mentions de facture restent celles de l’article 145. Le ",
      { href: "/blog/modele-facture-maroc-ice", label: "modèle de facture avec ICE" },
      " décrit le CGI en vigueur."),
    p("Pour la loi définitive, ouvrez ",
      { href: "/blog/loi-finances-2027-apres-le-vote", label: "Loi de finances 2027 : mesures fiscales publiées pour les PME" },
      ". Cette page-ci ne reprend pas le barème, la paie, ni le calendrier 2027."),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le projet d’octobre sert à comprendre d’où viennent certains articles. Le Bulletin officiel n° 7568 bis prime. La retenue, le dépôt, l’avance et la marge se jugent sur le dossier, pas sur le texte d’octobre.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        `ESSENTIEL enregistre les factures, les avoirs, les règlements et les journaux, à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an. L’essai de ${offer.trial}, sans carte bancaire, ne calcule ni l’avance d’importation ni la marge. `,
        { href: "/logiciel-facturation-maroc", label: "Le logiciel de facturation" },
        " décrit le quotidien : PDF et XML. Cela ne signifie pas une connexion officielle à la DGI.",
      ]],
    },
  ],
  questions: [
    {
      question: "Le projet de loi de finances 2027 est-il encore le texte à suivre ?",
      answer: "Non. Cette page décrit le projet du 23 octobre 2026. La loi n° 60-26 a été promulguée le 10 décembre et publiée au Bulletin officiel n° 7568 bis du 11 décembre 2026. Le texte applicable est celui de la loi publiée.",
    },
    {
      question: "L’avance à l’importation est-elle restée à 5 % ?",
      answer: "Non. Le projet écrivait 5 %, soixante mois et une attestation de moins de six mois. La loi publiée fixe 3 %, vingt-quatre mois et une attestation de moins de quatre-vingt-dix jours, pour les importations à compter du 1er juillet 2027.",
    },
    {
      question: "Le projet parlait-il déjà de facture électronique ?",
      answer: "L’article 145 n’était pas dans la liste de l’article 7-I du projet lu. La loi publiée modifie l’article 145-IX : les contribuables visés peuvent utiliser un système de facturation électronique, selon des modalités réglementaires.",
    },
    {
      question: "Où lire la loi définitive ?",
      answer: "Dans le guide « Loi de finances 2027 : mesures fiscales publiées pour les PME ». Cette page-ci reste un historique du projet et des écarts avec le texte voté.",
    },
    {
      question: "Felexia applique-t-il les mesures du projet d’octobre ?",
      answer: "Non. ESSENTIEL enregistre les factures, les règlements et les journaux. Il ne calcule ni l’avance de 5 % du projet, ni l’avance de 3 % de la loi, et ne transmet rien à l’administration.",
    },
  ],
  cta: {
    label: `Essayer Felexia ${offer.trial}, sans carte bancaire`,
    href: "/login?mode=register",
    note: offer.offerPitch,
  },
  related: [
    { href: "/blog/loi-finances-2027-apres-le-vote", label: "Loi de finances 2027 publiée" },
    { href: "/blog/avance-3-pourcent-importation-lf-2027-maroc", label: "Avance de 3 % à l’importation" },
    { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions obligatoires d’une facture" },
    { href: "/blog/modele-facture-maroc-ice", label: "Modèle de facture avec ICE" },
    { href: "/logiciel-facturation-maroc", label: "Logiciel de facturation au Maroc" },
  ],
  sources: [
    { label: "Ministère de l’Économie et des Finances — corps du projet de loi de finances 2027, daté du 23 octobre 2026. Articles 7-I, 11-II, 90-5°, 96-13°, 103-6°, 106-II, 170-I, 173-IV et 240. Avance de 5 %, soixante mois, attestation de six mois.", href: "https://www.finances.gov.ma/Publication/db/2027/corps-PLF2027-fr.pdf", consulted },
    { label: "Ministère de l’Économie et des Finances — note de présentation du projet de loi de finances 2027, datée du 23 octobre 2026.", href: "https://www.finances.gov.ma/Publication/db/2027/Note-presentation_Fr.pdf", consulted },
    { label: "Ministère de l’Économie et des Finances — page Publications, qui liste encore le corps du projet et, séparément, le corps de la loi de finances 2027.", href: "https://www.finances.gov.ma/fr/pages/publications.aspx", consulted },
    { label: "Secrétariat général du gouvernement — Bulletin officiel n° 7568 bis du 11 décembre 2026, édition de traduction officielle. Articles 117-IV, 145-IX, 170-I-B, 173-IV et 240, pages 2015 à 2021.", href: "https://www.sgg.gov.ma/BO/FR/2873/2026/BO_7568-bis_Fr.pdf", consulted },
    { label: "Chambre des représentants — communiqué du 8 décembre 2026 : adoption en deuxième lecture, le 7 décembre 2026, du projet n° 60-26.", href: "https://www.chambredesrepresentants.ma/fr/AdoptionL2PLF2027", consulted },
    { label: "Felexia — page Tarifs, pour le prix ESSENTIEL et la durée d’essai.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Cette page décrit le projet du 23 octobre 2026. La loi publiée prime. Mis à jour le 29 décembre 2026.",
};

export default article;
