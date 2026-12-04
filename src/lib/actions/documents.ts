"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { DOCUMENT_COLUMNS, VAT_RATE_CHOICES, WATERMARK_MODES, clampLogoHeight, clampOpacity, normalizeHexColor, themeByKey } from "@/lib/document-presentation";

export type DocState = { error: string | null; success: boolean; notice?: string | null };

const PERSONALIZATION_PENDING = "Mentions enregistrées. Les thèmes, le filigrane, les colonnes et le montant en lettres seront enregistrables après l’activation de la personnalisation des PDF par l’équipe Felexia.";

function isMissingColumn(error: { code?: string; message?: string } | null) {
  return Boolean(error && (error.code === "PGRST204" || error.code === "42703" || /column .* does not exist|Could not find the '.*' column/i.test(error.message ?? "")));
}

export async function updateDocumentSettingsAction(
  _prev: DocState,
  formData: FormData,
): Promise<DocState> {
  try {
    const workspace = await requireActiveWorkspace();
    const { enforceModuleWrite } = await import("@/lib/auth/module-permission");
    const gate = await enforceModuleWrite(workspace, "parametres", workspace.role === "owner" || workspace.role === "admin");
    if (gate === "legacy") return { error: "Vous n'avez pas les droits nécessaires.", success: false };
    if (gate) return { error: gate, success: false };

    const supabase = await createClient();
    const getVal = (key: string, max = 600): string | null => {
      const v = formData.get(key);
      return typeof v === "string" ? v.trim().slice(0, max) || null : null;
    };
    const getBool = (key: string): boolean => formData.get(key) === "on";
    const theme = themeByKey(getVal("pdf_theme"));
    const titleColor = normalizeHexColor(getVal("primary_color")) ?? theme.color;
    const watermarkMode = WATERMARK_MODES.some((mode) => mode.key === getVal("watermark_mode")) ? getVal("watermark_mode")! : "none";
    const watermarkText = getVal("watermark_text", 40);
    if (watermarkMode === "text" && !watermarkText) return { error: "Indiquez le texte du filigrane (40 caractères au plus).", success: false };
    const rateRaw = getVal("default_tax_rate");
    const rate = rateRaw === null ? null : Number(rateRaw);
    if (rate !== null && !(VAT_RATE_CHOICES as readonly number[]).includes(rate)) return { error: "Choisissez un taux de TVA parmi 20, 14, 10, 7 ou 0 %.", success: false };

    // Numbering is managed by its audited RPC, never by presentation settings.
    const base = {
      invoice_terms: getVal("invoice_terms"),
      legal_mentions: getVal("legal_mentions"),
      footer_note: getVal("footer_note", 300),
      primary_color: titleColor,
      show_ice: getBool("show_ice"),
      show_rc: getBool("show_rc"),
      show_stamp_signature: getBool("show_stamp_signature"),
    };
    const personalization = {
      pdf_theme: theme.key,
      table_header_color: normalizeHexColor(getVal("table_header_color")) ?? titleColor,
      table_header_text_color: normalizeHexColor(getVal("table_header_text_color")) ?? "#FFFFFF",
      watermark_mode: watermarkMode,
      watermark_text: watermarkText,
      watermark_opacity: clampOpacity(getVal("watermark_opacity")),
      visible_columns: Object.fromEntries(DOCUMENT_COLUMNS.map((column) => [column.key, getBool(`column_${column.key}`)])),
      show_amount_in_words: getBool("show_amount_in_words"),
      stamp_signature_label: getVal("stamp_signature_label", 60),
      default_tax_rate: rate,
      pdf_logo_height: clampLogoHeight(getVal("pdf_logo_height")),
    };

    const { data: existing, error: readError } = await supabase.from("document_settings")
      .select("id").eq("organization_id", workspace.organization.id).maybeSingle();
    if (readError) return { error: readError.message, success: false };
    const write = (data: Record<string, unknown>) => existing
      ? supabase.from("document_settings").update(data).eq("organization_id", workspace.organization.id)
      : supabase.from("document_settings").insert({ organization_id: workspace.organization.id, ...data });

    let saved: Record<string, unknown> = { ...base, ...personalization };
    let notice: string | null = null;
    let { error } = await write(saved);
    if (isMissingColumn(error) && "pdf_logo_height" in saved) {
      const withoutLogo = { ...saved };
      delete withoutLogo.pdf_logo_height;
      saved = withoutLogo;
      ({ error } = await write(saved));
      if (!error) notice = "Les autres réglages sont enregistrés. La taille du logo le sera après l’activation de ce réglage par l’équipe Felexia.";
    }
    if (isMissingColumn(error)) {
      saved = base;
      ({ error } = await write(saved));
      notice = PERSONALIZATION_PENDING;
    }
    if (error) return { error: error.message, success: false };

    await logAudit(workspace.organization.id, "update_document_settings", "document_settings", workspace.organization.id, saved);

    revalidatePath("/parametres/documents");
    return { error: null, success: true, notice };
  } catch (err) {
    return { error: (err as Error).message, success: false };
  }
}
