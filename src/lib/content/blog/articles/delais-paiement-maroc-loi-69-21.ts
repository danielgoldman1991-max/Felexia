import { publicOfferCopy } from "@/lib/content/blog/offers";
import { h2, h3, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "30/11/2026";

const article: BlogArticle = {
  slug: "delais-paiement-maroc-loi-69-21",
  path: "/blog/delais-paiement-maroc-loi-69-21",
  title: "Délais de paiement au Maroc, loi 69-21 | Felexia",
  description: "Loi 69-21 : 60 jours sans accord, 120 jours au plus, amende au Trésor et déclaration. Qui est concerné, comment compter à partir de la date de la facture.",
  h1: "Délais de paiement entre entreprises au Maroc (loi 69-21) : ce qu’il faut savoir",
  category: "facturation",
  publishedAt: "2026-11-30",
  updatedAt: "2026-11-30",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-cover-bleu-2454d8.webp",
    avif: "/images/blog/blog-cover-bleu-2454d8.avif",
    alt: "Illustration d’un calendrier de règlement et d’une facture, aux couleurs bleu et menthe de Felexia",
    width: 1600,
    height: 900,
  },
  essentials: [
    "La loi n° 69-21, dahir n° 1-23-40 du 25 mai 2023, Bulletin officiel n° 7204 du 15 juin 2023, remplace le chapitre « Délais de paiement » du code de commerce.",
    "Sans accord, le délai est de 60 jours à compter de l’émission de la facture. Un délai convenu ne peut pas dépasser 120 jours. Un décret de secteur peut aller jusqu’à 180 jours.",
    "Le chapitre ne s’applique pas si le chiffre d’affaires annuel hors TVA est inférieur ou égal à 2.000.000 de dirhams.",
    "L’amende, au profit du Trésor, se calcule sur le montant non payé, taxe comprise, facture par facture, et se verse avec la déclaration électronique sur SIMPL-Délais de paiement.",
  ],
  introduction: [
    "Une facture émise après la fin du mois déplace le point de départ du délai et peut déclencher une amende versée au Trésor. La loi n° 69-21 le dit dans le code de commerce. ",
    "Ce guide relit le Bulletin officiel n° 7204 du 15 juin 2023 et le rappel de la Direction générale des impôts du 21 mars 2025. Les messages de relance sont dans ",
    { href: "/blog/relance-facture-impayee-maroc", label: "Relancer une facture impayée" },
    ". Ici : le délai, le point de départ, l’amende et la déclaration.",
  ],
  blocks: [
    h2("texte", "Quel texte est en vigueur au 30 novembre 2026 ?"),
    p("Le dahir n° 1-23-40 du 5 kaada 1444 (25 mai 2023) promulgue la loi n° 69-21, qui change la loi n° 15-95 formant code de commerce et édicte des dispositions transitoires. Le texte arabe a été lu le 30 novembre 2026 dans l’édition générale du Bulletin officiel n° 7204 du 26 kaada 1444 (15 juin 2023), pages 5158 et suivantes, sur sgg.gov.ma. L’article premier abroge et remplace le chapitre III du titre IV du livre I, intitulé « Délais de paiement »."),
    p("L’article 78-1 vise les opérations entre commerçants qui ont un siège social, un domicile fiscal ou un établissement au Maroc. Les conditions de paiement doivent être communiquées, par tout moyen qui en prouve la réception, à tout commerçant qui les demande avant de conclure. Le chapitre s’étend aux délégataires de droit privé d’un service public et aux établissements publics qui exercent habituellement les activités commerciales du code. Il n’atteint pas les personnes dont le chiffre d’affaires annuel hors TVA est inférieur ou égal à deux millions (2.000.000) de dirhams."),
    p("L’article 2 applique ces règles aux factures émises à compter du premier jour du mois suivant la publication, soit le 1er juillet 2023. L’amende, la déclaration et les articles 78-3 à 78-10 suivent ensuite le chiffre d’affaires, comme le second tableau le reprend. Ce guide ne traite aucun projet de loi de finances comme s’il était déjà une loi."),
    h2("delais", "Comment compter 60, 120 ou 180 jours ?"),
    p("L’article 78-2 fixe deux durées. À défaut d’accord, le délai est de soixante (60) jours à compter de la date d’émission de la facture. Un délai convenu ne peut pas dépasser cent vingt (120) jours, toujours à compter de cette date. Pour les établissements publics visés à l’article 78-1, ces deux délais courent à compter de la date de constatation du service fait, définie par les textes réglementaires en vigueur."),
    p("La facture doit être émise au plus tard le dernier jour du mois de la livraison, des travaux ou de la prestation. Si elle ne l’est pas, le délai part quand même, à compter de la fin de ce mois. Une facture en retard ne recule pas l’échéance : elle raccourcit le temps utile. Les mentions du document sont rappelées dans ",
      { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions obligatoires d’une facture au Maroc" },
      "."),
    p("Lorsque les parties conviennent de transactions périodiques d’au plus un mois, les deux délais partent du premier jour du mois suivant. Pour certains secteurs, un décret pris après consultation du Conseil de la concurrence peut fixer un délai d’au plus cent quatre-vingts (180) jours, sur la base d’accords professionnels et d’études objectives. Au 30 novembre 2026, ce guide ne dresse pas la liste des secteurs : le décret applicable se vérifie dans le Bulletin officiel."),
    {
      type: "table",
      caption: "Point de départ du délai (article 78-2)",
      columns: ["Situation", "Durée", "Le délai part de"],
      rows: [
        ["Pas d’accord", "60 jours", "La date d’émission de la facture"],
        ["Délai convenu", "120 jours au plus", "La date d’émission de la facture"],
        ["Établissement public visé à l’article 78-1", "60 ou 120 jours au plus", "La constatation du service fait"],
        ["Facture émise après la fin du mois de livraison, des travaux ou de la prestation", "Le délai ci-dessus", "La fin de ce mois"],
        ["Transactions périodiques d’au plus un mois, convenues entre les parties", "60 ou 120 jours au plus", "Le premier jour du mois suivant"],
        ["Secteur pour lequel un décret a été pris", "180 jours au plus", "Le point prévu par le décret et l’article 78-2"],
      ],
    },
    h2("amende-declaration", "Quelle amende, et quelle déclaration ?"),
    h3("amende", "L’amende au profit du Trésor"),
    p("L’article 78-3 institue, sous réserve de l’article 690 du code, que ce guide ne paraphrasera pas, une amende au profit du Trésor pour chaque infraction à l’article 78-2. Le taux est celui du taux directeur de Bank Al-Maghrib à la clôture du premier mois de retard, plus 0,85 % par mois ou fraction de mois supplémentaire. L’assiette est le montant non payé dans les délais, facture par facture, taxe comprise. Aucun montant n’est calculé ici : le taux directeur se relève, pour le mois concerné, sur le site de Bank Al-Maghrib."),
    p("L’amende se paie spontanément, avec la déclaration de l’article 78-4. Elle est suspendue pour les factures en litige portées devant le tribunal, jusqu’à une décision passée en force de chose jugée, et reste due sur les sommes exigibles après le jugement. Le créancier conserve le droit de demander réparation du retard, conformément à la législation en vigueur."),
    h3("declaration", "La déclaration électronique"),
    p("L’article 78-4 impose, lorsque le chiffre d’affaires hors TVA dépasse deux millions de dirhams, une déclaration électronique, selon le modèle de l’administration, avant la fin du mois qui suit chaque trimestre. L’absence de factures hors délai n’en dispense pas. Un état détaillé l’accompagne : factures, dates, montants taxe comprise, échéances, règlements hors délai, amende, et factures en litige. La concordance de cet état est visée par le commissaire aux comptes si le chiffre d’affaires annuel de la dernière année comptable, hors TVA, est égal ou supérieur à cinquante millions de dirhams ; sinon par un expert-comptable ou un comptable agréé."),
    p("Sur le portail de la Direction générale des impôts, le service s’appelle SIMPL-Délais de paiement, distinct de l’export SIMPL-TVA décrit dans ",
      { href: "/blog/declaration-tva-export-simpl", label: "Déclaration de TVA et export SIMPL-TVA" },
      ". L’article 78-5 confie réception, contrôle, réclamations et recouvrement à l’autorité gouvernementale chargée des finances, ou à la personne qu’elle délègue."),
    p("L’article 2 échelonne ensuite l’amende et la déclaration selon le chiffre d’affaires de la dernière année financière clôturée, repris dans le tableau ci-dessous. L’amende de l’article 78-3 ne s’applique pas aux factures émises avant le 1er janvier 2025 dont le montant, taxe comprise, est inférieur ou égal à dix mille (10.000) dirhams."),
    p("Pour un chiffre d’affaires n’excédant pas cinquante millions de dirhams hors TVA, l’article 2 prévoit une déclaration annuelle au titre de 2024 et de 2025, avant le 1er avril 2025 puis le 1er avril 2026. Le 21 mars 2025, la Direction générale des impôts a rappelé ce dépôt 2024 et maintenu la déclaration trimestrielle au-delà de cinquante millions. Au 30 novembre 2026, aucun avis plus récent n’a été relevé sur finances.gov.ma : le rythme après 2025 se confirme dans le texte, auprès de votre conseil et sur SIMPL-Délais de paiement."),
    {
      type: "table",
      caption: "Champ d’application (articles 78-1 et 2)",
      columns: ["Chiffre d’affaires annuel hors TVA", "Chapitre", "Amende et déclaration (art. 78-3 à 78-10)"],
      rows: [
        ["Inférieur ou égal à 2.000.000 DH", "Non", "Sans objet"],
        ["De plus de 2.000.000 à 10.000.000 DH inclus", "Oui", "Factures depuis le 1er janvier 2025 ; déclaration annuelle 2025 avant le 1er avril 2026"],
        ["De plus de 10.000.000 à 50.000.000 DH inclus", "Oui", "Factures depuis le 1er janvier 2024 ; déclarations annuelles 2024 et 2025, avant le 1er avril 2025 puis 2026"],
        ["Supérieur à 50.000.000 DH", "Oui", "Factures depuis le 1er juillet 2023 ; déclaration trimestrielle, rappelée le 21 mars 2025"],
      ],
    },
    h2("pratique", "Que peut faire une PME dans sa facturation ?"),
    p("Le texte part de la facture. L’émettre avant la fin du mois de la livraison, des travaux ou de la prestation, c’est garder le délai complet. Noter par écrit le délai convenu, s’il existe, et vérifier qu’il ne dépasse pas 120 jours, c’est éviter un accord inapplicable. Suivre, facture par facture, la date d’émission, l’échéance, le montant taxe comprise et le règlement, c’est préparer l’état de la déclaration, y compris lorsqu’aucune pièce n’est en retard."),
    p("Cette tenue n’est pas un dépôt fait à votre place. Vous restez responsable de la déclaration sur SIMPL-Délais de paiement et du versement de l’amende, le cas échéant, avec votre conseil. Un logiciel de facturation relie la pièce, l’échéance et le règlement, au lieu d’un tableur à part. Le périmètre ESSENTIEL est décrit sur ",
      { href: "/logiciel-facturation-maroc", label: "Logiciel de facturation au Maroc" },
      "."),
    p("Mettre de l’ordre dans les dates, les montants et les identifiants aide aussi à être prêt pour la facture électronique : un PDF, un XML et une archive, sans connexion officielle à la DGI. Ce n’est pas une obligation née de la loi 69-21, et aucun décret d’application de l’article 145-IX n’est invoqué ici."),
    {
      type: "checklist",
      title: "Avant la prochaine échéance",
      items: [
        "Relire les conditions de paiement remises avant la transaction, et le délai écrit s’il existe.",
        "Vérifier qu’un délai convenu n’excède pas 120 jours à compter de l’émission, sauf décret de secteur.",
        "Émettre la facture au plus tard le dernier jour du mois de la livraison, des travaux ou de la prestation.",
        "Noter, pour chaque facture, la date d’émission, l’échéance, le montant taxe comprise et le règlement.",
        "Séparer les factures en litige devant le tribunal : elles figurent dans l’état, l’amende est suspendue.",
        "Confirmer votre seuil de chiffre d’affaires et le calendrier de déclaration avec votre conseil, puis utiliser le modèle SIMPL-Délais de paiement, distinct de l’export SIMPL-TVA.",
      ],
    },
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le seuil de deux millions de dirhams, les paliers transitoires et le visa du commissaire aux comptes, de l’expert-comptable ou du comptable agréé se jugent sur votre dossier. Le taux directeur se relève à la date du retard. Ce guide ne dépose pas la déclaration.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        "Dans ESSENTIEL, vous tenez les clients, les factures, les avoirs et les règlements, ainsi que les achats, la banque et la caisse. Felexia est prêt pour la facture électronique : après activation par l’administrateur, le logiciel produit un PDF et un XML, puis les archive. Cela ne signifie pas une connexion officielle à la DGI, ni le dépôt de la déclaration des délais de paiement. Devis, commandes et stock sont dans PRO. Voir ",
        { href: "/logiciel-facturation-maroc", label: "le logiciel de facturation au Maroc" },
        ". ",
        offer.offerPitch,
      ]],
    },
  ],
  questions: [
    {
      question: "Ma petite entreprise est-elle concernée par la loi 69-21 ?",
      answer: "Le chapitre ne s’applique pas si votre chiffre d’affaires annuel hors TVA est inférieur ou égal à deux millions de dirhams. Au-delà, il s’applique aux opérations entre commerçants établis au Maroc, ainsi qu’à certaines personnes délégataires ou établissements publics. L’amende et la déclaration suivent le calendrier transitoire de l’article 2, selon votre dernière année clôturée.",
    },
    {
      question: "Le délai part-il de la livraison ou de la facture ?",
      answer: "En principe, de la date d’émission : 60 jours sans accord, 120 jours au plus si un délai est convenu. Si la facture n’est pas émise avant la fin du mois de la livraison, des travaux ou de la prestation, le délai part de la fin de ce mois. Pour un établissement public visé à l’article 78-1, il part de la constatation du service fait. Pour des transactions périodiques d’au plus un mois, convenues entre les parties, il part du premier jour du mois suivant.",
    },
    {
      question: "Dois-je déclarer s’il n’y a aucune facture en retard ?",
      answer: "Oui, si vous êtes soumis à l’article 78-4. Le texte dit que l’absence de factures non payées dans les délais n’exonère pas de la déclaration. Le rappel de la Direction générale des impôts du 21 mars 2025 le répète. Le dépôt se fait par voie électronique, sur SIMPL-Délais de paiement.",
    },
    {
      question: "Comment est calculée l’amende ?",
      answer: "Sur le montant non payé dans les délais, facture par facture, taxe comprise. Le taux est celui du taux directeur de Bank Al-Maghrib à la clôture du premier mois de retard, plus 0,85 % par mois ou fraction de mois supplémentaire. Elle se verse avec la déclaration. Ce guide ne publie pas de montant calculé. L’amende est suspendue tant qu’une facture est en litige devant le tribunal, jusqu’à une décision définitive.",
    },
    {
      question: "Felexia dépose-t-il la déclaration des délais de paiement ?",
      answer: `Non. Felexia permet de tenir les factures, les avoirs et les règlements, et d’être prêt pour la facture électronique au sens du PDF, du XML et de l’archivage. Le dépôt sur SIMPL-Délais de paiement, et le versement de l’amende le cas échéant, restent les vôtres, avec votre conseil. ESSENTIEL est à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an. L’essai dure ${offer.trial}, sans carte bancaire. PRO est sur devis.`,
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
    { href: "/blog/mentions-obligatoires-facture-maroc", label: "Mentions obligatoires d’une facture" },
    { href: "/blog/declaration-tva-export-simpl", label: "Déclaration de TVA et export SIMPL-TVA" },
  ],
  sources: [
    { label: "Secrétariat général du gouvernement — Bulletin officiel, édition générale n° 7204 du 26 kaada 1444 (15 juin 2023), fichier « BO_7204_Ar.pdf ». Dahir n° 1-23-40 du 5 kaada 1444 (25 mai 2023) portant promulgation de la loi n° 69-21, pages 5158 et suivantes. Articles 78-1 à 78-10 du code de commerce, tels que remplacés par l’article premier, et articles 2 et 3 de la loi. Texte arabe authentique lu le 30 novembre 2026.", href: "https://www.sgg.gov.ma/BO/AR/3111/2023/BO_7204_Ar.pdf", consulted },
    { label: "Ministère de l’économie et des finances — actualité du 21 mars 2025, « Déclaration relative aux délais de paiement des transactions commerciales avant le 1er avril 2025 ». Rappel de la Direction générale des impôts sur la déclaration annuelle 2024, la déclaration trimestrielle au-delà de 50 millions de dirhams hors TVA, l’amende à compter du 1er janvier 2025 y compris pour les factures d’un montant inférieur ou égal à 10.000 dirhams, et l’obligation de déclarer même sans facture hors délai. Référence : loi n° 69-21. Service cité : SIMPL-Délais de paiement sur tax.gov.ma.", href: "https://www.finances.gov.ma/fr/pages/detail-actualite.aspx?fiche=7218", consulted },
    { label: "Direction générale des impôts — page Documentation fiscale, notes circulaires. Rubrique « Autres notes circulaires » : « Note Circulaire N° 734 relative aux dispositions de la Loi N°69-21 », relevée le 30 novembre 2026. Ce guide ne reprend pas de développement de la note au-delà de son intitulé officiel, le fichier n’ayant pas été ouvert depuis cette page le jour de la rédaction.", href: "https://www.tax.gov.ma/wps/portal/DGI/Documentation-fiscale/Notes-circulaires", consulted },
    { label: "Direction générale des impôts — page Téléservices. L’actualité du 21 mars 2025 indique le chemin Téléservices SIMPL / Espace professionnels / SIMPL-Délais de paiement, distinct de l’export SIMPL-TVA.", href: "https://portail.tax.gov.ma/wps/portal/DGI/Teleservices", consulted },
    { label: "Felexia — page Logiciel de facturation au Maroc, pour le quotidien de la facture, des avoirs et des règlements cité dans l’encadré.", href: "/logiciel-facturation-maroc", consulted },
    { label: "Felexia — page ESSENTIEL : clients, factures avec articles ou lignes libres, avoirs, règlements, ICE sur le PDF, achats, banque et caisse. Devis, commandes et stock dans PRO.", href: "/essentiel", consulted },
    { label: "Felexia — page Tarifs, le 6 décembre 2026 : ESSENTIEL à 99 HT MAD par mois ou 990 HT MAD par an, 2 mois offerts, essai de 15 jours sans carte bancaire. PRO sur devis.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Les règles évoluent : vérifiez auprès de l’administration fiscale ou de votre expert-comptable. Mis à jour le 6 décembre 2026.",
};

export default article;
