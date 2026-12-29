import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "29/12/2026";

const article: BlogArticle = {
  slug: "declaration-cnss-damancom-pme-maroc",
  path: "/blog/declaration-cnss-damancom-pme-maroc",
  title: "Déclaration CNSS mensuelle sur Damancom | Felexia",
  description: "Déclaration mensuelle des salaires à la CNSS : bordereau le 10, paiement sous dix jours, pénalités du dahir et préparation de la paie dans Felexia.",
  h1: "Déclaration CNSS mensuelle sur Damancom : préparer le bordereau, puis déclarer et payer",
  category: "tva-fiscalite",
  publishedAt: "2026-12-29",
  updatedAt: "2026-12-29",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-declaration-cnss-damancom-pme-maroc.webp",
    avif: "/images/blog/blog-declaration-cnss-damancom-pme-maroc.avif",
    alt: "Bordereau de salaires CNSS, fiches de paie et échéance du 10, en bleu nuit et vert menthe Felexia",
    width: 1600,
    height: 900,
  },
  essentials: [
    "Le règlement intérieur de la CNSS demande de renvoyer ou de déposer le bordereau de déclaration des salaires le dix du mois. Le cachet de la poste ou de la Caisse fait foi.",
    "Le paiement de la cotisation se fait dans les dix jours à compter de la date du bordereau de paiement. Déclarer et payer ne sont pas le même geste.",
    "Le dahir n° 1-72-184 fixe 3 % le premier mois de retard de paiement, puis 1 % par autre mois, et une astreinte de 50 dirhams, dans la limite de 5 000 dirhams, pour la déclaration.",
    "Felexia prépare les bulletins et un bordereau marqué préparatoire. Ce fichier n’est pas un dépôt Damancom.",
  ],
  introduction: [
    "La paie de décembre se ferme. La déclaration des salaires, elle, suit le bordereau que la Caisse adresse.",
    "Le rôle du fichier préparatoire est déjà décrit dans ",
    { href: "/blog/fichier-damancom-dns-bds", label: "le guide Damancom, DNS et BDS" },
    ". La déclaration annuelle des salaires est dans ",
    { href: "/blog/declaration-traitements-salaires-2026-maroc", label: "le guide des traitements et salaires 2026" },
    ". Ici : ce que le règlement intérieur et le dahir fixent, ce que la paie doit déjà contenir, et ce que Felexia prépare sans déposer.",
  ],
  blocks: [
    h2("texte", "Les textes lus le 29 décembre 2026"),
    p("Le 29 décembre 2026, cnss.ma et damancom.ma n’ont pas répondu depuis cet environnement. Les copies archivées du site de la Caisse ont été ouvertes. La page Textes et lois, copie du 21 mars 2025, publie le règlement intérieur et le recueil des textes, édition du 19 novembre 2024. La page d’accueil archivée nomme le portail DAMANCOM. La copie archivée de damancom.ma, du 2 avril 2025, n’affiche que le titre, sans le mode d’emploi."),
    p("Le règlement intérieur est annexé à l’arrêté n° 1148 du 20 mai 2013. Le fichier ouvert compte dix pages scannées. Les articles 27 et 28, page 7/9, ont été lus sur l’image. Le dahir portant loi n° 1-72-184 a aussi été relu dans la copie publiée par l’ACAPS. Le 29 décembre, l’accueil du Secrétariat général du gouvernement affiche le Bulletin du 14 décembre 2026."),
    h2("declaration", "Le bordereau de déclaration, le dix du mois"),
    p("L’article 27 du règlement intérieur oblige l’employeur à renvoyer, sous pli simple, ou à déposer, le bordereau de déclaration des salaires préétabli que la Caisse lui adresse mensuellement ou trimestriellement. L’envoi ou le dépôt doit être effectué le dix du mois. Le cachet de la poste ou de la Caisse fait foi. Le texte lu ne reporte pas ce jour."),
    p("Pour les salaires de décembre 2026, le dix qui suit est le 10 janvier 2027, un dimanche. Le règlement ne dit pas que le dimanche décale l’échéance. L’écran du portail prime s’il indique un autre jour."),
    p("L’employeur peut, à sa demande, déclarer les salaires par Internet, à condition de signer une convention d’adhésion. Le règlement ne nomme pas Damancom. Le site archivé de la Caisse, lui, présente ce portail parmi les services en ligne. Les écrans du jour n’ont pas pu être ouverts le 29 décembre 2026."),
    p("À la fin de chaque année civile, la Caisse adresse à l’employeur adhérent à la télédéclaration un état récapitulatif. L’employeur a trente jours, à compter de la réception, pour formuler ses observations."),
    h2("paiement", "Le paiement suit le bordereau de cotisations"),
    p("L’article 28 oblige à verser la cotisation totale, mensuelle ou trimestrielle, dans un délai de dix jours à compter de la date figurant sur les bordereaux de paiement que la Caisse adresse. Le versement se fait au moyen de ce bordereau. L’employeur adhérent à la télédéclaration peut payer par Internet, selon la convention d’adhésion."),
    p("Ces dix jours ne partent pas de la fin du mois de paie. Ils partent de la date du bordereau de paiement. Déclarer le dix et payer dans les dix jours du bordereau restent deux obligations. L’article 26 du dahir renvoie les dates et les modalités de versement au règlement intérieur."),
    {
      type: "table",
      caption: "Deux échéances à ne pas confondre",
      columns: ["Geste", "Texte lu", "Preuve"],
      rows: [
        ["Déclaration des salaires", "Le dix du mois, article 27 du règlement", "Cachet de la poste ou de la Caisse"],
        ["Paiement des cotisations", "Dix jours après la date du bordereau de paiement", "Bordereau et, le cas échéant, télépaiement"],
        ["Déclaration par Internet", "Sur demande, après convention d’adhésion", "La convention, pas le fichier préparatoire"],
        ["Observations de fin d’année", "Trente jours après réception de l’état", "L’état récapitulatif"],
      ],
    },
    h2("cotisations", "Assiette, taux et plafond lus dans le recueil"),
    p("L’article 19 du dahir assied les cotisations sur l’ensemble des rémunérations, y compris indemnités, primes, gratifications, avantages en nature et pourboires. Un plafond peut être fixé par décret pour les prestations à court et à long terme. L’article 21 rend l’employeur débiteur de la cotisation totale. L’article 23 fait précompter la part salariale à chaque paie."),
    p("Le recueil du 19 novembre 2024 reproduit le décret n° 2-01-2723, tel que modifié jusqu’au décret n° 2-14-14. La part patronale des allocations familiales est de 6,40 % de la rémunération brute mensuelle. Les prestations à court terme sont à 1,57 %, dont 0,57 % pour la perte d’emploi. Les prestations à long terme sont à 11,89 %. Le plafond de 6 000 dirhams vise les articles 2 et 3 de ce décret, pas les allocations familiales. Le décret n’a pas été rouvert au Bulletin officiel le 29 décembre 2026. Le recueil de la Caisse est la copie lue."),
    p("Le même recueil fixe la taxe de formation professionnelle à 1,6 % des salaires, perçue à titre transitoire par la Caisse. Les pages lues ne donnent pas le taux de l’AMO. Ce taux n’est donc pas repris ici."),
    h2("penalites", "Retard de paiement et défaut de déclaration"),
    p("L’article 26 du dahir sanctionne le versement hors délai par 3 % pour le premier mois de retard et 1 % pour chaque autre mois. L’article 27 vise la déclaration de salaires. Une astreinte de 50 dirhams, dans la limite de 5 000 dirhams, s’applique pour chaque insuffisance ou salarié omis. Le défaut de production à l’échéance entraîne 50 dirhams par salarié de la dernière déclaration, sans dépasser 5 000 dirhams. Si le retard dépasse un mois, l’astreinte s’applique pour chaque mois ou fraction de mois supplémentaire."),
    p("Le recueil de 2024 ajoute, pour l’employeur tenu de déclarer par voie électronique, une astreinte de 50 dirhams par salarié non déclaré ainsi, dans la limite de 5 000 dirhams. La copie française de l’ACAPS, ouverte le même jour, ne contient pas cette phrase. Le seuil d’effectif du décret n° 2-19-718 n’a pas été relu en entier. Il n’est pas chiffré ici. Les astreintes se paient dans les quinze jours de leur signification. L’article 28 du dahir organise le recouvrement."),
    h2("pieces", "Les pièces à préparer avant le dix"),
    p("Chaque salarié du mois doit avoir un numéro d’immatriculation, un nom, des jours et une rémunération. Le décret d’affiliation n° 2-60-313, relu sur le site de l’ACAPS, demande le dossier d’affiliation dans le mois qui suit le début de l’exploitation, et le signalement de certains changements dans le mois. L’immatriculation d’un salarié nouveau se confirme auprès de la Caisse. Le règlement lu ne fixe pas, dans les articles 27 et 28, un délai d’immatriculation distinct."),
    p("Les jours déclarés doivent correspondre au travail du mois. Un salarié sorti, un salaire incomplet ou un numéro absent se corrigent avant l’envoi. Le bordereau préétabli se complète. Il ne se valide pas sans relecture."),
    {
      type: "example",
      kicker: "Exemple fictif",
      title: "L’atelier Amal prépare décembre 2026",
      note: "Société fictive. Les montants ne sont pas une paie réelle.",
      rows: [
        { label: "Société", value: "Atelier Amal SARL", annotation: "Deux salariés fictifs." },
        { label: "Déclaration", value: "Le 10 janvier 2027", annotation: "Un dimanche. Le règlement ne reporte pas." },
        { label: "Paiement", value: "Dix jours après le bordereau", annotation: "La date du bordereau n’est pas inventée ici." },
        { label: "Fichier Felexia", value: "BDS préparatoire", annotation: "Pas un dépôt Damancom." },
      ],
    },
    h2("felexia", "Ce que la paie Felexia prépare"),
    p("ESSENTIEL ne calcule pas la paie. PRO prépare les bulletins, la part CNSS et l’AMO à partir des paramètres enregistrés. Le numéro CNSS doit compter exactement neuf chiffres. Un numéro vide ou incomplet est signalé. Il ne se complète pas au hasard."),
    p("Depuis la paie, un texte nommé BDS préparatoire reprend la période, le numéro CNSS, le nom, le prénom, les jours, le brut et le salaire plafonné. L’en-tête dit qu’il est préparatoire. Dans l’extrait actuel, les jours sont écrits à 26 pour chaque bulletin retenu. Ce n’est pas le décompte réel des jours travaillés. Le plafond appliqué est celui de la référence de paie, 6 000 dirhams, le même montant que le décret lu dans le recueil. Ce fichier ne se dépose pas. Voir ",
      { href: "/blog/fichier-damancom-dns-bds", label: "ce que Felexia génère, et ce qu’il ne génère pas" },
      "."),
    {
      type: "checklist",
      title: "Avant la déclaration des salaires du mois",
      items: [
        "Chaque salarié a un numéro CNSS de neuf chiffres, un nom et une rémunération relue.",
        "Les jours déclarés correspondent au mois, et non au chiffre 26 de l’extrait préparatoire.",
        "Le bordereau de déclaration est envoyé ou déposé le dix, cachet à l’appui.",
        "Le paiement part dans les dix jours de la date du bordereau de cotisations.",
        "Le fichier Felexia reste préparatoire. Le dépôt et le paiement restent les vôtres.",
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Traiter le dix du mois et les dix jours du bordereau de paiement comme une seule date."],
      ["Décaler le 10 janvier 2027 parce que c’est un dimanche, sans texte qui le prévoit."],
      ["Déposer l’extrait préparatoire de Felexia comme un fichier Damancom."],
      ["Laisser 26 jours sur un salarié qui n’a pas travaillé tout le mois."],
      ["Oublier un salarié entré ou sorti, alors que l’omission est visée par l’article 27."],
      ["Croire que le paiement dispense de la déclaration, ou l’inverse."],
    ]),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le canal papier ou Internet, la date du bordereau de paiement, les jours et l’assiette se jugent sur le dossier. Felexia ne dépose pas la déclaration et ne paie pas la Caisse.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        `La paie est dans PRO, sur devis. ESSENTIEL reste la facturation, à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an, avec un essai de ${offer.trial}, sans carte bancaire. Le bordereau préparatoire ne remplace pas Damancom.`,
      ]],
    },
  ],
  questions: [
    {
      question: "La déclaration des salaires de décembre se fait-elle avant le 10 janvier ?",
      answer: "Le règlement intérieur dit que l’envoi ou le dépôt du bordereau doit être effectué le dix du mois. Le cachet fait foi. Pour décembre 2026, le dix qui suit est le 10 janvier 2027, un dimanche. Le texte lu ne reporte pas ce jour.",
    },
    {
      question: "Le paiement des cotisations a-t-il la même date que la déclaration ?",
      answer: "Non. L’article 28 donne dix jours à compter de la date du bordereau de paiement adressé par la Caisse. Ce délai ne part pas de la fin du mois de paie.",
    },
    {
      question: "Quelles pénalités le dahir prévoit-il ?",
      answer: "Le retard de paiement entraîne 3 % le premier mois, puis 1 % par autre mois. La déclaration tardive ou incomplète entraîne 50 dirhams, dans la limite de 5 000 dirhams, selon les cas de l’article 27.",
    },
    {
      question: "Felexia dépose-t-il la déclaration sur Damancom ?",
      answer: "Non. PRO prépare les bulletins et un bordereau marqué préparatoire. Les jours y sont écrits à 26. Le dépôt, la convention d’adhésion et le paiement restent les vôtres.",
    },
    {
      question: "Le taux AMO est-il indiqué dans ce guide ?",
      answer: "Non. Les pages lues donnent les taux CNSS et le plafond de 6 000 dirhams. Le taux AMO n’a pas été lu dans ces textes. Il ne figure donc pas ici.",
    },
  ],
  cta: {
    label: "Voir l’offre PRO",
    href: "/pro",
    note: offer.offerPitch,
  },
  related: [
    { href: "/blog/fichier-damancom-dns-bds", label: "Damancom, DNS et BDS" },
    { href: "/blog/declaration-traitements-salaires-2026-maroc", label: "Déclaration des traitements et salaires 2026" },
    { href: "/blog/paie-cnss-amo-ir-maroc", label: "Paie, CNSS, AMO et IR" },
    { href: "/logiciel-paie-maroc", label: "Logiciel de paie" },
    { href: "/blog/calendrier-fiscal-2027-pme-maroc", label: "Calendrier fiscal et social 2027" },
  ],
  sources: [
    { label: "ACAPS — dahir portant loi n° 1-72-184, articles 19, 21, 23, 26, 27 et 28, rouvert le 29 décembre 2026. Les dates de versement et de déclaration sont renvoyées au règlement intérieur.", href: "https://www.acaps.ma/sites/default/files/publication_documents/dahir_1-72-184.pdf", consulted },
    { label: "Caisse nationale de sécurité sociale — règlement intérieur annexé à l’arrêté n° 1148 du 20 mai 2013, fichier « reglement interieur vf.pdf », copie archivée du 17 décembre 2024, ouverte le 29 décembre 2026. Articles 27 et 28, page 7/9. Le site cnss.ma n’a pas répondu ce jour-là.", href: "https://www.cnss.ma/sites/default/files/2024-11/reglement%20interieur%20vf.pdf", consulted },
    { label: "Caisse nationale de sécurité sociale — recueil des textes, édition du 19 novembre 2024, copie archivée de la page Textes et lois, ouverte le 29 décembre 2026. Décret n° 2-01-2723, taux et plafond de 6 000 dirhams. Article 27 du dahir, y compris la déclaration électronique. Décret n° 2-19-718 cité, seuil d’effectif non relu en entier.", href: "https://www.cnss.ma/fr/content/textes-lois", consulted },
    { label: "Caisse nationale de sécurité sociale — page d’accueil archivée, ouverte le 29 décembre 2026. Portail DAMANCOM nommé parmi les services en ligne. Le site en direct n’a pas répondu.", href: "https://www.cnss.ma/fr", consulted },
    { label: "ACAPS — décret n° 2-60-313 du 5 août 1960, affiliation et immatriculation, rouvert le 29 décembre 2026.", href: "https://www.acaps.ma/sites/default/files/publication_documents/decret_ndeg_2-60-313.pdf", consulted },
    { label: "Secrétariat général du gouvernement — page d’accueil consultée le 29 décembre 2026. Dernier Bulletin officiel affiché : 14 décembre 2026.", href: "https://www.sgg.gov.ma/Accueil.aspx", consulted },
    { label: "Felexia — pages PRO et Tarifs. Le bordereau préparatoire est produit par la paie PRO.", href: "/pro", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Le dahir, le règlement intérieur de la CNSS et le portail priment. Mis à jour le 29/12/2026.",
};

export default article;
