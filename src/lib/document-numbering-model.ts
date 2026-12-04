// Numérotation par type de document : construction du format à partir de choix simples
// (préfixe, séparateur, année, mois, zéros, numéro de départ) et aperçu immédiat.
// Mêmes jetons et mêmes règles que la numérotation des factures clients ({AAAA} {AA} {MM} {N}).
import { INVOICE_COUNTER_MAX, renderInvoiceNumber, resetPeriodForTemplate, validateTemplate, type InvoiceResetPeriod } from "@/lib/invoice-numbering-model";

export const DOCUMENT_NUMBERING_TYPES = [
  { key: "customer_payment", label: "Règlements clients", standardPrefix: "REG", light: true },
  { key: "customer_credit_note", label: "Avoirs clients", standardPrefix: "AV", light: true },
  { key: "supplier_invoice", label: "Factures fournisseurs (n° interne)", standardPrefix: "FF", light: true },
  { key: "supplier_credit_note", label: "Avoirs fournisseurs", standardPrefix: "AVF", light: true },
  { key: "supplier_payment", label: "Règlements fournisseurs", standardPrefix: "RFO", light: true },
  { key: "sales_quote", label: "Devis", standardPrefix: "DEV", light: false },
  { key: "sales_order", label: "Commandes clients", standardPrefix: "CMD", light: false },
  { key: "sales_delivery", label: "Bons de livraison", standardPrefix: "BL", light: false },
  { key: "sales_return", label: "Bons de retour", standardPrefix: "BR", light: false },
  { key: "customer_reminder", label: "Relances", standardPrefix: "REL", light: false },
  { key: "purchase_order", label: "Commandes fournisseurs", standardPrefix: "CF", light: false },
  { key: "purchase_receipt", label: "Bons de réception", standardPrefix: "REC", light: false },
] as const;

export type DocumentNumberingKey = (typeof DOCUMENT_NUMBERING_TYPES)[number]["key"];
export type NumberingSeparator = "-" | "/" | "_" | "." | "";
export type NumberingYear = "none" | "AAAA" | "AA";
export type NumberingParts = { prefix: string; separator: NumberingSeparator; year: NumberingYear; month: boolean };

export const NUMBERING_SEPARATORS: { value: NumberingSeparator; label: string }[] = [
  { value: "-", label: "Tiret (-)" },
  { value: "/", label: "Barre (/)" },
  { value: "_", label: "Souligné (_)" },
  { value: ".", label: "Point (.)" },
  { value: "", label: "Aucun" },
];

export function isDocumentNumberingKey(value: unknown): value is DocumentNumberingKey {
  return typeof value === "string" && DOCUMENT_NUMBERING_TYPES.some((type) => type.key === value);
}

export function documentNumberingTypes(fullAccess: boolean) {
  return DOCUMENT_NUMBERING_TYPES.filter((type) => fullAccess || type.light);
}

/** Préfixe : lettres et chiffres uniquement (1 à 12). */
export function prefixError(prefix: string) {
  return /^[A-Za-z0-9]{1,12}$/.test(prefix) ? null : "Le préfixe compte de 1 à 12 lettres ou chiffres.";
}

/** Choix simples → format à jetons. AA : « 2612 » ; AAAA : « 2026-12 ». */
export function buildTemplate(parts: NumberingParts) {
  const sep = parts.separator;
  if (parts.year === "none") return `${parts.prefix}${sep}{N}`;
  const date = parts.year === "AA"
    ? `{AA}${parts.month ? "{MM}" : ""}`
    : `{AAAA}${parts.month ? `${sep}{MM}` : ""}`;
  return `${parts.prefix}${sep}${date}${sep}{N}`;
}

/** Format à jetons → choix simples, ou null pour un format avancé. */
export function parseTemplate(template: string): NumberingParts | null {
  const match = /^([A-Za-z0-9]{1,12})([-/_.]?)(?:(\{AAAA\})(?:\2(\{MM\}))?|(\{AA\})(\{MM\})?)?\2\{N\}$/.exec(template);
  if (!match) return null;
  const [, prefix, separator, yyyy, mmLong, yy, mmShort] = match;
  const parts: NumberingParts = { prefix, separator: separator as NumberingSeparator, year: yyyy ? "AAAA" : yy ? "AA" : "none", month: Boolean(mmLong || mmShort) };
  return buildTemplate(parts) === template ? parts : null;
}

export function resetForParts(parts: NumberingParts): InvoiceResetPeriod {
  return resetPeriodForTemplate(buildTemplate(parts));
}

export type NumberingDraftCheck = { template: string; resetPeriod: InvoiceResetPeriod; error: string | null; preview: string | null };

export function checkNumberingDraft(parts: NumberingParts, padding: number, nextNumber: number, today: string): NumberingDraftCheck {
  const template = buildTemplate(parts);
  const resetPeriod = resetPeriodForTemplate(template);
  const error = prefixError(parts.prefix)
    ?? (parts.month && parts.year === "none" ? "Le mois s’affiche avec l’année." : null)
    ?? validateTemplate(template, padding, resetPeriod)
    ?? (!Number.isInteger(nextNumber) || nextNumber < 1 || nextNumber > INVOICE_COUNTER_MAX ? "Le numéro de départ doit être un entier supérieur ou égal à 1." : null);
  return { template, resetPeriod, error, preview: error ? null : renderInvoiceNumber({ template, padding, resetPeriod }, today, nextNumber) };
}

export function isDocumentNumberingMigrationMissing(error: { code?: string; message?: string } | null | undefined) {
  const message = error?.message ?? "";
  return error?.code === "PGRST202" || error?.code === "PGRST205" || (error?.code === "42883" && /document_numbering/.test(message)) || (error?.code === "42P01" && /document_numbering_formats/.test(message));
}

export function documentNumberingErrorMessage(error: { code?: string; message?: string } | null | undefined) {
  const message = error?.message ?? "";
  if (isDocumentNumberingMigrationMissing(error)) return "La numérotation par type de document sera disponible après son activation par l’équipe Felexia.";
  if (/NUMBERING_PREFIX_IN_USE/.test(message)) return "Ce début de numéro est déjà utilisé par un autre type de document. Choisissez un autre préfixe.";
  if (/NUMBERING_BELOW_USED_NUMBER/.test(message)) return "Ce numéro est déjà attribué dans cette série. Indiquez un numéro au moins égal au minimum indiqué.";
  if (/NUMBERING_FORWARD_ONLY/.test(message)) return "Le prochain numéro ne peut qu’avancer. Indiquez un numéro au moins égal au prochain numéro actuel.";
  if (/NUMBERING_CONFLICT/.test(message) || error?.code === "PT409") return "La numérotation a changé depuis l’ouverture de la page (un document vient peut-être d’être créé). Actualisez puis réessayez.";
  if (/NUMBERING_INVALID_FORMAT/.test(message)) return "Format invalide : lettres, chiffres et séparateurs - / _ . uniquement, avec le compteur à la fin.";
  if (/NUMBERING_REASON_REQUIRED/.test(message)) return "Indiquez le motif du changement (au moins 5 caractères).";
  if (/NUMBERING_INVALID_NEXT_NUMBER/.test(message)) return "Le numéro de départ doit être un entier supérieur ou égal à 1.";
  if (/NUMBERING_UNKNOWN_COUNTER/.test(message)) return "Type de document inconnu.";
  if (/NUMBERING_ADMIN_REQUIRED|OPERATOR_NUMBERING_READ_ONLY/.test(message) || error?.code === "42501") return "Seul un administrateur de l’entreprise peut modifier la numérotation.";
  return "La numérotation n’a pas pu être enregistrée. Actualisez la page puis réessayez.";
}
