import type { ComponentType } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  BadgeDollarSign,
  Receipt,
  Boxes,
  Landmark,
  Users,
  BookOpen,
  Settings,
  Gauge,
  ClipboardList,
  Truck,
  WalletCards,
  HandCoins,
  FileText,
  BellRing,
  ShieldAlert,
  Package,
  Building2,
  ArrowLeftRight,
  Calculator,
  Search,
  Scale,
  BarChart3,
  RotateCcw,
  Target,
  Sparkles,
  UsersRound,
  BriefcaseBusiness,
  CalendarDays,
  FileBadge,
  Store,
  LayoutGrid,
  ChefHat,
} from "lucide-react";

export type SidebarItem = {
  label: string;
  href: string;
  icon?: ComponentType<{ className?: string }>;
  badge?: string;
  badgeTone?: "danger" | "warning" | "info";
  hidden?: boolean; // if set, item is defined but not rendered in the sidebar
};

export type SidebarSection = {
  key: string;
  label: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  items?: SidebarItem[];
  moduleKey?: string; // if set, section is hidden when module is disabled
  hidden?: boolean; // if set, section is defined but not rendered in the sidebar
};

const shopSection: SidebarSection = {
  key: "shop",
  label: "Felexia Shop",
  href: "/boutique",
  icon: Store,
  items: [
    { label: "Caisse", href: "/boutique", icon: Store },
    { label: "Salle", href: "/boutique/salle", icon: LayoutGrid },
    { label: "Cuisine", href: "/boutique/cuisine", icon: ChefHat },
    { label: "Tickets", href: "/boutique/tickets", icon: Receipt },
    { label: "Devis", href: "/boutique/devis", icon: FileText },
    { label: "Produits", href: "/boutique/produits", icon: Package },
    { label: "Stock", href: "/boutique/stock", icon: Boxes },
    { label: "Clients", href: "/boutique/clients", icon: Users },
    { label: "Rapports", href: "/boutique/rapports", icon: BarChart3 },
    { label: "Clôture", href: "/boutique/cloture", icon: Landmark },
    { label: "Paramètres", href: "/boutique/parametres", icon: Settings },
  ],
};

export const sections: SidebarSection[] = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "welcome", label: "Guide de démarrage", href: "/bienvenue", icon: Sparkles },
  shopSection,
  {
    key: "achats",
    label: "Achats",
    href: "/achats",
    icon: ShoppingCart,
    moduleKey: "purchases",
    items: [
      { label: "Tableau achats", href: "/achats", icon: Gauge },
      { label: "Fournisseurs", href: "/achats/fournisseurs", icon: Users },
      { label: "Commandes", href: "/achats/commandes", icon: ClipboardList },
      { label: "Réceptions", href: "/achats/receptions", icon: Truck },
      { label: "Factures", href: "/achats/factures", icon: Receipt },
      { label: "Paiements", href: "/achats/paiements", icon: WalletCards },
      { label: "Demandes d'achat", href: "/achats/demandes", icon: ClipboardList },
      { label: "Consultations", href: "/achats/consultations", icon: Scale },
      { label: "Balance âgée", href: "/achats/balance-agee", icon: ShieldAlert },
    ],
  },
  {
    key: "ventes",
    label: "Ventes",
    href: "/vente",
    icon: BadgeDollarSign,
    moduleKey: "quotes",
    items: [
      { label: "Clients", href: "/tiers/clients", icon: Users },
      { label: "Prospects", href: "/tiers/prospects", icon: Target },
      { label: "Devis", href: "/vente/devis", icon: FileText },
      { label: "Commandes", href: "/vente/commandes", icon: ClipboardList },
      { label: "Bons de livraison", href: "/vente/livraisons", icon: Truck },
      { label: "Retours client", href: "/vente/retours", icon: RotateCcw },
      { label: "Pipeline", href: "/vente/pipeline", icon: Target },
      { label: "Listes de prix", href: "/vente/prix", icon: BadgeDollarSign },
    ],
  },
  {
    key: "articles",
    label: "Articles",
    href: "/articles/produits",
    icon: Package,
    moduleKey: "products",
    items: [
      { label: "Produits", href: "/articles/produits", icon: Package },
      { label: "Services", href: "/articles/services", icon: ClipboardList },
      { label: "Catégories", href: "/articles/categories", icon: BookOpen },
      { label: "Unités", href: "/articles/unites", icon: Calculator },
      { label: "Taux TVA", href: "/articles/tva", icon: FileText },
    ],
  },
  {
    key: "facturation",
    label: "Facturation & Paiements",
    href: "/facturation",
    icon: Receipt,
    moduleKey: "invoicing",
    items: [
      { label: "Factures", href: "/facturation/factures", icon: FileText },
      { label: "Facturation électronique", href: "/facturation/electronique", icon: FileText },
      { label: "Avoirs", href: "/facturation/avoirs", icon: RotateCcw },
      { label: "Paiements reçus", href: "/facturation/paiements", icon: WalletCards },
      { label: "Suivi des encaissements", href: "/facturation/encaissements", icon: HandCoins },
      { label: "Impayés", href: "/facturation/factures?paymentStatus=unpaid", icon: ShieldAlert },
      { label: "Relances", href: "/facturation/relances", icon: BellRing },
      { label: "Recouvrement", href: "/facturation/relances/file", icon: BellRing },
      { label: "Règles de relance", href: "/facturation/relances/regles", icon: BellRing },
      { label: "Balance âgée", href: "/facturation/balance-agee", icon: ShieldAlert },
    ],
  },
  {
    key: "stock",
    label: "Stock",
    href: "/stock",
    icon: Boxes,
    moduleKey: "stock",
    items: [
      { label: "Vue globale", href: "/stock", icon: Gauge },
      { label: "Emplacements", href: "/stock/emplacements", icon: Building2 },
      { label: "Mouvements", href: "/stock/mouvements", icon: ArrowLeftRight },
      { label: "Transferts", href: "/stock/transferts", icon: ArrowLeftRight },
      { label: "Ajustements", href: "/stock/ajustements/new", icon: Calculator },
      { label: "Inventaire", href: "/stock/inventaire", icon: ShieldAlert },
      { label: "Inventaire physique", href: "/stock/inventaire/sessions", icon: ClipboardList },
      { label: "Valorisation CMUP", href: "/stock/valorisation", icon: Calculator },
      { label: "Lots et séries", href: "/stock/lots", icon: Package },
    ],
  },
  {
    key: "tresorerie",
    label: "Trésorerie",
    href: "/tresorerie",
    icon: Landmark,
    moduleKey: "treasury",
    items: [
      { label: "Tableau trésorerie", href: "/tresorerie", icon: Gauge },
      { label: "Consultation", href: "/tresorerie/consultation", icon: Search },
      { label: "Comptes & caisses", href: "/tresorerie/comptes", icon: Landmark },
      { label: "Mouvements", href: "/tresorerie/mouvements", icon: ArrowLeftRight },
      { label: "Relevés bancaires", href: "/tresorerie/releves", icon: FileText },
      { label: "Rapprochement", href: "/tresorerie/rapprochement", icon: BarChart3 },
      { label: "Règles de rapprochement", href: "/tresorerie/rapprochement/regles", icon: BookOpen },
      { label: "Prévisions", href: "/tresorerie/previsions", icon: Sparkles },
    ],
  },
  {
    key: "crm",
    label: "CRM",
    href: "/tiers",
    icon: Users,
    moduleKey: "crm",
    hidden: true,
    items: [
      { label: "Clients", href: "/tiers/clients", icon: Building2 },
      { label: "Prospects", href: "/tiers/prospects", icon: Target },
      { label: "Activités", href: "/agenda", icon: BellRing },
      { label: "Tâches", href: "/agenda/taches", icon: ClipboardList },
    ],
  },
  {
    key: "rh",
    label: "Ressources humaines",
    href: "/rh/dashboard",
    icon: UsersRound,
    moduleKey: "rh",
    items: [
      { label: "Tableau RH", href: "/rh/dashboard", icon: Gauge },
      { label: "Employés", href: "/rh/employes", icon: UsersRound },
      { label: "Contrats", href: "/rh/contrats", icon: BriefcaseBusiness },
      { label: "Présences", href: "/rh/presences", icon: CalendarDays },
      { label: "Absences", href: "/rh/absences", icon: ShieldAlert },
      { label: "Congés", href: "/rh/conges", icon: Sparkles },
      { label: "Paie", href: "/rh/paie", icon: Calculator, badge: "Préparatoire", badgeTone: "warning" },
      { label: "Référence 2026", href: "/rh/paie/reference", icon: Calculator },
      { label: "Bulletins", href: "/rh/paie/bulletins", icon: FileBadge },
      { label: "Avances", href: "/rh/avances", icon: WalletCards },
      { label: "Prêts", href: "/rh/prets", icon: Landmark },
      { label: "Notes de frais", href: "/rh/notes-de-frais", icon: Receipt },
      { label: "Documents RH", href: "/rh/documents", icon: FileText, badge: "Consultation" },
      { label: "Attestations", href: "/rh/attestations", icon: FileBadge },
      { label: "CNSS / AMO", href: "/rh/cnss", icon: ShieldAlert, badge: "Préparatoire", badgeTone: "warning" },
      { label: "IR salaire", href: "/rh/ir", icon: Calculator, badge: "Préparatoire", badgeTone: "warning" },
      { label: "Évaluations", href: "/rh/evaluations", icon: BarChart3, badge: "Consultation" },
      { label: "Discipline", href: "/rh/discipline", icon: ShieldAlert, badge: "Consultation" },
      { label: "Arrivées", href: "/rh/onboarding", icon: Sparkles },
      { label: "Départs", href: "/rh/offboarding", icon: RotateCcw },
      { label: "Paramètres RH", href: "/rh/parametres", icon: Settings },
    ],
  },
  {
    key: "comptabilite",
    label: "Comptabilité",
    href: "/comptabilite",
    icon: BookOpen,
    moduleKey: "accounting",
    items: [
      { label: "Écritures", href: "/comptabilite/ecritures", icon: FileText },
      { label: "Journaux", href: "/comptabilite/journaux", icon: BookOpen },
      { label: "Plan comptable", href: "/comptabilite/plan-comptable", icon: ClipboardList },
      { label: "Grand livre", href: "/comptabilite/grand-livre", icon: BookOpen },
      { label: "Balance", href: "/comptabilite/balance", icon: BarChart3 },
      { label: "Bilan et CPC", href: "/comptabilite/etats", icon: BarChart3 },
      { label: "Lettrage", href: "/comptabilite/lettrage", icon: ClipboardList },
      { label: "Exercices", href: "/comptabilite/exercices", icon: CalendarDays },
      { label: "Clôture", href: "/comptabilite/cloture", icon: CalendarDays },
      { label: "TVA", href: "/comptabilite/tva", icon: Calculator },
      { label: "Liasse", href: "/comptabilite/liasse", icon: FileText },
      { label: "Dépôt fiscal", href: "/comptabilite/parametres-fiscaux", icon: Settings },
    ],
  },
  {
    key: "documents",
    label: "Documents",
    href: "/documents",
    icon: FileText,
    moduleKey: "documents",
    items: [
      { label: "Tous les documents", href: "/documents", icon: FileText },
      { label: "Import / Export", href: "/documents/import-export", icon: ArrowLeftRight },
    ],
  },
  { key: "settings", label: "Paramètres", href: "/parametres", icon: Settings },
];

/**
 * ESSENTIEL menu: 7 plain-French entries following the daily work (client → sale → purchase → money),
 * accounting screens grouped under « Pour mon comptable ». Felexia Shop only shows for allowlisted companies.
 * Section keys stay stable for the navigation model; every former destination is still listed.
 */
export const lightSections: SidebarSection[] = [
  { key: "dashboard", label: "Accueil", href: "/dashboard", icon: LayoutDashboard },
  { ...shopSection, label: "Felexia Shop" },
  {
    key: "clients",
    label: "Mes clients",
    href: "/tiers/clients",
    icon: Users,
    items: [
      { label: "Tous mes clients", href: "/tiers/clients", icon: Users },
      { label: "Importer des clients", href: "/tiers/import", icon: ArrowLeftRight },
    ],
  },
  {
    key: "ventes",
    label: "Mes ventes",
    href: "/facturation/factures",
    icon: BadgeDollarSign,
    items: [
      { label: "Mes factures", href: "/facturation/factures", icon: Receipt },
      { label: "Règlements reçus", href: "/facturation/paiements", icon: WalletCards },
      { label: "Suivi des encaissements", href: "/facturation/encaissements", icon: HandCoins },
      { label: "Avoirs clients", href: "/facturation/avoirs", icon: RotateCcw },
      { label: "Facturation électronique", href: "/facturation/electronique", icon: FileText },
    ],
  },
  {
    key: "achats",
    label: "Mes achats",
    href: "/achats/factures",
    icon: ShoppingCart,
    items: [
      { label: "Factures d’achat", href: "/achats/factures", icon: Receipt },
      { label: "Mes fournisseurs", href: "/achats/fournisseurs", icon: Building2 },
      { label: "Règlements versés", href: "/achats/paiements", icon: WalletCards },
      { label: "Avoirs fournisseurs", href: "/achats/avoirs", icon: Receipt },
    ],
  },
  {
    key: "tresorerie",
    label: "Mon argent",
    href: "/tresorerie",
    icon: Landmark,
    items: [
      { label: "Vue d’ensemble", href: "/tresorerie", icon: Gauge },
      { label: "Banques et caisses", href: "/tresorerie/comptes", icon: Landmark },
      { label: "Entrées et sorties", href: "/tresorerie/mouvements", icon: ArrowLeftRight },
      { label: "Consulter et exporter", href: "/tresorerie/consultation", icon: FileText },
    ],
  },
  {
    key: "journaux",
    label: "Pour mon comptable",
    href: "/comptabilite/journaux",
    icon: BookOpen,
    items: [
      { label: "Journaux", href: "/comptabilite/journaux", icon: BookOpen },
      { label: "Écritures", href: "/comptabilite/ecritures", icon: FileText },
      { label: "Déclaration TVA", href: "/comptabilite/tva/declarations", icon: Calculator },
    ],
  },
  { key: "settings", label: "Mon entreprise", href: "/parametres", icon: Building2 },
];
