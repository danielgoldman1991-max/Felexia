"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { uploadOrganizationLogoForOrganization } from "@/lib/organization-actions";
import { isOrganizationOwnedObjectPath } from "@/lib/storage/organization-object-path";

export type CompanyState = {
  error: string | null;
  success: boolean;
  message?: string;
  logo_url?: string | null;
  fieldErrors?: Record<string, string>;
};

function canManageCompanySettings(roleName: string | null): boolean {
  if (!roleName) return false;
  const normalized = roleName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  return ["owner", "admin", "administrator", "administrateur"].includes(normalized);
}

export async function updateCompanyAction(
  _prev: CompanyState,
  formData: FormData,
): Promise<CompanyState> {
  try {
    const workspace = await requireActiveWorkspace();
    const { enforceModuleWrite } = await import("@/lib/auth/module-permission");
    const gate = await enforceModuleWrite(workspace, "parametres", canManageCompanySettings(workspace.role));
    if (gate === "legacy") return { error: "Vous n'avez pas les droits nécessaires.", success: false };
    if (gate) return { error: gate, success: false };

    const supabase = await createClient();
    const data: Record<string, string | null> = {};
    const fields = [
      "legal_name", "commercial_name", "forme_juridique", "ice", "rc", "ville_rc", "if_number",
      "patente", "cnss", "tax_identifier", "address", "city", "country",
      "phone", "email", "website", "activity", "currency", "footer_text",
    ];

    for (const field of fields) {
      const val = formData.get(field);
      data[field] = typeof val === "string" && val.trim() ? val.trim() : null;
    }
    if (data.ice && !/^\d{15}$/.test(data.ice)) {
      return { error: "L'ICE doit contenir exactement 15 chiffres.", success: false, fieldErrors: { ice: "L'ICE doit contenir exactement 15 chiffres." } };
    }

    const logoFile = formData.get("logo") as File | null;
    const submittedLogoPath = formData.get("logo_path");
    const submittedLogoUrl = formData.get("logo_url");
    const logoPath =
      typeof submittedLogoPath === "string" && submittedLogoPath.trim()
        ? submittedLogoPath.trim()
        : null;
    const logoUrl =
      typeof submittedLogoUrl === "string" && submittedLogoUrl.trim()
        ? submittedLogoUrl.trim()
        : null;

    let logoUrlValue: string | null = null;
    let logoPathValue: string | null = null;

    if (logoPath && logoUrl) {
      const orgId = workspace.organization.id;
      const ext = logoPath.split(".").pop()?.toLowerCase();

      if (!isOrganizationOwnedObjectPath(logoPath, orgId)) {
        return { error: "Chemin de logo invalide.", success: false };
      }
      if (!ext || !["png", "jpg", "webp"].includes(ext)) {
        return { error: "Chemin de logo invalide.", success: false };
      }

      const { data: currentOrganization } = await supabase
        .from("organizations")
        .select("logo_path")
        .eq("id", orgId)
        .maybeSingle();

      const previousLogoPath =
        typeof currentOrganization?.logo_path === "string"
          ? currentOrganization.logo_path
          : null;

      const { error: persistError } = await supabase.rpc("set_organization_logo", {
        p_organization_id: orgId,
        p_logo_url: logoUrl,
        p_logo_path: logoPath,
      });
      if (persistError) {
        return { error: persistError.message, success: false };
      }

      if (
        previousLogoPath &&
        previousLogoPath !== logoPath &&
        isOrganizationOwnedObjectPath(previousLogoPath, orgId)
      ) {
        const { error: removeError } = await supabase.storage
          .from("organization-logos")
          .remove([previousLogoPath]);
        if (removeError) {
          console.warn("Logo precedent non supprime:", removeError.message);
        }
      }

      logoUrlValue = logoUrl;
      logoPathValue = logoPath;
    } else if (logoFile && logoFile.size > 0) {
      const orgId = workspace.organization.id;
      const uploadResult = await uploadOrganizationLogoForOrganization(orgId, logoFile);
      if (!uploadResult.success) {
        return { error: uploadResult.error ?? "Erreur upload logo.", success: false };
      }
      logoUrlValue = uploadResult.logo_url ?? null;
      logoPathValue = uploadResult.logo_path ?? null;
    }

    const upsertData: Record<string, unknown> = {
      organization_id: workspace.organization.id,
      ...data,
    };

    // Ne mettre à jour le logo que si un nouveau fichier a été uploadé
    if (logoUrlValue !== null && logoPathValue !== null) {
      upsertData.logo_url = logoUrlValue;
      upsertData.logo_path = logoPathValue;
    }

    const { error } = await supabase
      .from("company_settings")
      .upsert(upsertData, { onConflict: "organization_id" });

    if (error) {
      console.error("updateCompanyAction error:", error.message);
      return { error: error.message, success: false };
    }

    if (data.legal_name) {
      const { error: nameError } = await supabase.from("organizations").update({
        name: data.legal_name,
        legal_name: data.legal_name,
        commercial_name: data.commercial_name,
        ice: data.ice,
        updated_at: new Date().toISOString(),
      }).eq("id", workspace.organization.id);
      if (nameError) console.error("[company] organization name", nameError.message);
    }

    await logAudit(
      workspace.organization.id,
      "update_company_settings",
      "company_settings",
      workspace.organization.id,
      data,
    );

    revalidatePath("/parametres/entreprise");
    revalidatePath("/parametres/entreprise/**");
    revalidatePath("/", "layout");
    return {
      error: null,
      success: true,
      message: "Informations enregistrées avec succès.",
      logo_url: logoUrlValue,
    };
  } catch (err) {
    console.error("updateCompanyAction error:", err);
    return {
      error: err instanceof Error ? err.message : "Erreur inconnue lors de l’enregistrement.",
      success: false,
    };
  }
}
