import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, h3, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "31/12/2026";

const article: BlogArticle = {
  slug: "provisions-creances-douteuses-cloture-2026-maroc",
  path: "/blog/provisions-creances-douteuses-cloture-2026-maroc",
  title: "Créances douteuses à la clôture 2026 | Felexia",
  description: "Provisions pour créances douteuses à la clôture 2026 : article 10 du CGI, recours judiciaire, écritures CGNC, balance âgée et relances dans Felexia.",
  h1: "Provisions pour créances douteuses : préparer la clôture de l’exercice 2026",
  category: "tva-fiscalite",
  publishedAt: "2026-12-31",
  updatedAt: "2026-12-31",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-provisions-creances-douteuses-cloture-2026-maroc.webp",
    avif: "/images/blog/blog-provisions-creances-douteuses-cloture-2026-maroc.avif",
    alt: "Balance âgée, factures en retard et provision de clôture, en bleu nuit et vert menthe Felexia",
    width: 1600,
    height: 900,
  },
  essentials: [
    "L’article 10-I-F-2° du CGI, éditions 2026 et 2027, conditionne la déductibilité de la provision pour créances douteuses à l’introduction d’un recours judiciaire dans un délai de douze mois suivant celui de sa constitution.",
    "Une provision devenue sans objet, ou employée hors de sa destination, est rapportée au résultat de l’exercice ultérieur. Une provision irrégulièrement constituée, dans un exercice non prescrit, est réintégrée au résultat de l’exercice où elle a été portée à tort.",
    "Le CGNC reclasse la créance douteuse au compte 3424, puis constate la dépréciation au compte 3942, par le débit du 6196 si elle est courante.",
    "La balance âgée et les relances préparent le dossier. Felexia ne constitue pas la provision, n’introduit pas le recours et ne dépose pas la liasse.",
  ],
  introduction: [
    "Le 31 décembre 2026, une facture encore ouverte n’est pas, à elle seule, une créance douteuse. La clôture demande de séparer ce qui se relance, ce qui se reclasse, et ce qui peut donner lieu à une provision. Le suivi des retards est déjà décrit dans ",
    { href: "/blog/balance-agee-creances-clients-maroc", label: "le guide de la balance âgée" },
    " et dans ",
    { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture impayée" },
    ". Ici : la condition fiscale de l’article 10, les écritures lues dans le CGNC, et les pièces qu’une PME peut sortir de Felexia pour son comptable.",
  ],
  blocks: [
    h2("textes", "Les textes lus le 31 décembre 2026"),
    p("Le Code général des impôts, édition 2026, a été retéléchargé le 31 décembre 2026. L’édition 2027, mise en ligne par la Direction générale des impôts le 28 décembre 2026, a été ouverte le même jour. Les deux éditions écrivent la même phrase sur la provision pour créances douteuses."),
    p("La loi de finances n° 60-26, Bulletin officiel n° 7568 bis du 11 décembre 2026, a été rouverte. L’article 7-I dresse la liste des articles du code modifiés à compter du 1er janvier 2027. L’article 10 n’y figure pas. L’accueil du Secrétariat général du gouvernement, le 31 décembre 2026, affiche encore le Bulletin du 14 décembre 2026. Le plan de comptes du CGNC a été relu dans le PDF du ministère, tome I."),
    h2("fiscal", "Ce que l’article 10 exige pour déduire la provision"),
    p("L’article 10 traite des charges déductibles de l’impôt sur les sociétés. Le paragraphe I-F vise les dotations d’exploitation. Le 2° porte sur les dotations aux provisions. Elles sont constituées pour faire face soit à la dépréciation d’un élément de l’actif, soit à des charges ou des pertes non encore réalisées que des événements en cours rendent probables. Ces charges et ces pertes doivent être nettement précisées quant à leur nature, et permettre une évaluation approximative de leur montant."),
    p("La phrase propre aux créances douteuses est la suivante : « La déductibilité de la provision pour créances douteuses est conditionnée par l’introduction d’un recours judiciaire dans un délai de douze (12) mois suivant celui de sa constitution. » Le texte ne remplace pas ce recours par une relance, une mise en demeure ou un simple retard. Il ne fixe pas, dans cette phrase, le nom de la juridiction ni le formulaire."),
    p("Le point de départ est écrit « suivant celui de sa constitution ». Le même 2° emploie ailleurs « l’exercice suivant celui de la constitution » pour une autre provision. Cette page ne convertit pas la formule en une date de calendrier. Le comptable applique le délai au dossier, à partir de la date de constitution."),
    p("Lorsque, au cours d’un exercice ultérieur, ces provisions reçoivent un emploi non conforme à leur destination, ou deviennent sans objet, elles sont rapportées au résultat de cet exercice. Si la société ne régularise pas, l’administration procède aux redressements nécessaires. Toute provision irrégulièrement constituée, constatée dans un exercice non prescrit, est réintégrée dans le résultat de l’exercice au cours duquel elle a été portée à tort, quelle que soit la date de sa constitution."),
    p("Pour le revenu professionnel au résultat net réel, l’article 35 renvoie aux charges de l’article 10, à l’exclusion de l’impôt sur le revenu. L’article 33 demande que cet exercice soit clôturé au 31 décembre. Une entreprise individuelle au réel lit donc la même condition. Le résultat net simplifié, la contribution professionnelle unique et l’auto-entrepreneur ne sont pas traités ici."),
    {
      type: "table",
      caption: "Ce que le code sépare, édition 2026 et édition 2027",
      columns: ["Geste", "Texte lu", "Effet écrit"],
      rows: [
        ["Constituer la provision", "Article 10-I-F-2°, nature précisée et montant évaluable", "Charge d’exploitation, sous les conditions du paragraphe"],
        ["Rendre la provision déductible", "Recours judiciaire dans les douze mois suivant celui de la constitution", "Sans ce recours, la déductibilité n’est pas acquise"],
        ["Provision devenue sans objet", "Rapport au résultat de l’exercice ultérieur", "Reprise, ou redressement si la société ne régularise pas"],
        ["Provision irrégulière", "Exercice non prescrit", "Réintégration au résultat de l’exercice où elle a été portée à tort"],
      ],
    },
    h2("balance", "La balance âgée ne décide pas la provision"),
    p("La balance âgée classe les factures encore ouvertes selon l’échéance saisie. Elle montre le retard. Elle ne dit pas qu’une créance est douteuse au sens du CGNC, ni que la provision est déductible. Une facture de plus de 90 jours peut être un oubli de lettrage, un avoir non saisi, ou un vrai impayé. La relecture facture par facture précède tout reclassement."),
    p("Les relances restent un geste de gestion. Elles documentent que le client a été appelé, et à quelle date. Elles ne sont pas le recours judiciaire de l’article 10. Ici, la relance sert seulement à constituer le dossier que le comptable lira."),
    h3("pieces", "Les pièces à rassembler avant le 31 décembre"),
    p("Pour chaque client en retard durable, le dossier utile tient en peu de pièces : la facture, l’échéance, les règlements déjà rattachés, les avoirs, les relances datées, et la note qui dit pourquoi le recouvrement est devenu incertain. L’article 145-I demande une comptabilité conforme à la législation en vigueur. L’article 211 demande de conserver pendant dix ans les factures, le grand livre, le livre d’inventaire et les fiches clients. Ces délais de conservation ne remplacent pas le délai de douze mois du recours."),
    {
      type: "example",
      kicker: "Exemple fictif",
      title: "L’atelier Nour relit une facture avant de parler de provision",
      note: "Société et montants fictifs. Les comptes viennent du CGNC. Aucun taux de provision n’est fixé par les textes lus.",
      rows: [
        { label: "Client", value: "Atelier Nour SARL", annotation: "Société fictive, exercice clos le 31 décembre 2026." },
        { label: "Facture", value: "FAC-2611-00018, reste 24 000 MAD", annotation: "Échéance dépassée. Le règlement n’est pas rattaché." },
        { label: "Balance", value: "Plus de 90 jours", annotation: "Signal de suivi, pas une décision fiscale." },
        { label: "Suite", value: "Dossier pour le comptable", annotation: "Reclassement, provision et recours se décident sur les pièces." },
      ],
    },
    h2("cgnc", "Les écritures lues dans le CGNC"),
    p("Le plan de comptes du modèle normal, page 52 du tome I, place le compte 3424 sous « Clients douteux ou litigieux ». La page 180 dit que ce compte est débité par le crédit du compte 3421, pour le montant des créances douteuses ou litigieuses. Le reclassement isole la créance. Il ne constate pas encore la perte."),
    p("Le compte 3942 s’intitule « Provisions pour dépréciation des clients et comptes rattachés », page 55. Les pages 190 et 191 décrivent le fonctionnement du poste 394. Lors de la constitution ou de l’augmentation, le compte de provision est crédité. Si la provision liée à l’exploitation a un caractère courant, le débit va au compte 6196, « Dotations d’exploitation aux provisions pour dépréciation de l’actif circulant ». Si elle a un caractère non courant, le débit va au compte 6596. Le plan du modèle normal détaille aussi le 61964, « D.E.P. pour dépréciation des créances de l’actif circulant », sous le 6196."),
    p("Lors de l’annulation ou de la diminution, le compte de provision est débité. La contrepartie est le 7196 s’il s’agit d’une provision d’exploitation, et le 7596 s’il s’agit d’une provision non courante. Le modèle simplifié, pages 103 et suivantes, garde le 3424 et regroupe la dépréciation des créances au compte 3940. Le choix du modèle, le montant et le caractère courant se décident avec le comptable. Le plan lu ne fixe aucun pourcentage."),
    p("Le même plan nomme le compte 6182 « Pertes sur créances irrécouvrables ». Le passage d’une provision à une perte définitive, et le sort de la TVA, ne sont pas décrits dans les pages de fonctionnement relues pour cette page. Ils restent au dossier du comptable."),
    {
      type: "table",
      caption: "Écritures dont le fonctionnement a été relu dans le CGNC",
      columns: ["Moment", "Débit", "Crédit"],
      rows: [
        ["Reclassement de la créance", "3424 Clients douteux ou litigieux", "3421 Clients"],
        ["Provision courante", "6196, ou 61964 dans le détail du plan", "3942 Provisions pour dépréciation des clients"],
        ["Provision non courante", "6596 Dotations non courantes", "3942"],
        ["Reprise d’exploitation", "3942", "7196 Reprises sur provisions"],
      ],
    },
    h2("felexia", "Préparer le dossier dans Felexia"),
    p("Felexia ne constitue pas la provision, ne passe pas l’écriture 3424 ou 3942, et n’introduit pas le recours judiciaire. Dans ESSENTIEL, la page Balance âgée clients liste les factures ouvertes, l’échéance, le reste dû et six tranches : non échu, 0 à 30 jours, 31 à 60 jours, 61 à 90 jours, plus de 90 jours, sans échéance. Les relances s’enregistrent sur la fiche de suivi. La page des règles de relance, dans PRO, précise qu’aucun envoi automatique n’est fait. La file de recouvrement est aussi dans PRO."),
    p("Les journaux de vente, d’achat, de banque et de caisse restent dans ESSENTIEL. PRO ajoute le plan comptable, le grand livre et la balance. L’export pour le comptable est décrit dans ",
      { href: "/blog/export-comptable-fiduciaire-maroc", label: "le guide d’export" },
      ". Un export n’est pas la liasse, et il n’est pas un dépôt fiscal."),
    p(`ESSENTIEL est à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an, essai de ${offer.trial}, sans carte bancaire. PRO est sur devis.`),
    {
      type: "checklist",
      title: "Avant de parler de provision au 31 décembre 2026",
      items: [
        "Chaque facture ouverte a une échéance, et les règlements sont rattachés.",
        "Les avoirs et les litiges sont notés sur la facture concernée.",
        "Les relances datées sont conservées avec la facture.",
        "La balance âgée sert de liste de travail, pas de calcul de provision.",
        "Le recours judiciaire, s’il est envisagé, se décide avec le conseil, dans le délai de l’article 10.",
        "L’écriture 3424, 3942 et 6196 est passée par le comptable, pas par un export.",
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Provisionner toute la tranche de plus de 90 jours, sans relire chaque facture."],
      ["Croire qu’une relance, même écrite, remplace le recours judiciaire de l’article 10."],
      ["Oublier de reprendre une provision devenue sans objet après un paiement."],
      ["Laisser une facture sans échéance : elle sort de la balance, pas du risque."],
      ["Traiter un export Felexia comme l’écriture de clôture."],
      ["Appliquer un pourcentage de provision lu hors du CGI et du CGNC."],
    ]),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le caractère douteux, le montant de la dépréciation, le compte 6196 ou 6596, et l’introduction du recours se jugent sur le dossier. Cette page cite les textes. Elle ne constitue aucune provision.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        "La balance âgée, les factures, les règlements et les relances restent dans l’ERP. La provision, le recours et la liasse restent ceux de l’entreprise et de son comptable.",
      ]],
    },
  ],
  questions: [
    {
      question: "Une facture en retard au 31 décembre 2026 est-elle déjà une créance douteuse ?",
      answer: "Non. Le retard se lit dans la balance âgée. Le CGNC reclasse au compte 3424 les créances douteuses ou litigieuses. Le caractère douteux se décide sur le dossier, pas sur la seule ancienneté.",
    },
    {
      question: "La provision pour créances douteuses est-elle déductible sans recours ?",
      answer: "L’article 10-I-F-2° conditionne la déductibilité à l’introduction d’un recours judiciaire dans un délai de douze mois suivant celui de sa constitution. Une relance n’est pas ce recours.",
    },
    {
      question: "Que devient une provision si le client paie plus tard ?",
      answer: "Le code dit que les provisions devenues sans objet sont rapportées au résultat de l’exercice ultérieur. Le CGNC débite alors le compte de provision et crédite le 7196 s’il s’agit d’une provision d’exploitation.",
    },
    {
      question: "La loi de finances 2027 a-t-elle modifié cette règle ?",
      answer: "L’article 7-I de la loi n° 60-26, lu dans le Bulletin officiel n° 7568 bis, ne cite pas l’article 10 parmi les articles modifiés au 1er janvier 2027. L’édition 2027 du CGI reprend la même phrase sur le recours judiciaire.",
    },
    {
      question: "Felexia calcule-t-il la provision de clôture ?",
      answer: "Non. Il montre la balance âgée, les factures, les règlements et les relances. La provision, l’écriture et le recours restent ceux du comptable et de l’entreprise.",
    },
  ],
  cta: {
    label: `Essayer Felexia ${offer.trial}, sans carte bancaire`,
    href: "/login?mode=register",
    note: offer.offerPitch,
  },
  related: [
    { href: "/blog/balance-agee-creances-clients-maroc", label: "Balance âgée des créances" },
    { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture impayée" },
    { href: "/blog/factures-fin-exercice-pme-maroc", label: "Factures de fin d’exercice" },
    { href: "/blog/export-comptable-fiduciaire-maroc", label: "Export pour la fiduciaire" },
    { href: "/blog/inventaire-physique-31-decembre", label: "Inventaire au 31 décembre" },
  ],
  sources: [
    { label: "Ministère de l’Économie et des Finances — Code général des impôts, édition 2026, fichier « CGI-2026-FR.pdf », retéléchargé le 31 décembre 2026. Articles 8-I, 10-I-F-2°, 33, 35, 145-I et 211. Phrase sur la provision pour créances douteuses : recours judiciaire dans un délai de douze mois suivant celui de sa constitution.", href: "https://www.finances.gov.ma/Publication/dgi/2025/CGI-2026-FR.pdf", consulted },
    { label: "Direction générale des impôts — Code général des impôts, édition 2027, fichier français mis en ligne le 28 décembre 2026, ouvert le 31 décembre 2026. Même phrase de l’article 10-I-F-2°. L’édition actualise 2026 par la loi de finances n° 60-26.", href: "https://www.tax.gov.ma/wps/wcm/connect/8a2c45c0-6f14-4a1d-b87a-e15b6d6e4b44/CGI+2027+FR.pdf?MOD=AJPERES", consulted },
    { label: "Direction générale des impôts — page Documentation fiscale, lue le 31 décembre 2026. Code général des impôts 2026, listé au 30 décembre 2025. Code général des impôts 2027, listé au 28 décembre 2026.", href: "https://www.tax.gov.ma/wps/portal/DGI/Documentation-fiscale/Arretes", consulted },
    { label: "Loi de finances n° 60-26, Bulletin officiel n° 7568 bis du 11 décembre 2026, édition de traduction officielle. Article 7-I : liste des articles du CGI modifiés à compter du 1er janvier 2027. L’article 10 n’y figure pas.", href: "https://www.finances.gov.ma/Publication/db/2027/BO_7568-bis_Fr.pdf", consulted },
    { label: "Secrétariat général du gouvernement — page d’accueil consultée le 31 décembre 2026. Dernier Bulletin officiel affiché : 14 décembre 2026.", href: "https://www.sgg.gov.ma/Accueil.aspx", consulted },
    { label: "Ministère de l’Économie et des Finances — Code général de la normalisation comptable, tome I, PDF du ministère. Plan du modèle normal : comptes 3424, 3942, 6196, 61964 et 6182. Fonctionnement : pages 180, 190 et 191. Modèle simplifié : comptes 3424 et 3940.", href: "https://www.finances.gov.ma/Publication/depp/2010/7004_recettes_priv_annee25_11_210.pdf", consulted },
    { label: "Felexia — page Tarifs, pour le prix ESSENTIEL et l’essai sans carte bancaire.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Le Code général des impôts, le Bulletin officiel et le CGNC priment. Mis à jour le 31/12/2026.",
};

export default article;
