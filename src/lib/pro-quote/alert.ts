import type { ProQuoteLead } from "@/lib/pro-quote/validate";
import { planPreviewEmail } from "@/lib/security/preview-environment";

/**
 * E-mail alert for a new PRO quote request, sent through the Resend HTTP API.
 * Inactive until all three variables exist (no default values on purpose):
 *   RESEND_API_KEY          Resend API key
 *   PRO_QUOTE_ALERT_FROM    verified sender, e.g. "Felexia <alertes@felexia.pro>"
 *   PRO_QUOTE_ALERT_TO      internal recipient(s), comma-separated (team only)
 * The request is always stored first; this function never decides the response.
 */
export type AlertConfig = { apiKey: string; from: string; to: string[] };

export function readAlertConfig(env: Record<string, string | undefined> = process.env): AlertConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.PRO_QUOTE_ALERT_FROM?.trim();
  const to = (env.PRO_QUOTE_ALERT_TO ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  if (!apiKey || !from || to.length === 0 || to.length > 5) return null;
  return { apiKey, from, to };
}

export function alertText(lead: ProQuoteLead, receivedAt = new Date()): { subject: string; text: string } {
  const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Africa/Casablanca" }).format(receivedAt);
  const subject = `Nouvelle demande de devis PRO : ${lead.company}`.slice(0, 150);
  const text = [
    "Nouvelle demande de devis Felexia PRO (formulaire felexia.pro/pro).",
    "",
    `Reçue le : ${when} (heure du Maroc)`,
    `Nom : ${lead.fullName}`,
    `Entreprise : ${lead.company}`,
    `Téléphone / WhatsApp : ${lead.phone}`,
    `E-mail : ${lead.email ?? "non indiqué"}`,
    `Taille de l’équipe : ${lead.teamSize ?? "non indiquée"}`,
    "",
    "Besoins :",
    lead.needs ?? "non indiqués",
    "",
    "La demande est enregistrée dans Supabase, table pro_quote_requests.",
  ].join("\n");
  return { subject, text };
}

export async function sendProQuoteAlert(lead: ProQuoteLead, deps: { env?: Record<string, string | undefined>; fetcher?: typeof fetch } = {}): Promise<"sent" | "not_configured"> {
  const config = readAlertConfig(deps.env);
  if (!config) return "not_configured";
  const delivery = planPreviewEmail(config.to, deps.env);
  if (!delivery.deliver) {
    console.warn("[PRO-QUOTE] preview email suppressed");
    return "not_configured";
  }
  const { subject, text } = alertText(lead);
  const response = await (deps.fetcher ?? fetch)("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({ from: config.from, to: delivery.to, subject, text, ...(lead.email && delivery.reason !== "preview-allowlist" ? { reply_to: lead.email } : {}) }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`alert_http_${response.status}`);
  return "sent";
}
