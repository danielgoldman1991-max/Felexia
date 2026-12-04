"use server";

import { revalidatePath } from "next/cache";
import { requireActiveWorkspace } from "@/lib/auth";
import { isAdminRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { hasFullErpAccess } from "@/lib/launch-access";
import { checkNumberingDraft, documentNumberingErrorMessage, documentNumberingTypes, isDocumentNumberingKey, type NumberingParts, type NumberingSeparator, type NumberingYear } from "@/lib/document-numbering-model";

export type DocumentNumberingActionState = { success: boolean; error: string | null; message?: string; key?: string };

/** Paramètres › Numérotation : format et numéro de départ d’un type de document, uniquement vers l’avant. */
export async function setDocumentNumberingAction(_previous: DocumentNumberingActionState, formData: FormData): Promise<DocumentNumberingActionState> {
  const workspace = await requireActiveWorkspace();
  const { enforceModuleWrite } = await import("@/lib/auth/module-permission");
  const gate = await enforceModuleWrite(workspace, "parametres", isAdminRole(workspace.role));
  if (gate === "legacy" || !isAdminRole(workspace.role)) return { success: false, error: documentNumberingErrorMessage({ message: "NUMBERING_ADMIN_REQUIRED" }) };
  if (gate) return { success: false, error: gate };
  if (["organizationId", "organization_id", "p_organization_id"].some((key) => formData.has(key))) return { success: false, error: "L’entreprise est déterminée par votre session." };
  const text = (key: string) => typeof formData.get(key) === "string" ? String(formData.get(key)).trim() : "";
  const key = text("counterKey");
  if (!isDocumentNumberingKey(key)) return { success: false, error: documentNumberingErrorMessage({ message: "NUMBERING_UNKNOWN_COUNTER" }) };
  const fullAccess = await hasFullErpAccess(workspace.organization.id);
  if (!documentNumberingTypes(fullAccess).some((type) => type.key === key)) return { success: false, error: documentNumberingErrorMessage({ message: "NUMBERING_UNKNOWN_COUNTER" }), key };
  const separator = text("separator");
  const year = text("year");
  const parts: NumberingParts = {
    prefix: text("prefix").toUpperCase(),
    separator: (["-", "/", "_", ".", ""].includes(separator) ? separator : "-") as NumberingSeparator,
    year: (["none", "AAAA", "AA"].includes(year) ? year : "none") as NumberingYear,
    month: text("month") === "on",
  };
  const padding = Number(text("padding"));
  const nextText = text("nextNumber");
  const nextNumber = /^\d+$/.test(nextText) ? Number(nextText) : Number.NaN;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca" }).format(new Date());
  const draft = checkNumberingDraft(parts, padding, nextNumber, today);
  if (draft.error) return { success: false, error: draft.error, key };
  const revision = text("expectedRevision");
  if (!/^[a-f0-9]{32}$/.test(revision)) return { success: false, error: "Actualisez la page avant de modifier la numérotation.", key };
  const reason = text("reason");
  if (reason.length < 5 || reason.length > 500) return { success: false, error: "Indiquez le motif du changement (entre 5 et 500 caractères).", key };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_document_numbering", {
    p_organization_id: workspace.organization.id,
    p_counter_key: key,
    p_template: draft.template,
    p_padding: padding,
    p_reset_period: draft.resetPeriod,
    p_next_number: nextNumber,
    p_expected_revision: revision,
    p_reason: reason,
  });
  if (error) return { success: false, error: documentNumberingErrorMessage(error), key };
  const items = (data as { items?: { counter_key?: string; snapshot?: { next_document_number?: string } }[] } | null)?.items ?? [];
  const next = items.find((item) => item.counter_key === key)?.snapshot?.next_document_number ?? draft.preview;
  revalidatePath("/parametres/numerotation");
  return { success: true, error: null, key, message: `Numérotation enregistrée. Le prochain document portera le numéro ${next}.` };
}
