import { createClient } from "@/lib/supabase/server";
import { essentialCompanyStepStatus } from "@/lib/essential-company-step";

export type OnboardingChecklistStepKey = "company" | "customer" | "supplier" | "treasury" | "invoice";
export type OnboardingChecklistStep = {
  key: OnboardingChecklistStepKey;
  title: string;
  description: string;
  href: string;
  completed: boolean;
};
export type OnboardingChecklist = {
  organizationName: string;
  completedCount: number;
  totalCount: number;
  isCompleted: boolean;
  progress: number;
  steps: OnboardingChecklistStep[];
};
const hasText = (value: unknown) => typeof value === "string" && value.trim().length > 0;

export async function getOnboardingChecklist(organizationId: string): Promise<OnboardingChecklist> {
  const supabase = await createClient();
  const [organization, settings, customers, suppliers, accounts, invoices] = await Promise.all([
    supabase.from("organizations").select("name, address, city").eq("id", organizationId).maybeSingle(),
    supabase.from("company_settings").select("legal_name, address, city").eq("organization_id", organizationId).maybeSingle(),
    supabase.from("third_parties").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).contains("types", ["customer"]).neq("status", "archived"),
    supabase.from("third_parties").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).contains("types", ["supplier"]).neq("status", "archived"),
    supabase.from("treasury_accounts").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).eq("status", "active").is("archived_at", null),
    supabase.from("customer_invoices").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).neq("status", "cancelled").is("archived_at", null),
  ]);
  const company = {
    name: organization.data?.name || settings.data?.legal_name,
    address: organization.data?.address || settings.data?.address,
    city: organization.data?.city || settings.data?.city,
  };
  const steps: OnboardingChecklistStep[] = [
    { key: "company", title: "Vérifier mon entreprise", description: "Vos coordonnées et informations affichées sur vos factures", href: "/parametres/entreprise", completed: [company.name, company.address, company.city].every(hasText) },
    { key: "customer", title: "Ajouter un client", description: "Le destinataire de votre première facture de vente", href: "/tiers/new?type=customer", completed: (customers.count ?? 0) > 0 },
    { key: "supplier", title: "Ajouter un fournisseur", description: "Pour enregistrer vos factures d’achat", href: "/tiers/new?type=supplier", completed: (suppliers.count ?? 0) > 0 },
    { key: "treasury", title: "Ajouter un compte ou une caisse", description: "Pour enregistrer vos encaissements et vos paiements", href: "/tresorerie/comptes/new", completed: (accounts.count ?? 0) > 0 },
    { key: "invoice", title: "Créer ma première facture", description: "Saisissez vos prestations ou produits directement dans la facture", href: "/facturation/factures/new", completed: (invoices.count ?? 0) > 0 },
  ];
  const completedCount = steps.filter((step) => step.completed).length;
  return {
    organizationName: company.name || "votre entreprise",
    completedCount, totalCount: steps.length, isCompleted: completedCount === steps.length,
    progress: Math.round(completedCount / steps.length * 100), steps,
  };
}
export function isOnboardingChecklistComplete(checklist: OnboardingChecklist) {
  return checklist.isCompleted;
}

/** Legal mentions left optional at sign-up, recalled before the first validated invoice (ESSENTIEL). */
export async function getMissingCompanyLegalMentions(organizationId: string): Promise<string[]> {
  try {
    const supabase = await createClient();
    const [organization, settings] = await Promise.all([
      supabase.from("organizations").select("ice, address, if_number, rc").eq("id", organizationId).maybeSingle(),
      supabase.from("company_settings").select("ice, address, if_number, rc").eq("organization_id", organizationId).maybeSingle(),
    ]);
    if (organization.error && settings.error) return [];
    const pick = (key: "ice" | "address" | "if_number" | "rc") => settings.data?.[key] || organization.data?.[key];
    const labels: Array<[ "ice" | "address" | "if_number" | "rc", string]> = [
      ["ice", "ICE"], ["address", "adresse"], ["if_number", "IF"], ["rc", "RC"],
    ];
    return labels.filter(([key]) => !hasText(pick(key))).map(([, label]) => label);
  } catch {
    return [];
  }
}

/**
 * True when the company has not saved anything yet: no client or supplier, sale, purchase or payment.
 * Once a first client exists, the home page switches to the getting-started list.
 * Used to show the first-login welcome screen to ESSENTIEL companies only.
 * Any read error returns false so the usual dashboard is shown.
 */
export async function hasNoBusinessDocument(organizationId: string): Promise<boolean> {
  try {
    const supabase = await createClient();
    const tables = ["customer_invoices", "supplier_invoices", "customer_payments", "sales_documents", "third_parties"] as const;
    const results = await Promise.all(tables.map((table) =>
      supabase.from(table).select("id", { count: "exact", head: true }).eq("organization_id", organizationId),
    ));
    if (results.some((result) => result.error)) return false;
    return results.every((result) => (result.count ?? 0) === 0);
  } catch {
    return false;
  }
}


export type EssentialChecklistStep = {
  key: "company" | "customer" | "invoice" | "purchase";
  title: string;
  description: string;
  actionLabel: string;
  href: string;
  completed: boolean;
  optional?: boolean;
};
export type EssentialChecklist = {
  steps: EssentialChecklistStep[];
  completedCount: number;
  totalCount: number;
  isCompleted: boolean;
};

/**
 * ESSENTIEL getting-started list: required steps (company when name or city is missing,
 * first client, first invoice) and optional steps (address-only company completion,
 * first purchase invoice). Optional steps are not counted.
 * Read-only; the PRO checklist above is untouched.
 */
export async function getEssentialChecklist(organizationId: string): Promise<EssentialChecklist> {
  const supabase = await createClient();
  const [organization, settings, customers, invoices, purchases] = await Promise.all([
    supabase.from("organizations").select("name, address, city").eq("id", organizationId).maybeSingle(),
    supabase.from("company_settings").select("legal_name, address, city").eq("organization_id", organizationId).maybeSingle(),
    supabase.from("third_parties").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).contains("types", ["customer"]).neq("status", "archived"),
    supabase.from("customer_invoices").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).neq("status", "cancelled").is("archived_at", null),
    supabase.from("supplier_invoices").select("id", { count: "exact", head: true }).eq("organization_id", organizationId).neq("status", "cancelled").is("archived_at", null),
  ]);
  const name = organization.data?.name || settings.data?.legal_name;
  const address = organization.data?.address || settings.data?.address;
  const city = organization.data?.city || settings.data?.city;
  const company = essentialCompanyStepStatus({ name, address, city });
  const steps: EssentialChecklistStep[] = [
    { key: "company", title: "Compléter mon entreprise", description: company.optional ? "L’adresse apparaîtra sur vos factures. Vous pourrez la compléter avant de valider une facture." : "Adresse et ville : elles apparaissent sur vos factures.", actionLabel: "Compléter", href: "/parametres/entreprise", completed: company.completed, optional: company.optional },
    { key: "customer", title: "Ajouter mon premier client", description: "Le nom suffit pour commencer.", actionLabel: "Ajouter un client", href: "/tiers/new?type=customer", completed: (customers.count ?? 0) > 0 },
    { key: "invoice", title: "Créer ma première facture", description: "Quelques lignes, et c’est fait.", actionLabel: "Créer la facture", href: "/facturation/factures/new", completed: (invoices.count ?? 0) > 0 },
    { key: "purchase", title: "Saisir une facture d’achat", description: "Facultatif : une facture reçue d’un fournisseur.", actionLabel: "Saisir la facture", href: "/achats/factures/new", completed: (purchases.count ?? 0) > 0, optional: true },
  ];
  const required = steps.filter((step) => !step.optional);
  const completedCount = required.filter((step) => step.completed).length;
  return { steps, completedCount, totalCount: required.length, isCompleted: completedCount === required.length };
}
