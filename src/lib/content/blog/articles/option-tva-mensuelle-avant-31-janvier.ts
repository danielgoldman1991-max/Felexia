import { publicOfferCopy } from "@/lib/content/blog/offers";
import { bullets, h2, h3, p, type BlogArticle } from "@/lib/content/blog/types";

const offer = publicOfferCopy();
const consulted = "17/12/2026";

const article: BlogArticle = {
  slug: "option-tva-mensuelle-avant-31-janvier",
  path: "/blog/option-tva-mensuelle-avant-31-janvier",
  title: "TVA mensuelle : demander avant le 31 janvier | Felexia",
  description: "TVA : qui peut demander le régime mensuel avant le 31 janvier, et qui peut opter pour les débits avant le 1er janvier. Articles 95 et 108, exemple fictif.",
  h1: "Déclaration mensuelle de TVA : la demande avant le 31 janvier",
  category: "tva-fiscalite",
  publishedAt: "2026-12-17",
  updatedAt: "2026-12-17",
  author: "My Abdelaziz Hadigui, fondateur de Felexia",
  featured: true,
  cover: {
    webp: "/images/blog/blog-option-tva-mensuelle-avant-31-janvier.webp",
    avif: "/images/blog/blog-option-tva-mensuelle-avant-31-janvier.avif",
    alt: "Douze pastilles de mois, la première en or, à côté d’une déclaration, en bleu et menthe",
    width: 1600,
    height: 900,
  },
  essentials: [
    "L’article 108-I de l’édition 2026 du CGI impose la déclaration mensuelle si le chiffre d’affaires taxable de l’année écoulée atteint ou dépasse 1 000 000 de dirhams.",
    "En dessous de ce seuil, et dans les autres cas du 108-II, le régime est trimestriel. Ces contribuables peuvent demander le mensuel avant le 31 janvier.",
    "L’article 95 place le fait générateur à l’encaissement. L’option pour les débits se déclare avant le 1er janvier, ou dans les 30 jours du début d’activité.",
    "Ce sont deux décisions distinctes. Le jour du dépôt de la déclaration, lui, est déjà décrit dans le guide du 16 décembre.",
  ],
  introduction: [
    "Deux dates approchent, et elles ne portent pas sur la même chose. L’une décide si vous déclarez la TVA chaque mois ou chaque trimestre. L’autre décide si la taxe suit l’encaissement ou la facture. Les confondre mène à une demande inutile, ou à une demande trop tardive.",
    "Le réglage du logiciel, encaissement ou débits, est expliqué dans ",
    { href: "/blog/tva-encaissement-ou-debits-maroc", label: "TVA à l’encaissement ou sur les débits" },
    ". Il ne choisit pas votre régime. Le jour où la déclaration se dépose est dans ",
    { href: "/blog/loi-finances-2027-apres-le-vote", label: "le guide du 16 décembre" },
    ". Ici : qui peut demander quoi, et avant quelle date écrite dans le code.",
  ],
  blocks: [
    h2("deux-decisions", "Deux options, deux articles, deux dates"),
    p("L’article 107 dit que l’imposition se fait soit sous le régime de la déclaration mensuelle, soit sous celui de la déclaration trimestrielle. L’article 95 dit que le fait générateur est l’encaissement du prix, sauf option pour les débits. La périodicité et le fait générateur ne se remplacent pas. On peut être au trimestriel et à l’encaissement, au mensuel et à l’encaissement, ou au mensuel et aux débits. Le code lu ne présente pas ces combinaisons dans un tableau. Il les écrit dans deux articles séparés."),
    p("Le 17 décembre 2026, la page d’accueil du Secrétariat général du gouvernement indique encore comme dernier Bulletin officiel celui du 19 novembre 2026. Les phrases citées ici sont celles de l’édition 2026 du Code général des impôts, fichier du ministère ouvert pour ce guide. Elles ne sont pas une lecture de la loi de finances 2027, dont le PDF annoncé par la presse n’a pas été ouvert. Si ce texte, une fois lu, modifie les articles 95 ou 108, c’est lui qui primera."),
    h2("deja-mensuel", "Qui est déjà au régime mensuel, sans demande"),
    p("L’article 108-I impose la déclaration mensuelle à deux catégories. La première : les contribuables dont le chiffre d’affaires taxable réalisé au cours de l’année écoulée atteint ou dépasse un million (1 000 000) de dirhams. La seconde : toute personne qui n’a pas d’établissement au Maroc et y effectue des opérations imposables."),
    p("Pour une demande examinée en janvier 2027, l’année écoulée est, dans la lecture ordinaire de la phrase, l’année 2026. Le paragraphe ne dit pas « 2026 » en toutes lettres. Le chiffre se reprend sur votre déclaration, avec votre expert-comptable. Franchir le million ne se décide pas au feeling de décembre."),
    p("Si vous êtes déjà dans le 108-I, la demande « avant le 31 janvier » du paragraphe II ne vous sert pas à devenir mensuel : vous l’êtes. Elle ne vous sert pas non plus, dans le texte lu, à redevenir trimestriel."),
    h2("demande", "Qui peut demander le mensuel avant le 31 janvier"),
    p("L’article 108-II place sous le régime trimestriel : 1° les contribuables dont le chiffre d’affaires taxable de l’année écoulée est inférieur à un million (1 000 000) de dirhams ; 2° ceux qui exploitent des établissements saisonniers, ou qui exercent une activité périodique ou des opérations occasionnelles ; 3° les nouveaux contribuables pour la période de l’année civile en cours."),
    p("La phrase qui suit est courte : « Les contribuables visés ci-dessus qui en font la demande avant le 31 janvier sont autorisés à être imposés sous le régime de la déclaration mensuelle. » Le paragraphe ne nomme ni un imprimé, ni un écran de téléservice, ni une heure. La demande se fait auprès de l’administration, dans la forme qu’elle indique le jour où vous la déposez. Ce guide n’invente pas de numéro de formulaire."),
    p("« Avant le 31 janvier » se lit comme le texte l’écrit. Il ne dit pas « le 31 janvier inclus », ni ce qui se passe si le 31 est un dimanche. Le 31 janvier 2027 est un dimanche. Le passage lu ne décrit pas de report. L’écran du téléservice ou le service local prime si l’un des deux indique un autre jour."),
    h3("page-dgi", "La page des échéances ne dit pas la même chose que le 108-II-3°"),
    p("La page « Vos échéances fiscales » de la Direction générale des impôts, relue le 17 décembre 2026, imprime toujours « Au plus tard le 30 décembre » sur la ligne « Renonciation à l’option au régime de la déclaration mensuelle », et elle cite l’article 108-II-3°. Dans le PDF du CGI, le 108-II-3° vise les nouveaux contribuables, au trimestriel pour l’année civile en cours. Les deux lectures ne coïncident pas. Elles ne sont pas réconciliées ici, pas plus que dans le guide du 16 décembre. On ne déduit pas de cette ligne une procédure de renonciation que le paragraphe lu ne décrit pas."),
    h2("debits", "L’option pour les débits se déclare avant le 1er janvier"),
    p("L’article 95 pose le fait générateur à l’encaissement total ou partiel du prix des marchandises, des travaux ou des services. Le deuxième alinéa autorise les contribuables qui en font la déclaration avant le 1er janvier, ou dans les trente jours qui suivent le début de leur activité, à acquitter la taxe d’après le débit. Le débit coïncide avec la facturation ou l’inscription en comptabilité de la créance."),
    p("Deux conséquences sont écrites juste après. Les encaissements partiels et les livraisons effectués avant l’établissement du débit restent taxables. Les contribuables qui passent de l’encaissement aux débits joignent à leur déclaration la liste des clients débiteurs éventuels, et acquittent la taxe correspondante dans les trente jours qui suivent la date d’envoi de cette déclaration au service local des impôts dont ils relèvent."),
    p("Le paragraphe ne dit pas que l’option se renouvelle chaque année. Il dit « avant le 1er janvier » ou dans les trente jours du début d’activité. Pour une entreprise déjà en activité qui veut les débits à compter de 2027, la date écrite est donc avant le 1er janvier 2027. Le 17 décembre, il reste la fin du mois. Attendre le 2 janvier pour « régulariser » n’est pas ce que la phrase dit."),
    p("Lorsque le règlement se fait par compensation ou par échange, ou pour les livraisons de l’article 89, le fait générateur est la livraison, l’achèvement des travaux ou l’exécution du service. Une compensation avec une créance sur la même personne se situe à la date de signature du document d’acceptation. Ces cas ne dépendent pas de l’option. Ils se relisent avec le conseil s’ils concernent votre dossier."),
    h2("exemple", "Un exemple chiffré"),
    p("Les noms et les montants sont fictifs. Le taux de 20 % est le taux normal de l’article 99-A. Il ne s’applique pas à toutes les opérations."),
    {
      type: "example",
      kicker: "Exemple fictif",
      title: "L’atelier Nassim compare le million, puis les deux dates",
      note: "Société et chiffres fictifs. Le million se vérifie sur la déclaration réelle, pas sur cet exemple.",
      rows: [
        { label: "Entreprise", value: "Atelier Nassim SARL, Fès", annotation: "ICE de démonstration 000000000000000. Activité commencée en 2022." },
        { label: "Chiffre d’affaires taxable 2026", value: "720 000 MAD", annotation: "Inférieur à 1 000 000 MAD. Le 108-II-1° place l’atelier au trimestriel, sauf demande." },
        { label: "Demande de mensuel", value: "Avant le 31 janvier 2027", annotation: "La phrase du 108-II l’autorise. Le formulaire n’est pas nommé dans le paragraphe." },
        { label: "Option pour les débits", value: "Avant le 1er janvier 2027", annotation: "Article 95. Le 2 janvier est en dehors de la phrase lue." },
        { label: "Clients débiteurs au jour de l’option", value: "18 000 MAD TTC", annotation: "Dont TVA 20 % : 3 000 MAD, sur 15 000 MAD HT. Liste à joindre. Taxe à acquitter dans les 30 jours de l’envoi." },
        { label: "Acompte déjà encaissé en décembre", value: "4 800 MAD TTC", annotation: "Encaissement partiel avant l’établissement du débit : il reste taxable, article 95." },
      ],
    },
    p("Si le chiffre taxable avait été de 1 050 000 MAD, l’atelier serait déjà au mensuel par le 108-I. La demande de janvier ne changerait pas cette périodicité. L’option pour les débits, elle, resterait une décision séparée, à déclarer avant le 1er janvier."),
    {
      type: "checklist",
      title: "Avant le 1er janvier, puis avant le 31 janvier",
      items: [
        "Le chiffre d’affaires taxable de l’année écoulée est repris sur les déclarations, pas estimé.",
        "S’il atteint ou dépasse 1 000 000 MAD, le régime mensuel du 108-I est déjà celui de l’entreprise.",
        "S’il est inférieur, ou dans les cas 2° et 3° du 108-II, la demande de mensuel se prépare avant le 31 janvier.",
        "Le formulaire n’est pas inventé : on suit l’écran ou le service local.",
        "L’option pour les débits, si elle est voulue, est déclarée avant le 1er janvier.",
        "La liste des clients débiteurs est prête, avec la taxe à payer dans les 30 jours de l’envoi.",
        "Les encaissements et livraisons antérieurs au débit restent dans la base taxable.",
        "La ligne « renonciation au 30 décembre » de la page DGI n’est pas traitée comme le texte du 108-II-3°.",
      ],
    },
    h2("erreurs", "Erreurs fréquentes"),
    bullets([
      ["Demander le mensuel alors que le million de l’année écoulée est déjà atteint : le 108-I l’impose sans cette demande."],
      ["Croire que l’option pour les débits change aussi la périodicité, ou l’inverse."],
      ["Attendre le 2 janvier pour déclarer les débits, alors que l’article 95 dit avant le 1er janvier."],
      ["Oublier la liste des clients débiteurs et les 30 jours pour acquitter la taxe."],
      ["Sortir de la base les acomptes encaissés avant le passage aux débits."],
      ["Lire « au plus tard le 30 décembre » sur la page des échéances comme s’il s’agissait de la demande de mensuel."],
    ]),
    {
      type: "callout",
      tone: "accountant",
      title: "À vérifier avec votre expert-comptable",
      paragraphs: [[
        "Le chiffre d’affaires taxable, les établissements saisonniers, le début d’activité et la liste des clients débiteurs se jugent sur votre dossier. Le texte promulgué de la loi de finances 2027, dès qu’il est lu, prime sur cette page s’il modifie les articles 95 ou 108. Felexia ne dépose ni la demande ni la déclaration.",
      ]],
    },
    {
      type: "callout",
      tone: "product",
      title: "Avec Felexia",
      paragraphs: [[
        `ESSENTIEL prépare les factures et un export XML de déclaration de TVA, que vous déposez vous-même sur SIMPL. Le réglage encaissement ou débits suit ce que vous avez indiqué : il ne remplace pas la déclaration de l’article 95. L’essai de ${offer.trial}, sans carte bancaire, est à ${offer.monthly} MAD HT par mois ou ${offer.yearly} MAD HT par an. Voyez `,
        { href: "/declaration-tva-maroc", label: "la déclaration de TVA" },
        " et ",
        { href: "/blog/declaration-tva-export-simpl", label: "le tutoriel d’export SIMPL-TVA" },
        ".",
      ]],
    },
  ],
  questions: [
    {
      question: "Qui doit déclarer la TVA chaque mois sans en faire la demande ?",
      answer: "L’article 108-I vise les contribuables dont le chiffre d’affaires taxable de l’année écoulée atteint ou dépasse 1 000 000 de dirhams, et les personnes sans établissement au Maroc qui y réalisent des opérations imposables.",
    },
    {
      question: "Jusqu’à quelle date demander le régime mensuel si l’on est au trimestriel ?",
      answer: "L’article 108-II dit : avant le 31 janvier. Le paragraphe ne nomme pas le formulaire. Le 31 janvier 2027 est un dimanche, et le texte lu ne décrit pas de report.",
    },
    {
      question: "Peut-on opter pour les débits en janvier ?",
      answer: "Pour une entreprise déjà en activité, l’article 95 dit que la déclaration se fait avant le 1er janvier, ou dans les trente jours du début d’activité. Le 2 janvier n’est pas dans cette phrase.",
    },
    {
      question: "Que devient la TVA des factures encore dues au moment de l’option ?",
      answer: "Il faut joindre la liste des clients débiteurs et acquitter la taxe dans les trente jours de l’envoi de la déclaration au service local. Les encaissements partiels et les livraisons antérieurs au débit restent taxables.",
    },
    {
      question: "Felexia dépose-t-il la demande de régime mensuel ?",
      answer: "Non. ESSENTIEL prépare les factures et le fichier de déclaration, que vous déposez vous-même. Il n’envoie pas l’option des articles 95 ou 108 à l’administration.",
    },
  ],
  cta: {
    label: `Essayer Felexia ${offer.trial}, sans carte bancaire`,
    href: "/login?mode=register",
    note: offer.offerPitch,
  },
  related: [
    { href: "/declaration-tva-maroc", label: "Déclaration de TVA au Maroc" },
    { href: "/blog/tva-encaissement-ou-debits-maroc", label: "Encaissement ou débits dans Felexia" },
    { href: "/blog/loi-finances-2027-apres-le-vote", label: "Le jour du dépôt, et la loi de finances 2027" },
    { href: "/blog/declaration-tva-export-simpl", label: "Tutoriel d’export SIMPL-TVA" },
    { href: "/blog/tva-maroc-pme", label: "TVA au Maroc pour une PME" },
  ],
  sources: [
    { label: "Ministère de l’Économie et des Finances — Code général des impôts, édition 2026, fichier « CGI-2026-FR.pdf ». Articles 95 (fait générateur, option pour les débits avant le 1er janvier), 99-A (taux normal de 20 %), 107 et 108 (mensuel obligatoire à partir de 1 000 000 MAD de chiffre d’affaires taxable, demande de mensuel avant le 31 janvier).", href: "https://www.finances.gov.ma/Publication/dgi/2025/CGI-2026-FR.pdf", consulted },
    { label: "Direction générale des impôts — page Vos échéances fiscales, relue le 17 décembre 2026. La mention « Au plus tard le 30 décembre » figure sur la renonciation à l’option mensuelle, citée à l’article 108-II-3°, qui dans le PDF vise les nouveaux contribuables.", href: "https://www.tax.gov.ma/wps/portal/DGI/Vos-impots-procedures/Vos-echeances-fiscales", consulted },
    { label: "Secrétariat général du gouvernement — page d’accueil lue le 17 décembre 2026 : dernier Bulletin officiel indiqué, celui du 19 novembre 2026.", href: "https://www.sgg.gov.ma/accueil.aspx", consulted },
    { label: "Felexia — page Tarifs : ESSENTIEL à 99 MAD HT par mois ou 990 MAD HT par an, essai de 15 jours sans carte bancaire.", href: "/pricing", consulted },
  ],
  disclaimer: "Contenu informatif, non contractuel. Le service local et le téléservice priment si leur écran contredit une date de ce guide. Mis à jour le 17/12/2026.",
};

export default article;
