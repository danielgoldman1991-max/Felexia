import { LEGAL_CONFIG } from "@/lib/legal/legal-config";

/** Public Felexia Team number already used by the floating WhatsApp button. */
export const FELEXIA_WHATSAPP_NUMBER = "212614505090";

export function getProWhatsAppHref(message = "Bonjour, je souhaite un devis Felexia PRO pour mon entreprise."): string {
  return `https://wa.me/${FELEXIA_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

/** Public quote form on /pro (sends the request to the team, with WhatsApp / e-mail as fallback). */
export const PRO_QUOTE_FORM_PATH = "/pro#demande-devis";

/**
 * Link to the PRO quote / demo form on /pro, which sends the request directly to the team.
 * The company name is prefilled when known. Replaces the former e-mail draft (audit Hormozi, défaut 4).
 */
export function getProQuoteHref({ organizationName }: { organizationName?: string; organizationId?: string } = {}): string {
  const name = organizationName?.trim();
  return name ? `/pro?entreprise=${encodeURIComponent(name.slice(0, 160))}#demande-devis` : PRO_QUOTE_FORM_PATH;
}

/** Fallback only, shown when the form cannot be sent: opens a draft in the visitor's mail app. */
export function getProQuoteMailtoHref({ organizationName, organizationId }: { organizationName?: string; organizationId?: string } = {}): string {
  const email = LEGAL_CONFIG.legalEmail.trim() || "contact@felexia.pro";
  const subject = "Felexia PRO — demande de devis";
  const body = [
    "Bonjour,",
    "",
    "Je souhaite recevoir un devis pour Felexia PRO, la version complète de l’ERP.",
    "",
    `Entreprise : ${organizationName ?? ""}`,
    ...(organizationId ? [`Identifiant entreprise : ${organizationId}`] : []),
    "Mes besoins : ",
    "",
    "Merci.",
  ].join("\n");
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
