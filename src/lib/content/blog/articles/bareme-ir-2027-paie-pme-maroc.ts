import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "20/12/2026";

const article: BlogArticle = {
  slug: "bareme-ir-2027-paie-pme-maroc",
  path: "/blog/bareme-ir-2027-paie-pme-maroc",
  title: "Barème IR 2027 au Maroc : paie et RH PME | Felexia",
  description: "Barème IR 2027 au Maroc (LF n° 60-26, BO n° 7568 bis) : tranches, frais professionnels à 45 %, charges de famille, stage à 8 000 DH et paie PME.",
  h1: "Barème IR 2027 au Maroc : préparer la paie de votre PME dès janvier",
  category: "tva-fiscalite",
  publishedAt: "2026-12-20",
  updatedAt: "2026-12-20",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-bareme-ir-2027-paie-pme-maroc.webp",
    avif: "/images/blog/blog-bareme-ir-2027-paie-pme-maroc.avif",
    alt: "Illustration du barème progressif IR 2027 et d'un bulletin de paie PME au Maroc, en bleu Felexia et vert menthe",
    width: 1600,
    height: 900,
  },
  essentials: [
    "En 2027, l’article 247-XXXXVII exonère le revenu net imposable jusqu’à 60 000 dirhams. L’édition 2026 du Code écrit encore 40 000. La paie de janvier suit le Bulletin officiel.",
    "Les frais professionnels de l’article 59-I passent à 45 %, plafond 35 000 dirhams par an, pour les salariés hors catégorie maritime. Le paragraphe des taux spéciaux est abrogé.",
    "La réduction pour charge de famille passe à 700 dirhams par personne, plafond 4 200. L’indemnité de stage exonérée monte à 8 000 dirhams bruts par mois, pour les contrats conclus à compter du 1er janvier 2027.",
    "Le Bulletin publie un barème annuel. Il ne publie pas de barème mensuel. Les taux CNSS et AMO ne sont pas repris ici : ils n’ont pas été lus sur un texte de la Caisse.",
  ],
  introduction: [
    "La paie de janvier 2027 ne peut plus appliquer le barème de 2026. La tranche exonérée, les frais professionnels et les charges de famille changent. Le net du salarié bouge. Le brut, lui, ne change pas du seul fait de ce barème.",
    "Le calendrier des dépôts est dans ",
    { href: "/blog/calendrier-fiscal-2027-pme-maroc", label: "le guide du 19 décembre" },
    ". Ici : ce que la loi de finances écrit pour l’impôt sur le revenu salarial, et ce qu’un bulletin ne doit pas inventer.",
  ],
  blocks: [
    h2("texte", "Le texte lu le 20 décembre 2026"),
    p("Le fichier du ministère, Bulletin officiel n° 7568 bis du 11 décembre 2026, édition arabe, 102 pages, a été ouvert. La page 9530 porte le dahir n° 1-26-95 du 10 décembre 2026, qui promulgue la loi de finances n° 60-26. Le 20 décembre, l’accueil du Secrétariat général du gouvernement affiche encore le Bulletin du 3 décembre 2026. Le fichier du ministère prime s’il contredit ce guide."),
    p("L’article 7-IV sépare les dates. Les frais professionnels de l’article 59-I et la réduction de l’article 74-I s’appliquent aux revenus acquis à compter du 1er janvier 2027. Le barème définitif de l’article 73-I, lui, est reporté au 1er janvier 2031. Pour 2027 à 2030, c’est le tableau transitoire de l’article 247-XXXXVII qui s’applique. L’indemnité de stage de l’article 57-16° vaut pour les contrats conclus à compter du 1er janvier 2027."),
    h2("bareme", "Le barème annuel de 2027"),
    p("L’article 247-XXXXVII fixe, du 1er janvier au 31 décembre 2027, cinq tranches de revenu net imposable annuel. Jusqu’à 60 000 dirhams : exonéré. De 60 001 à 80 000 : 10 %. De 80 001 à 100 000 : 20 %. De 100 001 à 180 000 : 34 %. Au-delà de 180 000 : 37 %. L’édition 2026 du Code, article 73-I, exonérait jusqu’à 40 000, puis appliquait 10 %, 20 %, 30 %, 34 % et 37 %."),
    p("Le Bulletin ne publie pas de « somme à déduire ». On peut la calculer pour que l’impôt reste continu d’une tranche à l’autre : 0, puis 6 000, 14 000, 28 000 et 33 400 dirhams. Ce sont des résultats de calcul, pas une ligne du Bulletin. L’impôt d’un revenu de 80 000 dirhams vaut 80 000 × 10 % − 6 000, soit 2 000 dirhams."),
    {
      type: "table",
      caption: "Barème annuel 2027, article 247-XXXXVII",
      columns: ["Revenu net imposable", "Taux", "Somme à déduire, calculée"],
      rows: [
        ["Jusqu’à 60 000 DH", "0 %", "0 DH"],
        ["60 001 à 80 000 DH", "10 %", "6 000 DH"],
        ["80 001 à 100 000 DH", "20 %", "14 000 DH"],
        ["100 001 à 180 000 DH", "34 %", "28 000 DH"],
        ["Au-delà de 180 000 DH", "37 %", "33 400 DH"],
      ],
    },
    h2("suite", "Ce qui vient après 2027"),
    p("Le même article donne les tableaux de 2028, 2029 et 2030. La tranche exonérée reste à 60 000 dirhams. Les taux du haut du barème baissent d’année en année. À compter du 1er janvier 2031, l’article 73-I publié fixe l’exonération jusqu’à 60 000, 10 % jusqu’à 150 000, 20 % jusqu’à 500 000, et 30 % au-delà. Le taux de 37 % n’est plus dans ce barème définitif. Une paie de 2027 n’applique pas encore le tableau de 2031."),
    h2("frais", "Frais professionnels, famille, stage"),
    p("L’article 59-I, tel que publié, fixe 45 % pour les personnes qui ne relèvent pas de la catégorie professionnelle du paragraphe C, sans que la déduction dépasse 35 000 dirhams. Le paragraphe B est abrogé. En 2026, l’édition du Code prévoyait 35 % jusqu’à 78 000 dirhams de revenu brut annuel imposable, et 25 % au-delà, avec le même plafond de 35 000, plus des taux propres à certaines professions. Le paragraphe C, personnel navigant de la marine marchande et de la pêche, n’est pas réécrit dans l’extrait lu. Une paie ordinaire de PME n’est pas cette catégorie. Le conseil confirme le cas."),
    p("Le plafond de 35 000 dirhams par an correspond à 2 916,67 dirhams par mois si l’on divise par douze. Le Bulletin écrit le plafond annuel. Il n’écrit pas le montant mensuel."),
    p("L’article 74-I déduit 700 dirhams par personne à charge, sans que le total dépasse 4 200 dirhams. Six personnes atteignent ce plafond. L’édition 2026 écrivait 600 et 3 600. Les personnes à charge restent celles de l’article 74-II, dont le conjoint et les enfants, sous les conditions de revenu que cet article pose."),
    p("L’article 57-16° exonère l’indemnité mensuelle de stage dans la limite de 8 000 dirhams. L’édition 2026 écrivait 6 000. La mesure vaut pour les contrats conclus à compter du 1er janvier 2027. Les autres conditions de l’article, inscription et durée, se relisent sur le texte. Au-delà du plafond, l’édition 2026 faisait perdre l’exonération à l’entreprise et au stagiaire. Ce guide ne suppose pas que cette phrase a disparu."),
    h2("assiette", "Le revenu net imposable n’est pas le salaire brut"),
    p("Pour les salaires, le revenu net imposable s’obtient en retirant du brut les éléments exonérés de l’article 57 et les déductions de l’article 59. Les cotisations salariales de retraite et de sécurité sociale font partie des éléments que l’article 59 permet de déduire, dans les conditions qu’il fixe. Un salaire brut de 10 000 dirhams par mois n’est donc pas, à lui seul, un revenu net imposable de 120 000 dirhams. L’exonération à 60 000 porte sur ce revenu net, pas sur le net à payer."),
    p("L’article 156 fait retenir l’impôt par l’employeur, sur chaque paiement. L’article 174-I fait verser les retenues d’un mois dans le mois qui suit. L’impôt retenu sur la paie de janvier 2027 se verse donc dans février 2027. Le Bulletin ne publie pas de barème mensuel. Diviser les bornes annuelles par douze donne 5 000, 6 666,67, 8 333,33 et 15 000 dirhams. C’est une conversion de travail. La méthode de retenue du mois se confirme avec le conseil et l’écran de SIMPL-IR."),
    h2("exemple", "Trois revenus nets, sans bulletin inventé"),
    p("Les montants ci-dessous sont des revenus nets imposables fictifs. Ils ne sont pas des salaires bruts, et ils ne retranchent aucun taux CNSS ou AMO. Ces taux n’ont pas été lus sur un texte de la Caisse le 20 décembre 2026."),
    {
      type: "example",
      kicker: "Exemple fictif",
      title: "Trois revenus nets imposables, barème 2027",
      note: "Calcul à partir des tranches publiées. Pas un bulletin de paie.",
      rows: [
        { label: "60 000 DH", value: "IR annuel : 0 DH", annotation: "Tranche exonérée. En 2026, une partie aurait été à 10 %." },
        { label: "80 000 DH", value: "IR annuel : 2 000 DH", annotation: "80 000 × 10 % − 6 000." },
        { label: "102 520 DH", value: "IR annuel : 6 856,80 DH", annotation: "102 520 × 34 % − 28 000. Soit 571,40 DH si l’on divise par douze." },
        { label: "Ce que l’exemple ne dit pas", value: "Aucun net à payer", annotation: "Le brut, les cotisations et les exonérations restent à établir sur le dossier." },
      ],
    },
    p("Le chiffre 102 520 ne correspond à un salaire de 12 000 dirhams que si les déductions réelles donnent ce revenu net. Ce guide ne pose pas ces déductions. Un gain de net à payer ne se publie qu’après ce calcul, salarié par salarié."),
    h2("controle", "Employeur et débiteur, dès les procédures de 2027"),
    p("L’article 228, tel que publié, vise le contribuable, l’employeur ou le débiteur des revenus. La taxation d’office peut suivre l’absence de déclaration, y compris celle des traitements et salaires de l’article 79, ou l’absence de retenue dont la personne est responsable, notamment aux articles 156 et 117. Une lettre invite à déposer, à compléter ou à verser. Ces dispositions s’appliquent aux procédures engagées à compter du 1er janvier 2027. Le détail de la suite de la procédure se lit à l’article 228, avec le conseil."),
    h2("echeances", "Les dates autour de la paie"),
    p("L’article 79 demande la déclaration des traitements et salaires de 2026 avant le 1er mars 2027. Le 28 février 2027 est un dimanche. Le texte ne reporte pas. L’article 174-I place le versement de l’impôt retenu dans le mois qui suit. Le dahir n° 1-72-184, articles 26 et 27, renvoie les dates CNSS au règlement intérieur de la Caisse. Ce règlement n’a pas été ouvert. Ce guide ne publie pas le 10 comme une date lue."),
    {
      type: "checklist",
      title: "Avant la paie de janvier 2027",
      items: [
        "Le barème chargé est celui de 2027, pas celui de l’édition 2026.",
        "Les frais professionnels sont à 45 %, plafond annuel 35 000, hors catégorie maritime.",
        "Les charges de famille sont à 700 dirhams, plafond 4 200.",
        "Un contrat de stage conclu en 2027 se lit avec le plafond de 8 000.",
        "Le revenu net imposable est calculé, pas confondu avec le brut ni avec le net à payer.",
        "La date CNSS est celle du règlement intérieur et du portail.",
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Garder 40 000 dirhams comme tranche exonérée en janvier 2027."],
      ["Appliquer dès 2027 le barème définitif de 2031, à 10 %, 20 % et 30 %."],
      ["Traiter tout salaire net inférieur à 10 000 dirhams comme exonéré."],
      ["Présenter un barème mensuel comme s’il était imprimé au Bulletin."],
      ["Reprendre un taux CNSS ou AMO sans l’avoir lu sur le texte de la Caisse."],
      ["Oublier que l’employeur entre dans l’article 228 pour les procédures de 2027."],
    ]),
    h2("felexia", "La paie se prépare dans PRO"),
    p("ESSENTIEL ne calcule pas la paie. PRO prépare les bulletins, la CNSS, l’AMO et l’IR à partir des paramètres enregistrés. Le brut et les charges patronales ne baissent pas parce que l’IR retenu baisse. Le net du salarié, lui, peut monter. Le suivi des soldes aide à voir le décaissement du mois. Le rapprochement ligne à ligne est aussi dans PRO. Le bordereau préparé n’est pas un dépôt DAMANCOM, et l’état 9421 préparatoire n’est pas le dépôt de la déclaration de l’article 79."),
    p("Felexia ne verse pas l’IR sur SIMPL-IR. Vous déposez. Les paramètres de janvier se relisent avec le conseil avant le premier bulletin. Voyez ",
      { href: "/logiciel-paie-maroc", label: "la page paie" },
      " et ",
      { href: "/blog/calendrier-fiscal-2027-pme-maroc", label: "le calendrier 2027" },
      "."),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le revenu net imposable, la catégorie de frais professionnels, les personnes à charge et la méthode de retenue du mois se jugent sur le dossier. Les taux sociaux se lisent sur les textes de la Caisse. Felexia ne dépose ni la paie, ni SIMPL-IR, ni DAMANCOM.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        `La paie est dans PRO, sur devis. ESSENTIEL reste la facturation, à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an, avec un essai de ${offer.trial}, sans carte bancaire. Le barème de janvier se paramètre avant le premier bulletin, il ne se déduit pas du prix de l’offre.`,
      ]],
    },
  ],
  questions: [
    {
      question: "Quel barème appliquer à la paie de janvier 2027 ?",
      answer: "Le tableau transitoire de l’article 247-XXXXVII : exonération jusqu’à 60 000 dirhams de revenu net imposable, puis 10 %, 20 %, 34 % et 37 %. Le barème définitif de l’article 73-I ne s’applique qu’au 1er janvier 2031.",
    },
    {
      question: "Un salaire de 10 000 dirhams nets est-il exonéré ?",
      answer: "Pas automatiquement. L’exonération porte sur le revenu net imposable annuel, jusqu’à 60 000 dirhams. Ce revenu n’est ni le brut, ni le net à payer. Il se calcule après les exonérations et les déductions.",
    },
    {
      question: "Les frais professionnels restent-ils à 35 % et 25 % ?",
      answer: "Non, pour les revenus acquis à compter du 1er janvier 2027. L’article 59-I publié fixe 45 %, plafond 35 000 dirhams, pour les personnes hors catégorie du paragraphe C. Le paragraphe B est abrogé.",
    },
    {
      question: "Le Bulletin publie-t-il un barème mensuel ?",
      answer: "Non. Il publie le barème annuel. Diviser les bornes par douze est une conversion de travail. La retenue du mois se confirme avec le conseil et SIMPL-IR.",
    },
    {
      question: "Felexia verse-t-il l’IR de la paie et la CNSS ?",
      answer: "Non. PRO prépare les bulletins et un état préparatoire. Le versement sur SIMPL-IR, la déclaration de l’article 79 et le dépôt DAMANCOM restent les vôtres.",
    },
  ],
  cta: {
    label: "Voir l’offre PRO",
    href: "/pro",
    note: offer.offerPitch,
  },
  related: [
    { href: "/blog/calendrier-fiscal-2027-pme-maroc", label: "Calendrier fiscal et social 2027" },
    { href: "/blog/retenue-source-tva-maroc", label: "Retenue à la source de la TVA" },
    { href: "/logiciel-paie-maroc", label: "Paie, CNSS, AMO et IR" },
    { href: "/blog/loi-finances-2027-apres-le-vote", label: "La loi de finances 2027, après le vote" },
    { href: "/pro", label: "Offre PRO" },
  ],
  sources: [
    { label: "Ministère de l’Économie et des Finances — Code général des impôts, édition 2026, fichier « CGI-2026-FR.pdf ». Articles 57-16°, 59-I, 73-I, 74-I, 79, 156 et 174-I, tels qu’ils étaient écrits avant la loi de finances 2027.", href: "https://www.finances.gov.ma/Publication/dgi/2025/CGI-2026-FR.pdf", consulted },
    { label: "Loi de finances n° 60-26, dahir n° 1-26-95 du 10 décembre 2026, Bulletin officiel n° 7568 bis du 11 décembre 2026, édition arabe, fichier du ministère. Articles 57-16°, 59-I, 73-I, 74-I, 228 et 247-XXXXVII, et dates de l’article 7-IV.", href: "https://www.finances.gov.ma/Publication/db/2027/BO_7568-bis_Ar.pdf", consulted },
    { label: "Secrétariat général du gouvernement — page d’accueil consultée le 20 décembre 2026. Dernier Bulletin officiel affiché : 3 décembre 2026.", href: "https://www.sgg.gov.ma/Accueil.aspx", consulted },
    { label: "ACAPS — dahir portant loi n° 1-72-184, articles 26 et 27. Les dates CNSS sont celles du règlement intérieur, non ouvert le 20 décembre 2026.", href: "https://acaps.ma/sites/default/files/publication_documents/dahir_1-72-184.pdf", consulted },
    { label: "Felexia — pages PRO et Tarifs.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Le Bulletin officiel, le Code général des impôts et le règlement intérieur de la CNSS priment. Mis à jour le 20/12/2026.",
};

export default article;
