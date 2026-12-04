import "server-only";
import { createClient } from "@/lib/supabase/server";
import { toDocumentPresentation, type DocumentPresentation } from "@/lib/document-presentation";

/** Réglages PDF de l’entreprise. Toute erreur de lecture rend l’apparence standard, jamais une page cassée. */
export async function getDocumentPresentation(organizationId: string): Promise<DocumentPresentation> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.from("document_settings").select("*").eq("organization_id", organizationId).maybeSingle();
    return toDocumentPresentation((data as Record<string, unknown> | null) ?? null);
  } catch {
    return toDocumentPresentation(null);
  }
}
