// Partage d’une facture par WhatsApp : construit seulement un lien wa.me.
// Rien n’est envoyé par Felexia : WhatsApp s’ouvre chez l’utilisateur, qui relit puis envoie lui-même.
import { amountInWords } from "@shop/core";

/** Numéro au format international sans « + » (Maroc par défaut), ou null s’il est inutilisable. */
export function normalizeWhatsAppPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^0[5-7]\d{8}$/.test(digits)) digits = `212${digits.slice(1)}`;
  if (/^[5-7]\d{8}$/.test(digits)) digits = `212${digits}`;
  if (digits.startsWith("2120")) digits = `212${digits.slice(4)}`;
  return /^\d{8,15}$/.test(digits) ? digits : null;
}

function money(value: number, currency: string) {
  // Format fixe « 1 200,00 », identique sur tous les navigateurs et serveurs.
  const [int, dec] = Math.abs(value).toFixed(2).split(".");
  const amount = `${value < 0 ? "-" : ""}${int.replace(/\B(?=(\d{3})+(?!\d))/g, " ")},${dec}`;
  return `${amount} ${currency || "MAD"}`;
}

function dateFr(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const [y, m, d] = value.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

export type InvoiceShareInput = {
  invoiceNumber: string;
  invoiceDate: string | null;
  dueDate?: string | null;
  customerName: string | null;
  companyName: string | null;
  totalTtc: number;
  remaining: number;
  currency?: string | null;
};

export function buildInvoiceWhatsAppMessage(input: InvoiceShareInput): string {
  const currency = input.currency || "MAD";
  const lines = [
    input.customerName ? `Bonjour ${input.customerName},` : "Bonjour,",
    "",
    `Veuillez trouver ci-joint notre facture ${input.invoiceNumber}${dateFr(input.invoiceDate) ? ` du ${dateFr(input.invoiceDate)}` : ""}.`,
    `Montant TTC : ${money(input.totalTtc, currency)}`,
  ];
  if (input.remaining > 0 && Math.abs(input.remaining - input.totalTtc) > 0.004) lines.push(`Reste à payer : ${money(input.remaining, currency)}`);
  if (input.remaining <= 0.004) lines.push("Cette facture est réglée. Merci.");
  else if (dateFr(input.dueDate)) lines.push(`Échéance : ${dateFr(input.dueDate)}`);
  lines.push("", "Bien cordialement,");
  if (input.companyName) lines.push(input.companyName);
  return lines.join("\n");
}

/** Lien wa.me : vers le client si son numéro est connu, sinon WhatsApp propose de choisir le contact. */
export function invoiceWhatsAppHref(phone: string | null | undefined, message: string): string {
  const digits = normalizeWhatsAppPhone(phone);
  return `https://wa.me/${digits ?? ""}?text=${encodeURIComponent(message)}`;
}

/** « Arrêtée la présente facture à la somme de : … » (dirhams uniquement). */
export function amountInWordsSentence(total: number, currency: string | null | undefined, documentLabel = "facture"): string | null {
  if ((currency || "MAD").toUpperCase() !== "MAD" || !Number.isFinite(total)) return null;
  const words = amountInWords(Math.round(total * 100), "fr");
  const capitalized = words.charAt(0).toUpperCase() + words.slice(1);
  return `Arrêtée la présente ${documentLabel} à la somme de : ${capitalized} toutes taxes comprises.`;
}
