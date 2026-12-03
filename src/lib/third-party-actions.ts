"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { isReadOnlyRole } from "@/lib/auth/roles";
import { PAYMENT_TERMS_OPTIONS, PAYMENT_METHOD_OPTIONS } from "@/lib/payment-options";
import { COUNTRY_OPTIONS } from "@/lib/location-options";
import { SUPPLIER_PURCHASE_TERMS_OPTIONS, SUPPLIER_PAYMENT_METHOD_OPTIONS } from "@/lib/supplier-options";
import type { ThirdPartyKind } from "@/lib/third-party-types";
import { duplicateThirdWarning } from "@/lib/tiers/duplicate-third";
import { upsertThirdPartyAuxiliaries } from "@/lib/accounting/auxiliaries";

const ATTACHMENTS_BUCKET = "third-party-attachments";
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const ALLOWED_ATTACHMENT_EXTENSIONS = new Set(["pdf", "jpg", "jpeg", "png", "webp", "doc", "docx"]);

export type ThirdPartyActionResult = {
  success: boolean;
  error?: string;
  data?: { duplicate?: boolean };
};

function text(formData: FormData, key: string) {
  const value = String(formData.get(key) ?? "").trim();
  return value === "" ? null : value;
}

function numberValue(formData: FormData, key: string) {
  const raw = text(formData, key);
  if (!raw) {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function integerValue(formData: FormData, key: string) {
  const value = numberValue(formData, key);
  return value === null ? null : Math.trunc(value);
}

function numberOrZero(formData: FormData, key: string) {
  const value = numberValue(formData, key);
  return value === null || Number.isNaN(value) ? 0 : value;
}

function integerOrZero(formData: FormData, key: string) {
  return Math.trunc(numberOrZero(formData, key));
}

function optionalInteger(formData: FormData, key: string) {
  const value = integerValue(formData, key);
  return value === null || Number.isNaN(value) ? undefined : value;
}

async function logThirdPartyActivity({
  organizationId,
  userId,
  thirdPartyId,
  action,
  changes,
  afterResponse = false,
}: {
  organizationId: string;
  userId: string;
  thirdPartyId: string;
  action: string;
  changes?: Record<string, unknown>;
  /** Informational lines (a new client) may be written once the response is sent. */
  afterResponse?: boolean;
}) {
  const row = {
    organization_id: organizationId,
    actor_id: userId,
    table_name: "third_parties",
    record_id: thirdPartyId,
    action,
    changes: changes ?? {},
  };
  const supabase = await createClient();
  if (!afterResponse) {
    await supabase.from("audit_logs").insert(row);
    return;
  }
  const write = async () => {
    try {
      await supabase.from("audit_logs").insert(row);
    } catch {
      // The record itself is saved; a lost informational line must not fail the request.
    }
  };
  try {
    after(write);
  } catch {
    await write();
  }
}

function safeFileName(fileName: string) {
  const normalized = fileName.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return normalized.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}

function fileExtension(fileName: string) {
  return fileName.split(".").pop()?.toLowerCase() ?? "";
}

function selectedTypes(formData: FormData): ThirdPartyKind[] {
  const allowed: ThirdPartyKind[] = ["prospect", "customer", "supplier"];
  return allowed.filter((type) => formData.get(`type_${type}`) === "on");
}

function primaryType(types: ThirdPartyKind[]): ThirdPartyKind {
  const priority: ThirdPartyKind[] = ["customer", "prospect", "supplier"];
  for (const p of priority) {
    if (types.includes(p)) return p;
  }
  return "prospect";
}

type ParsedThirdParty =
  | { error: string }
  | {
      error: null;
      types: ThirdPartyKind[];
      name: string;
      primaryType: ThirdPartyKind;
      paymentTerms: number;
      creditLimit: number;
      potentialValue: number;
      supplierRating: number | undefined;
      paymentTermsValue: string | null;
      paymentMethodValue: string | null;
    };

function validateThirdParty(formData: FormData): ParsedThirdParty {
  const types = selectedTypes(formData);
  const name = text(formData, "name");
  const email = text(formData, "email");
  const ice = text(formData, "ice");
  const creditLimit = numberOrZero(formData, "credit_limit");
  const potentialValue = numberOrZero(formData, "potential_value");
  const supplierRating = optionalInteger(formData, "supplier_rating");
  const paymentTerms = integerOrZero(formData, "payment_terms_days");

  if (!name) {
    return { error: "Le nom du tiers est obligatoire." };
  }

  if (types.length === 0) {
    return { error: "Sélectionnez au moins un type: Prospect, Client ou Fournisseur." };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "L'adresse email n'est pas valide." };
  }

  if (ice && !/^\d{15}$/.test(ice)) {
    return { error: "L'ICE doit contenir exactement 15 chiffres." };
  }

  if (!Number.isFinite(creditLimit) || creditLimit < 0) {
    return { error: "La limite de credit doit etre positive." };
  }

  if (!Number.isFinite(potentialValue) || potentialValue < 0) {
    return { error: "La valeur potentielle doit etre positive." };
  }

  if (supplierRating !== undefined && (supplierRating < 1 || supplierRating > 5)) {
    return { error: "L'evaluation fournisseur doit etre comprise entre 1 et 5." };
  }

  if (paymentTerms < 0) {
    return { error: "Les conditions de paiement doivent etre positives." };
  }

  const paymentTermsValue = text(formData, "payment_terms");
  const paymentMethodValue = text(formData, "payment_method");
  const validTerms = PAYMENT_TERMS_OPTIONS.map((o) => o.value);
  const validMethods = PAYMENT_METHOD_OPTIONS.map((o) => o.value);

  if (paymentTermsValue && !(validTerms as readonly string[]).includes(paymentTermsValue)) {
    return { error: "Condition de paiement invalide." };
  }
  if (paymentMethodValue && !(validMethods as readonly string[]).includes(paymentMethodValue)) {
    return { error: "Modalite de paiement invalide." };
  }

  const countryValue = text(formData, "country") ?? "MA";
  const validCountries = COUNTRY_OPTIONS.map((o) => o.value);
  if (!validCountries.includes(countryValue as typeof validCountries[number])) {
    return { error: "Pays invalide." };
  }

  const supplierPaymentTermsValue = text(formData, "supplier_payment_terms");
  const validSupplierTerms = SUPPLIER_PURCHASE_TERMS_OPTIONS.map((o) => o.value);
  if (supplierPaymentTermsValue && !(validSupplierTerms as readonly string[]).includes(supplierPaymentTermsValue)) {
    return { error: "Condition d'achat invalide." };
  }

  const supplierPaymentMethodValue = text(formData, "supplier_payment_method");
  const validSupplierMethods = SUPPLIER_PAYMENT_METHOD_OPTIONS.map((o) => o.value);
  if (supplierPaymentMethodValue && !(validSupplierMethods as readonly string[]).includes(supplierPaymentMethodValue)) {
    return { error: "Mode de paiement fournisseur invalide." };
  }

  const deliveryDelay = optionalInteger(formData, "supplier_delivery_delay_days");
  if (deliveryDelay !== undefined && deliveryDelay < 0) {
    return { error: "Le delai de livraison doit etre positif." };
  }

  return {
    error: null,
    types,
    name,
    primaryType: primaryType(types),
    paymentTerms,
    creditLimit,
    potentialValue,
    supplierRating,
    paymentTermsValue,
    paymentMethodValue,
  };
}

function thirdPartyPayload(
  formData: FormData,
  organizationId: string,
  userId: string,
  parsed: Extract<ParsedThirdParty, { error: null }>,
) {
  return {
    organization_id: organizationId,
    primary_type: parsed.primaryType,
    types: parsed.types,
    name: parsed.name,
    commercial_name: text(formData, "commercial_name"),
    address: text(formData, "address"),
    postal_code: text(formData, "postal_code"),
    city: text(formData, "city"),
    country: text(formData, "country") ?? "MA",
    phone: text(formData, "phone"),
    mobile: text(formData, "mobile"),
    website: text(formData, "website"),
    email: text(formData, "email"),
    rc: text(formData, "rc"),
    patente: text(formData, "patente"),
    if_number: text(formData, "if_number"),
    cnss: text(formData, "cnss"),
    ice: text(formData, "ice"),
    vat_subject: formData.get("vat_subject") === "on",
    vat_number: text(formData, "vat_number"),
    payment_terms_days: parsed.paymentTerms,
    credit_limit: parsed.creditLimit,
    cumulative_revenue: numberOrZero(formData, "cumulative_revenue"),
    current_outstanding: numberOrZero(formData, "current_outstanding"),
    default_discount_rate: numberOrZero(formData, "default_discount_rate"),
    customer_category: text(formData, "customer_category"),
    customer_category_id: text(formData, "customer_category_id"),
    risk_level: text(formData, "risk_level"),
    preferred_payment_method: text(formData, "preferred_payment_method"),
    prospect_source: text(formData, "prospect_source"),
    prospect_status: text(formData, "prospect_status"),
    potential_value: parsed.potentialValue,
    next_follow_up_date: text(formData, "next_follow_up_date"),
    interest_level: text(formData, "interest_level"),
    sales_owner: text(formData, "sales_owner"),
    prospect_notes: text(formData, "prospect_notes"),
    supplier_product_categories: text(formData, "supplier_product_categories"),
    supplier_payment_terms: text(formData, "supplier_payment_terms"),
    supplier_rating: parsed.supplierRating,
    supplier_delivery_delay_days: optionalInteger(formData, "supplier_delivery_delay_days"),
    supplier_main_contact: text(formData, "supplier_main_contact"),
    supplier_payment_method: text(formData, "supplier_payment_method"),
    supplier_notes: text(formData, "supplier_notes"),
    payment_terms: parsed.paymentTermsValue,
    payment_method: parsed.paymentMethodValue,
    custom_payment_terms: text(formData, "custom_payment_terms"),
    custom_payment_method: text(formData, "custom_payment_method"),
    status: text(formData, "status") ?? "active",
    notes: text(formData, "notes"),
    created_by: userId,
  };
}

async function warnDuplicateThird(organizationId: string, formData: FormData, ignoreId?: string) {
  if (formData.get("confirm_duplicate") === "on") return null;
  const name = text(formData, "name") ?? "";
  const ice = text(formData, "ice");
  if (!name) return null;
  const supabase = await createClient();
  const escaped = name.replace(/[%_\\]/g, "\\$&");
  const [byIce, byName] = await Promise.all([
    ice ? supabase.from("third_parties").select("id, name, ice").eq("organization_id", organizationId).eq("ice", ice).is("archived_at", null).limit(5) : Promise.resolve({ data: [], error: null }),
    supabase.from("third_parties").select("id, name, ice").eq("organization_id", organizationId).ilike("name", escaped).is("archived_at", null).limit(5),
  ]);
  if (byIce.error || byName.error) return null;
  const seen = new Set<string>();
  const matches = [...(byIce.data ?? []), ...(byName.data ?? [])].filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
  return duplicateThirdWarning(matches, { name, ice }, ignoreId);
}

async function persistThirdParty(formData: FormData, blockDuplicates = false) {
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const parsed = validateThirdParty(formData);
  if (parsed.error !== null) return { success: false as const, error: parsed.error };
  const duplicate = await warnDuplicateThird(workspace.organization.id, formData);
  if (duplicate) {
    return blockDuplicates
      ? { success: false as const, error: "Ce fournisseur existe déjà (même ICE ou même nom). Aucune fiche n’a été créée." }
      : { success: false as const, error: duplicate, data: { duplicate: true as const } };
  }
  const supabase = await createClient();
  const payload = thirdPartyPayload(formData, workspace.organization.id, workspace.userId, parsed);
  const { data, error } = await supabase.from("third_parties").insert(payload).select("id").single();
  if (error || !data) return { success: false as const, error: error?.message ?? "Le fournisseur n’a pas pu être créé." };
  // Auxiliary accounts stay awaited (the next invoice needs them); the creation
  // line is independent of them, so both run together and the line is written after the response.
  await Promise.all([
    upsertThirdPartyAuxiliaries(supabase, workspace.organization.id, {
      id: data.id,
      name: payload.name,
      code: null,
      ice: payload.ice,
      if_number: payload.if_number,
      rc: payload.rc,
      phone: payload.phone,
      email: payload.email,
      address: payload.address,
      types: payload.types,
    }),
    logThirdPartyActivity({
      organizationId: workspace.organization.id,
      userId: workspace.userId,
      thirdPartyId: data.id,
      action: "create",
      changes: { message: "Creation du tiers." },
      afterResponse: true,
    }),
  ]);
  return { success: true as const, id: data.id as string, name: payload.name };
}

export async function createThirdParty(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const result = await persistThirdParty(formData);
  if (!result.success) return { success: false, error: result.error, data: "data" in result ? result.data : undefined };
  revalidatePath("/tiers");
  redirect(`/tiers/${result.id}`);
}

export async function createSupplierForOcr(formData: FormData): Promise<{ success: true; id: string; name: string } | { success: false; error: string }> {
  formData.set("type_supplier", "on");
  formData.delete("type_customer");
  formData.delete("type_prospect");
  if (!text(formData, "country")) formData.set("country", "MA");
  if (!text(formData, "status")) formData.set("status", "active");
  const result = await persistThirdParty(formData, true);
  if (!result.success) return { success: false, error: result.error };
  revalidatePath("/tiers");
  revalidatePath("/achats/factures");
  return { success: true, id: result.id, name: result.name ?? "" };
}

export async function updateThirdParty(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");
  if (!id) {
    return { success: false, error: "Identifiant tiers manquant." };
  }

  const parsed = validateThirdParty(formData);
  if (parsed.error !== null) {
    return { success: false, error: parsed.error };
  }

  const supabase = await createClient();
  const payload = thirdPartyPayload(formData, workspace.organization.id, workspace.userId, parsed);
  const { error } = await supabase
    .from("third_parties")
    .update(payload)
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: error.message };
  }

  await upsertThirdPartyAuxiliaries(supabase, workspace.organization.id, {
    id,
    name: payload.name,
    code: null,
    ice: payload.ice,
    if_number: payload.if_number,
    rc: payload.rc,
    phone: payload.phone,
    email: payload.email,
    address: payload.address,
    types: payload.types,
  });

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId: id,
    action: "update",
    changes: { message: "Modification du tiers." },
  });

  revalidatePath("/tiers");
  revalidatePath(`/tiers/${id}`);
  redirect(`/tiers/${id}`);
}

export async function archiveThirdParty(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  if (isReadOnlyRole(workspace.role)) return { success: false, error: "Votre accès est en lecture seule." };
  const id = text(formData, "id");

  if (!id) {
    return { success: false, error: "Identifiant tiers manquant." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("third_parties")
    .update({ status: "archived", archived_at: new Date().toISOString() })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible d'archiver ce tiers." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId: id,
    action: "archive",
    changes: { message: "Archivage du tiers." },
  });

  revalidatePath("/tiers");
  const destination = text(formData, "returnTo");
  redirect(destination === "/tiers/fournisseurs" || destination === "/achats/fournisseurs" ? destination : "/tiers/clients");
}

export async function restoreThirdParty(previousState: ThirdPartyActionResult, formData: FormData): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  if (isReadOnlyRole(workspace.role)) return { success: false, error: "Votre accès est en lecture seule." };
  const id = text(formData, "id");
  if (!id) return { success: false, error: "Contact introuvable." };
  const supabase = await createClient();
  const { error } = await supabase.from("third_parties").update({ status: "active", archived_at: null }).eq("organization_id", workspace.organization.id).eq("id", id);
  if (error) return { success: false, error: "Impossible de restaurer ce contact." };
  await logThirdPartyActivity({ organizationId: workspace.organization.id, userId: workspace.userId, thirdPartyId: id, action: "restore", changes: { message: "Restauration du contact archivé." } });
  revalidatePath("/tiers/clients"); revalidatePath("/tiers/fournisseurs"); revalidatePath("/achats/fournisseurs");
  return { success: true };
}

export async function convertProspectToCustomer(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");

  if (!id) {
    return { success: false, error: "Identifiant tiers manquant." };
  }

  const supabase = await createClient();
  const { data: thirdParty, error: fetchError } = await supabase
    .from("third_parties")
    .select("id, types")
    .eq("organization_id", workspace.organization.id)
    .eq("id", id)
    .single();

  if (fetchError || !thirdParty?.types?.includes("prospect")) {
    return { success: false, error: "Ce tiers n'est pas un prospect de votre organisation." };
  }

  const currentTypes = Array.isArray(thirdParty.types) ? thirdParty.types as string[] : [];
  const types = Array.from(new Set(currentTypes.filter((type) => type !== "prospect").concat("customer")));
  const { error } = await supabase
    .from("third_parties")
    .update({
      types,
      primary_type: "customer",
      prospect_status: "gagne",
      converted_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible de convertir ce prospect en client." };
  }

  await supabase.from("audit_logs").insert({
    organization_id: workspace.organization.id,
    actor_id: workspace.userId,
    table_name: "third_parties",
    record_id: id,
    action: "CONVERT_PROSPECT_TO_CUSTOMER",
    changes: { previous_types: currentTypes, next_types: types },
  });

  revalidatePath(`/tiers/${id}`);
  redirect(`/tiers/${id}`);
}

export async function createThirdPartyContact(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const thirdPartyId = text(formData, "third_party_id");
  const fullName = text(formData, "full_name");

  if (!thirdPartyId || !fullName) {
    return { success: false, error: "Le nom et l'identifiant du tiers sont requis." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("third_party_contacts").insert({
    organization_id: workspace.organization.id,
    third_party_id: thirdPartyId,
    full_name: fullName,
    job_title: text(formData, "job_title"),
    phone: text(formData, "phone"),
    mobile: text(formData, "mobile"),
    email: text(formData, "email"),
    is_primary: formData.get("is_primary") === "on",
    notes: text(formData, "notes"),
  }).select("id").single();

  if (error) {
    return { success: false, error: "Impossible d'ajouter ce contact." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "create_contact",
    changes: { message: `Contact ajoute: ${fullName}.`, contact_id: data.id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function updateThirdPartyContact(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");
  const thirdPartyId = text(formData, "third_party_id");

  if (!id || !thirdPartyId) {
    return { success: false, error: "Identifiants du contact et du tiers requis." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("third_party_contacts")
    .update({
      full_name: text(formData, "full_name"),
      job_title: text(formData, "job_title"),
      phone: text(formData, "phone"),
      mobile: text(formData, "mobile"),
      email: text(formData, "email"),
      is_primary: formData.get("is_primary") === "on",
      notes: text(formData, "notes"),
    })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible de modifier ce contact." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "update_contact",
    changes: { message: "Contact modifie.", contact_id: id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function deleteThirdPartyContact(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");
  const thirdPartyId = text(formData, "third_party_id");

  if (!id || !thirdPartyId) {
    return { success: false, error: "Identifiants du contact et du tiers requis." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("third_party_contacts")
    .update({ archived_at: new Date().toISOString() })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible de supprimer ce contact." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "delete_contact",
    changes: { message: "Contact archive.", contact_id: id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function createThirdPartyAddress(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const thirdPartyId = text(formData, "third_party_id");
  const label = text(formData, "label");
  const address = text(formData, "address");

  if (!thirdPartyId || !label || !address) {
    return { success: false, error: "Le libelle et l'adresse sont requis." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("third_party_addresses").insert({
    organization_id: workspace.organization.id,
    third_party_id: thirdPartyId,
    label,
    type: text(formData, "type") ?? "other",
    address,
    postal_code: text(formData, "postal_code"),
    city: text(formData, "city"),
    country: text(formData, "country") ?? "MA",
    is_default: formData.get("is_default") === "on",
  }).select("id").single();

  if (error) {
    return { success: false, error: "Impossible d'ajouter cette adresse." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "create_address",
    changes: { message: `Adresse ajoutee: ${label}.`, address_id: data.id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function updateThirdPartyAddress(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");
  const thirdPartyId = text(formData, "third_party_id");

  if (!id || !thirdPartyId) {
    return { success: false, error: "Identifiants de l'adresse et du tiers requis." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("third_party_addresses")
    .update({
      label: text(formData, "label"),
      type: text(formData, "type") ?? "other",
      address: text(formData, "address"),
      postal_code: text(formData, "postal_code"),
      city: text(formData, "city"),
    country: text(formData, "country") ?? "MA",
    department: text(formData, "department"),
      is_default: formData.get("is_default") === "on",
    })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible de modifier cette adresse." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "update_address",
    changes: { message: "Adresse modifiee.", address_id: id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function deleteThirdPartyAddress(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");
  const thirdPartyId = text(formData, "third_party_id");

  if (!id || !thirdPartyId) {
    return { success: false, error: "Identifiants de l'adresse et du tiers requis." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("third_party_addresses")
    .update({ archived_at: new Date().toISOString() })
    .eq("organization_id", workspace.organization.id)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible de supprimer cette adresse." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "delete_address",
    changes: { message: "Adresse archivee.", address_id: id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function uploadThirdPartyAttachment(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const thirdPartyId = text(formData, "third_party_id");
  const file = formData.get("file");

  if (!thirdPartyId) {
    return { success: false, error: "Identifiant tiers manquant." };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { success: false, error: "Sélectionnez un fichier a joindre." };
  }

  if (file.size > MAX_ATTACHMENT_SIZE) {
    return { success: false, error: "Le fichier ne doit pas depasser 10 Mo." };
  }

  const extension = fileExtension(file.name);
  if (!ALLOWED_ATTACHMENT_EXTENSIONS.has(extension) || !ALLOWED_ATTACHMENT_MIME_TYPES.has(file.type)) {
    return { success: false, error: "Format non autorise. Utilisez PDF, image JPG/PNG/WEBP ou Word." };
  }

  const supabase = await createClient();
  const { data: thirdParty, error: thirdPartyError } = await supabase
    .from("third_parties")
    .select("id")
    .eq("organization_id", workspace.organization.id)
    .eq("id", thirdPartyId)
    .maybeSingle();

  if (thirdPartyError || !thirdParty) {
    return { success: false, error: "Ce tiers est introuvable dans votre organisation." };
  }

  const fileName = safeFileName(file.name) || `piece-jointe.${extension}`;
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const filePath = `${workspace.organization.id}/third_parties/${thirdPartyId}/${timestamp}-${fileName}`;
  const { error: uploadError } = await supabase.storage
    .from(ATTACHMENTS_BUCKET)
    .upload(filePath, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    return { success: false, error: `Upload impossible. Verifiez le bucket Storage "${ATTACHMENTS_BUCKET}".` };
  }

  const { error: insertError } = await supabase.from("third_party_attachments").insert({
    organization_id: workspace.organization.id,
    third_party_id: thirdPartyId,
    file_name: file.name,
    file_path: filePath,
    file_type: extension,
    mime_type: file.type,
    file_size: file.size,
    uploaded_by: workspace.userId,
  });

  if (insertError) {
    await supabase.storage.from(ATTACHMENTS_BUCKET).remove([filePath]);
    return { success: false, error: "Fichier envoye, mais impossible d'enregistrer la piece jointe." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "upload_attachment",
    changes: { message: `Piece jointe ajoutee: ${file.name}.`, file_name: file.name },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export async function archiveThirdPartyAttachment(
  previousState: ThirdPartyActionResult,
  formData: FormData,
): Promise<ThirdPartyActionResult> {
  void previousState;
  const workspace = await requireActiveWorkspace({ modules: ["ventes", "achats"], level: "write" });
  const id = text(formData, "id");
  const thirdPartyId = text(formData, "third_party_id");

  if (!id || !thirdPartyId) {
    return { success: false, error: "Identifiants de piece jointe requis." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("third_party_attachments")
    .update({ archived_at: new Date().toISOString() })
    .eq("organization_id", workspace.organization.id)
    .eq("third_party_id", thirdPartyId)
    .eq("id", id);

  if (error) {
    return { success: false, error: "Impossible d'archiver cette piece jointe." };
  }

  await logThirdPartyActivity({
    organizationId: workspace.organization.id,
    userId: workspace.userId,
    thirdPartyId,
    action: "archive_attachment",
    changes: { message: "Piece jointe archivee.", attachment_id: id },
  });

  revalidatePath(`/tiers/${thirdPartyId}`);
  return { success: true };
}

export type QuickCustomerResult =
  | { success: true; customer: { id: string; name: string; phone: string | null; email: string | null; ice: string | null; city: string | null } }
  | { success: false; error: string; duplicate?: boolean };

/**
 * Creates a customer from inside the invoice form without leaving the page.
 * Same checks, permissions and duplicate warning as the full client form.
 */
export async function createCustomerQuick(formData: FormData): Promise<QuickCustomerResult> {
  formData.set("type_customer", "on");
  formData.delete("type_supplier");
  formData.delete("type_prospect");
  if (!text(formData, "country")) formData.set("country", "MA");
  formData.set("status", "active");
  const result = await persistThirdParty(formData);
  if (!result.success) {
    const duplicate = "data" in result && Boolean(result.data?.duplicate);
    return { success: false, error: result.error ?? "Le client n’a pas pu être créé.", duplicate };
  }
  revalidatePath("/tiers");
  revalidatePath("/facturation/factures/new");
  return {
    success: true,
    customer: {
      id: result.id,
      name: result.name ?? text(formData, "name") ?? "",
      phone: text(formData, "phone"),
      email: text(formData, "email"),
      ice: text(formData, "ice"),
      city: text(formData, "city"),
    },
  };
}
