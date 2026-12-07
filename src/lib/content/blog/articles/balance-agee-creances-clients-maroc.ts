import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, h3, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "07/12/2026";

const article: BlogArticle = {
  slug: "balance-agee-creances-clients-maroc",
  path: "/blog/balance-agee-creances-clients-maroc",
  title: "Balance âgée : suivre les créances clients | Felexia",
  description: "Balance âgée : lire les tranches d’ancienneté, calculer le DSO et décider qui relancer en premier, avec un exemple fictif pour une PME au Maroc.",
  h1: "Balance âgée : suivre les créances clients et repérer les retards",
  category: "tresorerie",
  publishedAt: "2026-12-07",
  updatedAt: "2026-12-07",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-balance-agee-creances-clients.webp",
    avif: "/images/blog/blog-balance-agee-creances-clients.avif",
    alt: "Liste de factures et calendrier validé, reliés par une flèche menthe à cinq barres de tranches d’ancienneté, en bleu",
    width: 1600,
    height: 900,
  },
  essentials: [
    "La balance âgée classe les factures encore ouvertes selon le nombre de jours écoulés depuis leur échéance. Elle répond à une question simple : combien me doit-on, et depuis quand ?",
    "Le total des factures impayées ne suffit pas. Une facture non échue et une facture en retard depuis plus de trois mois n’appellent pas la même action : la balance les sépare.",
    "Le DSO (délai moyen d’encaissement) se calcule ici sur 90 jours : créances ouvertes divisées par les ventes TTC des 90 derniers jours, multipliées par 90. C’est un repère de gestion, pas un ratio officiel.",
    "Le délai légal entre entreprises se compte depuis l’émission de la facture, selon la loi n° 69-21. La balance âgée vous aide à voir venir les retards avant qu’ils ne durent.",
  ],
  introduction: [
    "Le solde du compte en banque dit ce que vous avez. La balance âgée dit ce que vos clients vous doivent encore, et depuis combien de temps. Dans une PME où trois ou quatre gros clients pèsent l’essentiel du chiffre d’affaires, ce tableau change la façon de relancer.",
    "Ce guide explique comment lire une balance âgée, comment calculer le DSO, comment réagir selon la tranche et comment éviter les erreurs de lecture les plus courantes. Les messages de relance eux-mêmes sont dans ",
    { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture impayée" },
    ". Ici, on construit le tableau qui indique par où commencer.",
  ],
  blocks: [
    h2("definition", "Qu’est-ce qu’une balance âgée ?"),
    p("Une balance âgée, parfois appelée échéancier des créances, est une liste des factures dont il reste un montant à encaisser. Chaque ligne est rangée dans une tranche selon l’écart entre la date du jour et la date d’échéance de la facture. Les totaux par tranche donnent une vue d’ensemble ; la liste détaillée dit qui appeler."),
    p("Elle ne remplace ni le suivi de la banque ni la comptabilité. Elle se nourrit de deux données que vous avez déjà : l’échéance inscrite sur chaque facture et les règlements rattachés à ces factures. Si l’une des deux manque, le tableau est faux. Le rapprochement entre factures et règlements est décrit dans ",
      { href: "/blog/suivi-tresorerie-pme-maroc", label: "Suivi de trésorerie d’une PME" },
      "."),
    h2("tranches", "Les tranches, et ce que chacune demande"),
    p("Il n’existe pas de découpage officiel. Un découpage courant sépare ce qui n’est pas encore échu de quatre niveaux de retard. Le tableau ci-dessous reprend ces tranches avec le geste habituel."),
    {
      type: "table",
      caption: "Tranches d’une balance âgée clients et gestes associés",
      columns: ["Tranche", "Ce qu’elle signifie", "Geste habituel"],
      rows: [
        ["Non échu", "L’échéance n’est pas encore arrivée", "Rien à relancer ; surveiller les grosses factures proches de l’échéance."],
        ["0 à 30 jours de retard", "Retard récent, souvent un oubli ou un circuit de validation", "Message de rappel courtois, avec la facture jointe."],
        ["31 à 60 jours", "Le retard s’installe", "Relance écrite, appel au contact qui règle, vérification d’un éventuel litige."],
        ["61 à 90 jours", "Risque d’impayé durable", "Échange avec le responsable, proposition d’un échéancier de règlement écrit."],
        ["Plus de 90 jours", "Créance ancienne", "Décision de direction ; avis de votre conseil sur la suite à donner."],
        ["Sans échéance", "Facture dont l’échéance n’a pas été saisie", "À corriger : sans date, la facture ne peut être classée."],
      ],
    },
    p("La dernière ligne est la plus sous-estimée. Une facture sans échéance échappe à toute tranche : elle ne sera relancée par personne. Saisir une échéance sur chaque facture est la première règle d’une balance utile."),
    h2("lire", "Lire la balance : trois questions"),
    h3("lire-total", "1. Quel est le retard, hors factures non échues ?"),
    p("Additionnez toutes les tranches de retard, sans les factures non échues. Ce montant est la vraie pression sur votre trésorerie. Un encours élevé mais presque entièrement non échu est une situation saine ; le même encours en retard ne l’est pas."),
    h3("lire-concentration", "2. Un client pèse-t-il plus que les autres ?"),
    p("Triez la liste par montant restant. Si un seul client représente la moitié du retard, une conversation vaut mieux que dix messages. Cette concentration est aussi un risque en soi : notez-la."),
    h3("lire-ancien", "3. Que dit la tranche la plus ancienne ?"),
    p("Les plus de 90 jours ne se règlent pas avec un rappel standard. Vérifiez d’abord que la facture est exacte, que le client l’a bien reçue et qu’aucun avoir ni règlement partiel n’a été oublié. Une partie de la balance ancienne est souvent une erreur de saisie, pas un vrai impayé. Pour l’avoir, voir ",
      { href: "/blog/avoir-facture-maroc", label: "l’avoir de facture" },
      "."),
    h2("dso", "Le DSO : un repère sur 90 jours"),
    p("Le DSO, pour « days sales outstanding », exprime en jours le délai moyen que vos clients mettent à vous payer. La formule simple utilisée sur une période de 90 jours est : créances ouvertes ÷ ventes TTC des 90 derniers jours × 90. Les brouillons et les factures annulées sont exclus."),
    p("Exemple : 70 000 MAD de créances ouvertes et 252 000 MAD de ventes TTC sur 90 jours donnent un DSO de 25 jours. Suivi chaque mois, ce chiffre montre si les encaissements s’améliorent ou se dégradent, même quand le chiffre d’affaires varie."),
    p("Le DSO reste un indicateur de gestion. Il dépend du choix de la période et du poids des gros dossiers : ne le comparez pas avec celui d’une autre entreprise sans connaître sa méthode."),
    h2("loi", "Le lien avec les délais de paiement légaux"),
    p("La loi n° 69-21 encadre les délais de paiement entre entreprises. D’après le Bulletin officiel n° 7204 du 15 juin 2023, sans accord le délai est de 60 jours à compter de l’émission de la facture, et un délai convenu ne peut pas dépasser 120 jours ; le chapitre ne s’applique pas si le chiffre d’affaires annuel hors TVA est inférieur ou égal à 2 000 000 de dirhams. Le détail, le point de départ et l’amende sont dans ",
      { href: "/blog/delais-paiement-maroc-loi-69-21", label: "le guide sur la loi 69-21" },
      "."),
    p("Deux nuances pour la balance. D’abord, le délai légal se compte depuis l’émission de la facture, alors que la balance se calcule depuis l’échéance que vous avez saisie : une échéance trop lointaine, mal choisie, masque un dépassement. Ensuite, la balance concerne aussi des clients hors du champ de la loi, comme les particuliers : elle reste utile pour eux."),
    h2("exemple", "Exemple fictif : une balance au 7 décembre 2026"),
    {
      type: "example",
      kicker: "Exemple fictif",
      title: "Atlas Menuiserie SARL, cinq factures ouvertes",
      note: "Société et clients fictifs, montants en dirhams TTC, aucune donnée réelle. Retard calculé au 7 décembre 2026.",
      rows: [
        { label: "Facture 0412 — Client A", value: "18 000 MAD, échéance 20/12/2026", annotation: "Non échu. Aucune relance à ce stade ; l’échéance est notée dans l’agenda." },
        { label: "Facture 0398 — Client B", value: "24 000 MAD, échéance 30/11/2026", annotation: "7 jours de retard : tranche 0 à 30 jours. Rappel courtois avec la facture jointe." },
        { label: "Facture 0371 — Client C", value: "12 500 MAD, échéance 05/11/2026", annotation: "32 jours de retard : tranche 31 à 60 jours. Relance écrite et appel." },
        { label: "Facture 0344 — Client D", value: "9 000 MAD, échéance 20/09/2026", annotation: "78 jours de retard : tranche 61 à 90 jours. Proposer un échéancier écrit." },
        { label: "Facture 0301 — Client E", value: "6 500 MAD, échéance 15/08/2026", annotation: "114 jours de retard : plus de 90 jours. Vérifier la facture et décider de la suite." },
        { label: "Totaux", value: "Encours 70 000 MAD ; retard 52 000 MAD", annotation: "Avec 252 000 MAD de ventes TTC sur 90 jours, le DSO ressort à 25 jours. Plus des deux tiers du retard viennent des clients B et C, d’où l’ordre d’appel : B, C, puis D et E." },
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Laisser des factures sans échéance : elles ne figurent dans aucune tranche de retard."],
      ["Oublier de rattacher un règlement reçu : la balance garde alors une créance qui n’existe plus et déclenche une relance à tort."],
      ["Traiter le montant TTC entier d’une facture partiellement payée : seul le reste dû compte."],
      ["Lire seulement le total et ignorer la répartition par tranche."],
      ["Relancer au hasard plutôt que par montant et par ancienneté."],
      ["Confondre le DSO avec une règle de droit : c’est un repère interne."],
    ]),
    {
      type: "checklist",
      title: "Revue mensuelle de la balance âgée",
      items: [
        "Toutes les factures émises ont une échéance saisie.",
        "Les règlements reçus sont rattachés à leurs factures.",
        "Le retard hors non-échu est noté et comparé au mois précédent.",
        "Le client le plus lourd du retard est identifié.",
        "Les factures de plus de 90 jours sont relues une par une.",
        "Le DSO sur 90 jours est noté dans le tableau de suivi.",
        "Les relances du mois sont décidées par ordre de montant et d’ancienneté.",
      ],
    },
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le traitement d’une créance ancienne ou douteuse en comptabilité, l’éventuelle provision et le champ d’application de la loi n° 69-21 pour votre entreprise se décident sur votre dossier. Ce guide décrit une méthode de suivi, pas un avis comptable, fiscal ou juridique.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        "Dans ESSENTIEL, la page Balance âgée clients (module Facturation) liste les factures ouvertes avec leur échéance et le reste dû, et les range en six tranches : non échu, 0 à 30 jours, 31 à 60 jours, 61 à 90 jours, plus de 90 jours et sans échéance. Elle affiche l’encours, le retard et le DSO sur 90 jours, présenté comme un indicateur de gestion et non comme un ratio certifié. Une page Balance âgée fournisseurs existe aussi côté Achats. Les messages de relance se préparent dans votre messagerie. ESSENTIEL coûte ",
        `${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an. Voyez `,
        { href: "/logiciel-facturation-maroc", label: "le logiciel de facturation au Maroc" },
        ". Felexia est prêt pour la facture électronique : il produit des factures en PDF et XML et les archive. Cela ne signifie pas une connexion officielle à la DGI ni une signature électronique qualifiée.",
      ]],
    },
  ],
  questions: [
    {
      question: "Qu’est-ce qu’une balance âgée ?",
      answer: "C’est la liste des factures dont il reste un montant à encaisser, classées par ancienneté depuis l’échéance : non échu, 0 à 30 jours, 31 à 60 jours, 61 à 90 jours, plus de 90 jours. Les totaux par tranche montrent où se situe le retard.",
    },
    {
      question: "Comment calculer le DSO ?",
      answer: "Sur 90 jours : créances ouvertes ÷ ventes TTC des 90 derniers jours × 90. Avec 70 000 MAD ouverts et 252 000 MAD de ventes, le DSO est de 25 jours. C’est un repère de gestion, sans valeur légale.",
    },
    {
      question: "Que faire d’une facture sans échéance ?",
      answer: "Lui donner une échéance cohérente avec les conditions convenues avec le client. Sans date, la facture n’entre dans aucune tranche de retard et risque de ne jamais être relancée.",
    },
    {
      question: "La balance âgée est-elle liée à la loi 69-21 ?",
      answer: "Pas directement. La loi n° 69-21 fixe des délais de paiement entre entreprises et compte le délai depuis l’émission de la facture. La balance, elle, se calcule depuis l’échéance saisie. Elle aide à repérer les retards, mais elle ne vérifie pas le respect de la loi.",
    },
    {
      question: "Faut-il aussi une balance âgée fournisseurs ?",
      answer: "Oui, pour ce que vous devez à vos fournisseurs. Elle sert à planifier les décaissements et à ne pas dépasser les délais convenus. Le raisonnement est le même, vu de l’autre côté.",
    },
    {
      question: "La balance âgée est-elle dans l’essai Felexia ?",
      answer: `L’essai public de ${offer.trial} ouvre ESSENTIEL, qui comprend la facturation, les règlements et la page Balance âgée clients. Les devis, le stock et les ressources humaines sont dans PRO, sur devis.`,
    },
  ],
  cta: {
    label: `Essayez Felexia ${offer.trial}, sans carte bancaire`,
    href: "/login?mode=register",
    note: offer.offerPitch,
  },
  related: [
    { href: "/logiciel-facturation-maroc", label: "Logiciel de facturation au Maroc" },
    { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture impayée" },
    { href: "/blog/delais-paiement-maroc-loi-69-21", label: "Délais de paiement et loi 69-21" },
    { href: "/blog/suivi-tresorerie-pme-maroc", label: "Suivi de trésorerie d’une PME" },
  ],
  sources: [
    { label: "Secrétariat général du gouvernement — Bulletin officiel n° 7204 du 15 juin 2023 : dahir n° 1-23-40 portant promulgation de la loi n° 69-21 modifiant le code de commerce (délais de paiement : 60 jours sans accord, 120 jours au plus par convention, seuil de 2 000 000 de dirhams de chiffre d’affaires), lu le 30 novembre 2026 pour le guide dédié.", href: "https://www.sgg.gov.ma/BO/AR/3111/2023/BO_7204_Ar.pdf", consulted: "30/11/2026" },
    { label: "Felexia — page ESSENTIEL : facturation, règlements, achats et suivi de trésorerie simple ; devis, stock et paie dans PRO.", href: "/essentiel", consulted },
    { label: "Felexia — page Tarifs : ESSENTIEL à 99 MAD HT par mois ou 990 MAD HT par an, 2 mois offerts, essai de 15 jours sans carte bancaire, PRO sur devis.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Les règles évoluent : vérifiez auprès de l’administration ou de votre expert-comptable. Mis à jour le 7 décembre 2026.",
};

export default article;
