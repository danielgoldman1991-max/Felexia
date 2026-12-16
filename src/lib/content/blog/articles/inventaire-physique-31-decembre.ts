import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, h3, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "16/12/2026";

const article: BlogArticle = {
  slug: "inventaire-physique-31-decembre",
  path: "/blog/inventaire-physique-31-decembre",
  title: "Inventaire au 31 décembre : compter le stock | Felexia",
  description: "Inventaire de fin d’exercice : compter les quantités, expliquer l’écart et garder les feuilles. L’article 145-II du CGI, un exemple fictif en dirhams.",
  h1: "Inventaire physique au 31 décembre : compter le stock avant la clôture",
  category: "stock-achats",
  publishedAt: "2026-12-14",
  updatedAt: "2026-12-14",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-inventaire-physique-31-decembre.webp",
    avif: "/images/blog/blog-inventaire-physique-31-decembre.avif",
    alt: "Étagères d’un dépôt, un emplacement entouré et une feuille de comptage, en bleu nuit et menthe",
    width: 1600,
    height: 900,
  },
  essentials: [
    "L’article 145-II du Code général des impôts, édition 2026, demande un inventaire détaillé en quantités et en valeurs à la fin de chaque exercice comptable. Le 31 décembre n’est cette date que si votre exercice se termine ce jour-là.",
    "On compte ce qui est là. On ne réécrit pas l’historique des mouvements pour faire coïncider le chiffre avec l’étagère.",
    "La feuille de comptage donne des quantités, un lieu et une date. La méthode de valorisation se décide avec l’expert-comptable.",
    "Les feuilles et le livre d’inventaire se conservent dix ans, avec les autres documents comptables, au lieu d’imposition (article 211).",
  ],
  introduction: [
    "En décembre, beaucoup d’entreprises comptent le dépôt parce que « c’est la fin de l’année ». Le texte, lui, parle de la fin de l’exercice comptable. Si le vôtre se clôt le 31 décembre, c’est bien le moment. S’il se clôt un autre jour, le même travail se fait à cette autre date, pas par habitude du calendrier.",
    "Ce guide décrit le comptage : figer les mouvements, noter les quantités, expliquer l’écart, ranger les feuilles. Il ne refait pas les cinq indicateurs de pilotage, qui sont dans ",
    { href: "/blog/rupture-surstock-indicateurs-stock-pme", label: "Rupture et surstock : 5 indicateurs simples" },
    ". La façon d’enregistrer une entrée, une sortie ou un transfert est dans ",
    { href: "/blog/mouvements-stock-pme", label: "Mouvements de stock d’une PME" },
    ".",
  ],
  blocks: [
    h2("texte", "Ce que l’article 145-II demande, et à qui"),
    p("L’édition 2026 du Code général des impôts, fichier ouvert le 16 décembre 2026 sur le site du ministère de l’Économie et des Finances, écrit à l’article 145-II : les contribuables sont tenus d’établir, à la fin de chaque exercice comptable, des inventaires détaillés, en quantités et en valeurs, des marchandises, des produits divers, des emballages ainsi que des matières consommables qu’ils achètent en vue de la revente ou pour les besoins de l’exploitation."),
    p("Deux limites se lisent dans le même article. Le paragraphe XI écarte l’article 145 pour les personnes physiques dont le revenu professionnel est déterminé selon le régime de la contribution professionnelle unique ou celui de l’auto-entrepreneur, sous réserve de l’adresse électronique du paragraphe X. Le paragraphe VI, pour le résultat net simplifié, redemande à la fin de chaque exercice des inventaires détaillés des stocks, en quantités et en valeurs, des marchandises, produits, emballages et matières consommables achetés en vue de la revente ou pour les besoins de la profession. Ce n’est pas une deuxième méthode : c’est le même travail, rappelé pour ce régime."),
    p("Le texte ne dit pas « le 31 décembre » pour toutes les entreprises. Il dit « à la fin de chaque exercice comptable ». Une société dont l’exercice se termine le 30 juin fait cet inventaire au 30 juin. Le calendrier de décembre de ce guide vise celles dont la clôture tombe le 31 décembre 2026."),
    h2("avant", "Avant d’ouvrir un carton : figer ce qui bouge"),
    p("Un comptage fait pendant que des camions partent et que des réceptions arrivent mélange deux instants. Le chiffre compté ne correspond plus à la quantité attendue, et l’écart n’apprend rien. Le geste utile est de choisir une heure, de terminer les bons en cours, puis de ne plus bouger la marchandise de l’emplacement compté tant que la feuille n’est pas remplie."),
    h3("attendu", "La quantité attendue vient des mouvements, pas de la mémoire"),
    p("Avant le comptage, on imprime ou on note, par article et par emplacement, la quantité que les mouvements donnent à cette heure. Réceptions saisies pour la quantité livrée, pas pour la quantité commandée. Sorties rattachées à un bon. Transferts qui ne font pas sortir la marchandise de l’entreprise. Si cette base est fausse, le comptage le plus soigneux produira un écart inexplicable."),
    p("Les indicateurs de stock de sécurité ou de rotation ne remplacent pas cette liste. Ils servent à commander pendant l’année. L’inventaire, lui, constate ce qui est présent à une date."),
    h2("compter", "Compter, écrire, puis chercher la cause"),
    p("Chaque ligne de la feuille porte l’article, l’emplacement, la quantité comptée, le nom de la personne qui a compté et l’heure. Deux personnes valent mieux qu’une sur les articles chers ou nombreux : l’une compte, l’autre écrit. On ne « corrige » pas la feuille pour qu’elle colle au chiffre attendu."),
    p("L’écart est la quantité comptée moins la quantité attendue. Un écart négatif veut dire qu’il manque des pièces par rapport aux mouvements. Un écart positif veut dire qu’il y en a plus. Avant d’enregistrer une correction, on relit les bons de la période : réception sur le mauvais emplacement, livraison partie sans sortie, retour client remis en rayon sans saisie. Quand la cause est trouvée, on saisit le mouvement manquant, daté. Quand elle ne l’est pas, on enregistre une correction datée, avec son motif. On n’efface pas l’historique."),
    h2("valeurs", "Les valeurs : une colonne pour l’expert-comptable, pas un choix improvisé"),
    p("L’article 145-II demande des quantités et des valeurs. Il ne choisit pas, dans ce paragraphe, la méthode qui transforme une quantité en dirhams. Écrire sur la feuille le dernier prix d’achat connu aide le dossier. Présenter ce produit comme « la valeur du stock » sans l’avis de l’expert-comptable va plus loin que le texte. Les articles dormants, les dépréciations et les écarts importants se traitent sur le dossier, pas dans une case libre."),
    p("L’article 211 demande de conserver pendant dix ans, au lieu où le contribuable est imposé, les documents comptables nécessaires au contrôle, notamment le livre d’inventaire et les inventaires détaillés s’ils ne sont pas recopiés intégralement sur ce livre, ainsi que les doubles des factures de vente ou des tickets de caisse. Une feuille de comptage signée fait partie de ce dossier. La jeter après avoir saisi un chiffre unique fait perdre la preuve du comptage."),
    h2("exemple", "Un exemple chiffré"),
    p("Les noms, l’ICE et les montants sont fictifs. Le taux de 20 % cité plus bas est le taux normal de l’article 99-A de la même édition ; il ne s’applique pas à toutes les opérations."),
    {
      type: "example",
      kicker: "Exemple fictif",
      title: "Boiserie Anfa compte ses panneaux le 31 décembre à 18 h",
      note: "Société, articles et prix fictifs. Le prix d’achat unitaire n’est pas une méthode de valorisation.",
      rows: [
        { label: "Entreprise", value: "Boiserie Anfa SARL, Casablanca", annotation: "ICE de démonstration 000000000000000. Exercice clos le 31 décembre." },
        { label: "Heure d’arrêt", value: "31/12/2026, 18 h", annotation: "Plus aucune réception ni livraison sur l’emplacement Magasin tant que la feuille n’est pas close." },
        { label: "Panneaux MDF, attendus", value: "Magasin 48, Dépôt 30", annotation: "Quantités issues des mouvements saisis, pas d’un souvenir." },
        { label: "Panneaux comptés", value: "Magasin 45, Dépôt 30", annotation: "Écart : −3 au Magasin, 0 au Dépôt." },
        { label: "Cause trouvée", value: "3 panneaux livrés l’après-midi", annotation: "Le bon de livraison existait, la sortie n’était pas saisie. On enregistre la sortie, on ne change pas la feuille." },
        { label: "Prix d’achat unitaire noté", value: "180 MAD HT", annotation: "3 × 180 = 540 MAD HT de marchandises déjà parties. Ce n’est pas la valeur comptable du stock restant." },
        { label: "Après correction", value: "Magasin attendu 45, compté 45", annotation: "L’écart disparaît parce que le mouvement manquant est saisi, pas parce qu’on a arrondi." },
      ],
    },
    p("Si les trois panneaux n’avaient correspondu à aucun bon, la feuille aurait gardé l’écart de −3 et une correction datée, avec le motif « écart inexpliqué au 31 décembre ». Le prix de 180 MAD HT resterait une information pour l’expert-comptable, pas le choix d’une dépréciation."),
    {
      type: "checklist",
      title: "Checklist de l’inventaire de clôture",
      items: [
        "La date de clôture de l’exercice est confirmée : 31 décembre, ou un autre jour.",
        "Les réceptions et les sorties jusqu’à l’heure du comptage sont saisies pour les quantités réelles.",
        "La quantité attendue est imprimée par article et par emplacement avant de compter.",
        "Chaque feuille porte l’article, l’emplacement, la quantité, le nom et l’heure.",
        "Les écarts sont expliqués par un mouvement manquant, ou enregistrés avec une date et un motif.",
        "Le prix unitaire noté est présenté comme une information, pas comme la valorisation définitive.",
        "Les feuilles sont rangées avec le livre d’inventaire, pour la durée de l’article 211.",
        "L’expert-comptable reçoit les quantités, les écarts et les feuilles, pas un seul total.",
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Compter le 31 décembre alors que l’exercice se clôt un autre jour, ou l’inverse."],
      ["Compter pendant que des livraisons partent encore."],
      ["Remplacer la quantité attendue par la quantité comptée sans garder l’écart."],
      ["Valoriser seul le stock avec le dernier prix d’achat et le présenter comme la valeur officielle."],
      ["Jeter les feuilles une fois le total saisi."],
      ["Reprendre les seuils de réapprovisionnement à la place du comptage physique."],
    ]),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "La valorisation, le traitement d’un écart important, les stocks dépréciés et la présentation dans les comptes se décident sur votre dossier. L’article 145-II demande des quantités et des valeurs ; il ne choisit pas la méthode dans le paragraphe lu. Le régime de la contribution professionnelle unique et celui de l’auto-entrepreneur sont hors de l’article 145, sauf l’adresse électronique.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        `Dans Felexia PRO, sur devis, l’inventaire physique se fait par sessions de comptage : un emplacement, les quantités constatées, l’écart, et l’historique des entrées, sorties et transferts. L’essai public de ${offer.trial}, sans carte bancaire, ouvre ESSENTIEL à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an. Il couvre les factures, les achats, les règlements et la TVA. Il n’ouvre pas le stock. Voyez `,
        { href: "/logiciel-gestion-stock-maroc", label: "le logiciel de gestion de stock" },
        " et ",
        { href: "/pro", label: "Felexia PRO" },
        ".",
      ]],
    },
  ],
  questions: [
    {
      question: "Faut-il inventorier le stock le 31 décembre ?",
      answer: "L’article 145-II de l’édition 2026 demande un inventaire détaillé en quantités et en valeurs à la fin de chaque exercice comptable. Le 31 décembre est cette date seulement si votre exercice se termine ce jour-là.",
    },
    {
      question: "Que doit contenir l’inventaire ?",
      answer: "Le paragraphe II vise les marchandises, les produits divers, les emballages et les matières consommables achetés en vue de la revente ou pour les besoins de l’exploitation, en quantités et en valeurs. Le paragraphe ne fixe pas la méthode de valorisation.",
    },
    {
      question: "Peut-on corriger un écart en changeant le solde sans trace ?",
      answer: "Mieux vaut retrouver le mouvement manquant ou enregistrer une correction datée, avec son motif. L’article 211 demande de conserver les inventaires détaillés et le livre d’inventaire pendant dix ans au lieu d’imposition.",
    },
    {
      question: "Les auto-entrepreneurs doivent-ils faire cet inventaire ?",
      answer: "L’article 145-XI écarte l’article 145 pour les personnes physiques au régime de la contribution professionnelle unique ou de l’auto-entrepreneur, sous réserve de l’adresse électronique du paragraphe X. Le cas se confirme avec le conseil.",
    },
    {
      question: "L’inventaire physique est-il dans l’essai gratuit de Felexia ?",
      answer: "Non. Les sessions de comptage, les emplacements et les mouvements sont dans PRO, sur devis. L’essai de 15 jours sans carte bancaire ouvre ESSENTIEL : factures, achats, règlements et TVA.",
    },
  ],
  cta: {
    label: "Découvrir Felexia PRO",
    href: "/pro",
    note: `L’inventaire physique par sessions de comptage est dans PRO, sur devis. L’essai public ne donne pas accès à PRO. ${offer.offerPitch}`,
  },
  related: [
    { href: "/logiciel-gestion-stock-maroc", label: "Logiciel de gestion de stock au Maroc" },
    { href: "/blog/mouvements-stock-pme", label: "Mouvements de stock d’une PME" },
    { href: "/blog/rupture-surstock-indicateurs-stock-pme", label: "Rupture et surstock : 5 indicateurs" },
    { href: "/blog/commande-fournisseur-circuit-achats-pme-maroc", label: "Commande fournisseur : du besoin à la réception" },
  ],
  sources: [
    { label: "Ministère de l’Économie et des Finances — Code général des impôts, édition 2026, fichier « CGI-2026-FR.pdf » (6 417 906 octets, dernière modification indiquée le 5 janvier 2026). Article 145-II (inventaires détaillés en quantités et en valeurs à la fin de chaque exercice comptable), 145-VI-2° (régime du résultat net simplifié), 145-XI (exclusion de la contribution professionnelle unique et de l’auto-entrepreneur, sauf l’adresse électronique), 211 (conservation dix ans, livre d’inventaire et inventaires détaillés) et 99-A (taux normal de 20 %).", href: "https://www.finances.gov.ma/Publication/dgi/2025/CGI-2026-FR.pdf", consulted },
    { label: "Felexia — page Logiciel de gestion de stock : emplacements, mouvements et alerte sous le seuil.", href: "/logiciel-gestion-stock-maroc", consulted },
    { label: "Felexia — page PRO : inventaire physique par sessions de comptage, stock multi-emplacements ; PRO sur devis.", href: "/pro", consulted },
    { label: "Felexia — page Tarifs : ESSENTIEL à 99 MAD HT par mois ou 990 MAD HT par an, essai de 15 jours sans carte bancaire.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Les règles évoluent : vérifiez auprès de l’administration ou de votre expert-comptable. Mis à jour le 14/12/2026.",
};

export default article;
