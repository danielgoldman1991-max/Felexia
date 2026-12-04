// Pure rules of the customer invoice number (shared by the form, the settings and the tests).
// The database applies the same rules: migration 20261204090000_customer_invoice_numbering.sql.

export type InvoiceResetPeriod = "monthly" | "yearly" | "never";

export type InvoiceNumberingFormat = {
  template: string;
  padding: number;
  resetPeriod: InvoiceResetPeriod;
};

export type InvoiceNumberAnalysis =
  | { ok: true; format: InvoiceNumberingFormat; prefix: string; counter: number; next: string }
  | { ok: false; error: string };

export type InvoiceNumberingContext = {
  /** The migration is installed and the RPC answered. */
  ready: boolean;
  /** The organization has no customer invoice yet. */
  firstInvoice: boolean;
  isAdmin: boolean;
  configured: boolean;
  format: InvoiceNumberingFormat;
  /** Number the next invoice receives when nothing is changed (for `today`). */
  proposedNumber: string | null;
  /** Counter of the proposed number, and the date it was computed for. */
  nextCounter: number;
  today: string;
};

export type ValidatedInvoiceRef = { invoice_number: string; invoice_date: string | null; status?: string | null };

export type NumberingWarning = { kind: "gap" | "date"; message: string };

export const DEFAULT_INVOICE_TEMPLATE = "FAC-{AA}{MM}-{N}";
export const DEFAULT_INVOICE_FORMAT: InvoiceNumberingFormat = { template: DEFAULT_INVOICE_TEMPLATE, padding: 5, resetPeriod: "monthly" };
export const INVOICE_NUMBER_MAX_LENGTH = 40;
export const INVOICE_COUNTER_MAX = 2_147_483_646;
export const INVOICE_NUMBER_CHARACTERS = /^[A-Za-z0-9/_.-]+$/;
const TEMPLATE_PATTERN = /^([A-Za-z0-9/_.-]|\{AAAA\}|\{AA\}|\{MM\})+\{N\}$/;

export const INVOICE_NUMBERING_MIGRATION_MESSAGE = "La personnalisation du numéro sera disponible après l’activation de la numérotation par l’équipe Felexia.";

function dateParts(date: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { yyyy: match[1], yy: match[1].slice(2), mm: match[2] };
}

export function resetPeriodForTemplate(template: string): InvoiceResetPeriod {
  if (template.includes("{MM}")) return "monthly";
  if (template.includes("{AA")) return "yearly";
  return "never";
}

export function validateTemplate(template: string, padding: number, resetPeriod: InvoiceResetPeriod = resetPeriodForTemplate(template)): string | null {
  if (template.length < 4 || template.length > INVOICE_NUMBER_MAX_LENGTH || !TEMPLATE_PATTERN.test(template)) {
    return "Utilisez uniquement des lettres, des chiffres et les séparateurs - / _ . ; le compteur {N} doit terminer le numéro.";
  }
  if (!Number.isInteger(padding) || padding < 1 || padding > 10) return "Le compteur doit compter entre 1 et 10 chiffres.";
  if (resetPeriod !== resetPeriodForTemplate(template)) return "La remise à 1 du compteur doit suivre les éléments de date du format.";
  return null;
}

export function renderPrefix(template: string, date: string) {
  const parts = dateParts(date);
  if (!parts) return null;
  return template.replace("{N}", "").replaceAll("{AAAA}", parts.yyyy).replaceAll("{AA}", parts.yy).replaceAll("{MM}", parts.mm);
}

export function renderInvoiceNumber(format: InvoiceNumberingFormat, date: string, counter: number) {
  const prefix = renderPrefix(format.template, date);
  if (prefix === null) return null;
  return `${prefix}${String(counter).padStart(format.padding, "0")}`;
}

/** Human description of a template: {AAAA} → année, etc. */
export function describeTemplate(template: string) {
  return template.replaceAll("{AAAA}", "[année]").replaceAll("{AA}", "[année sur 2 chiffres]").replaceAll("{MM}", "[mois]").replace("{N}", "[compteur]");
}

export function resetPeriodLabel(period: InvoiceResetPeriod) {
  return period === "monthly" ? "Le compteur repart à 1 chaque mois." : period === "yearly" ? "Le compteur repart à 1 chaque année." : "Le compteur continue sans remise à 1.";
}

/**
 * Reads a number typed by the user (F-2025-12-0148) and finds its format:
 * the final digits are the counter; the year and month of the invoice date become date parts.
 */
export function analyzeInvoiceNumber(rawNumber: string, invoiceDate: string): InvoiceNumberAnalysis {
  const number = rawNumber.trim();
  const parts = dateParts(invoiceDate);
  if (!parts) return { ok: false, error: "Indiquez d’abord une date de facture valide." };
  if (!number) return { ok: false, error: "Indiquez le numéro de la facture." };
  if (number.length > INVOICE_NUMBER_MAX_LENGTH) return { ok: false, error: `Le numéro ne doit pas dépasser ${INVOICE_NUMBER_MAX_LENGTH} caractères.` };
  if (!INVOICE_NUMBER_CHARACTERS.test(number)) return { ok: false, error: "Utilisez uniquement des lettres, des chiffres et les séparateurs - / _ . (sans espace)." };
  if (!/[A-Za-z0-9]/.test(number[0])) return { ok: false, error: "Le numéro doit commencer par une lettre ou un chiffre." };
  const match = /^(.*?)(\d+)$/.exec(number);
  if (!match) return { ok: false, error: "Le numéro doit se terminer par le compteur (par exemple 0148)." };
  const literal = match[1];
  let digits = match[2];
  let datePart = "";
  // Compact numbers such as F2025120148 or FA261200001: split the date from the counter.
  if (literal === "" || /[^0-9]$/.test(literal)) {
    if (digits.length >= parts.yyyy.length + 2 + 3 && digits.startsWith(parts.yyyy + parts.mm)) {
      datePart = "{AAAA}{MM}"; digits = digits.slice(6);
    } else if (digits.length >= 4 + 3 && digits.startsWith(parts.yy + parts.mm) && !/\{/.test(literal)) {
      datePart = "{AA}{MM}"; digits = digits.slice(4);
    }
  }
  const counter = Number(digits);
  if (!Number.isSafeInteger(counter) || counter < 1 || counter > INVOICE_COUNTER_MAX) return { ok: false, error: "Le compteur doit être un nombre supérieur ou égal à 1." };
  if (digits.length > 10) return { ok: false, error: "Le compteur doit compter au plus 10 chiffres." };
  let templatePrefix = literal;
  if (!datePart) {
    const bounded = (value: string) => new RegExp(`(^|[^0-9])${value}(?=[^0-9]|$)`);
    const yearMonth = new RegExp(`(^|[^0-9])${parts.yyyy}([-/_.]?)${parts.mm}(?=[^0-9]|$)`);
    const shortYearMonth = bounded(`${parts.yy}${parts.mm}`);
    if (yearMonth.test(templatePrefix)) templatePrefix = templatePrefix.replace(yearMonth, (_all, before: string, separator: string) => `${before}{AAAA}${separator}{MM}`);
    else if (shortYearMonth.test(templatePrefix)) templatePrefix = templatePrefix.replace(shortYearMonth, (_all, before: string) => `${before}{AA}{MM}`);
    else if (bounded(parts.yyyy).test(templatePrefix)) templatePrefix = templatePrefix.replace(bounded(parts.yyyy), (_all, before: string) => `${before}{AAAA}`);
  }
  const template = `${templatePrefix}${datePart}{N}`;
  const format: InvoiceNumberingFormat = { template, padding: digits.length, resetPeriod: resetPeriodForTemplate(template) };
  const templateError = validateTemplate(format.template, format.padding, format.resetPeriod);
  if (templateError) return { ok: false, error: templateError };
  const prefix = renderPrefix(template, invoiceDate)!;
  const next = renderInvoiceNumber(format, invoiceDate, counter + 1)!;
  return { ok: true, format, prefix, counter, next };
}

/** Splits a stored number into its series and counter (same rule as the database guard). */
export function splitInvoiceNumber(number: string, seriesPrefix?: string | null) {
  const value = number.trim();
  if (seriesPrefix && value.startsWith(seriesPrefix) && /^\d+$/.test(value.slice(seriesPrefix.length))) {
    return { prefix: seriesPrefix, counter: Number(value.slice(seriesPrefix.length)) };
  }
  const match = /^(.*[^0-9])?(\d+)$/.exec(value);
  if (!match) return null;
  return { prefix: match[1] ?? "", counter: Number(match[2]) };
}

function formatDate(date: string) {
  const parts = dateParts(date);
  return parts ? `${date.slice(8, 10)}/${parts.mm}/${parts.yyyy}` : date;
}

/**
 * Non-blocking checks before validating an invoice: numbers skipped in its series and an
 * invoice date earlier than the previous validated invoice (art. 145 du CGI : numérotation
 * chronologique et continue). `series` lists the other invoices of the organization (any status).
 */
export function numberingWarnings(invoice: { invoice_number: string; invoice_date: string | null }, series: ValidatedInvoiceRef[], seriesPrefix?: string | null): NumberingWarning[] {
  const own = splitInvoiceNumber(invoice.invoice_number, seriesPrefix);
  if (!own) return [];
  const sameSeries = series
    .map((row) => ({ row, parsed: splitInvoiceNumber(row.invoice_number, own.prefix) }))
    .filter((item): item is { row: ValidatedInvoiceRef; parsed: { prefix: string; counter: number } } => !!item.parsed && item.parsed.prefix === own.prefix && item.row.invoice_number.trim() !== invoice.invoice_number.trim());
  const validated = sameSeries.filter((item) => item.row.status !== "draft");
  const warnings: NumberingWarning[] = [];
  const previous = validated.filter((item) => item.parsed.counter < own.counter).sort((a, b) => b.parsed.counter - a.parsed.counter)[0];
  if (previous) {
    const between = own.counter - previous.parsed.counter - 1;
    if (between > 0) {
      const drafts = sameSeries.filter((item) => item.row.status === "draft" && item.parsed.counter > previous.parsed.counter && item.parsed.counter < own.counter)
        .sort((a, b) => a.parsed.counter - b.parsed.counter);
      const missing = between - drafts.length;
      if (drafts.length > 0) {
        const names = drafts.slice(0, 3).map((item) => item.row.invoice_number).join(", ") + (drafts.length > 3 ? "…" : "");
        warnings.push({ kind: "gap", message: `${drafts.length === 1 ? "La facture" : "Les factures"} ${names} ${drafts.length === 1 ? "est encore en brouillon" : "sont encore en brouillon"}, avec un numéro plus petit. Validez-${drafts.length === 1 ? "la" : "les"} ou annulez-${drafts.length === 1 ? "la" : "les"} d’abord pour garder une numérotation continue (art. 145 du CGI).` });
      }
      if (missing > 0) {
        warnings.push({ kind: "gap", message: `${missing === 1 ? "Un numéro manque" : `${missing} numéros manquent`} entre ${previous.row.invoice_number} et ${invoice.invoice_number}. Vérifiez qu’aucune facture n’a été oubliée : la numérotation doit rester continue (art. 145 du CGI).` });
      }
    }
  }
  if (invoice.invoice_date) {
    const later = validated
      .filter((item) => item.parsed.counter < own.counter && item.row.invoice_date && item.row.invoice_date > invoice.invoice_date!)
      .sort((a, b) => (b.row.invoice_date ?? "").localeCompare(a.row.invoice_date ?? ""))[0];
    if (later) {
      warnings.push({ kind: "date", message: `La date de cette facture (${formatDate(invoice.invoice_date)}) est antérieure à celle de la facture validée ${later.row.invoice_number} (${formatDate(later.row.invoice_date!)}). Les numéros doivent suivre l’ordre des dates (art. 145 du CGI) : vérifiez la date avant de valider.` });
    }
  }
  return warnings;
}

/** Gap warning for the settings page: next number above the first free number. */
export function settingsGapWarning(nextNumber: number, minimumNext: number) {
  if (!Number.isSafeInteger(nextNumber) || nextNumber <= minimumNext) return null;
  const missing = nextNumber - minimumNext;
  return `${missing === 1 ? "Un numéro sera sauté" : `${missing} numéros seront sautés`} dans la série. Ce choix reste possible, mais la numérotation doit rester continue (art. 145 du CGI) : notez la raison de ce saut.`;
}

export function isInvoiceNumberingMigrationMissing(error: { code?: string; message?: string } | null | undefined) {
  const message = error?.message ?? "";
  return error?.code === "PGRST202" || error?.code === "PGRST205" || (error?.code === "42883" && /customer_invoice/.test(message)) || (error?.code === "42P01" && /customer_invoice_numbering/.test(message));
}

export function invoiceNumberingErrorMessage(error: { code?: string; message?: string } | null | undefined, fallback = "Le numéro n’a pas pu être enregistré. Réessayez.") {
  const message = error?.message ?? "";
  if (isInvoiceNumberingMigrationMissing(error)) return INVOICE_NUMBERING_MIGRATION_MESSAGE;
  if (/NUMBERING_DUPLICATE_INVOICE_NUMBER|customer_invoices_org_number_normalized_uidx|customer_invoices_organization_id_invoice_number_key/.test(message)) return "Ce numéro est déjà utilisé par une autre facture de l’entreprise. Choisissez un autre numéro.";
  if (/NUMBERING_BELOW_VALIDATED_NUMBER/.test(message)) return "Ce numéro est inférieur au dernier numéro validé de la même série. Choisissez un numéro plus élevé.";
  if (/NUMBERING_FIRST_INVOICE_ONLY/.test(message)) return "Le numéro se choisit uniquement pour la première facture. Une facture existe déjà : actualisez la page ; le prochain numéro se règle dans Paramètres › Numérotation.";
  if (/NUMBERING_TEMPLATE_MISMATCH/.test(message)) return "L’année ou le mois du numéro ne correspond pas à la date de la facture. Corrigez le numéro ou la date.";
  if (/NUMBERING_INVALID_FORMAT/.test(message)) return "Format de numéro invalide : lettres, chiffres et séparateurs - / _ . uniquement, avec le compteur à la fin.";
  if (/NUMBERING_FORWARD_ONLY/.test(message)) return "Le prochain numéro ne peut qu’avancer. Indiquez un numéro au moins égal au prochain numéro actuel.";
  if (/NUMBERING_BELOW_USED_NUMBER/.test(message)) return "Ce numéro est déjà attribué dans cette série. Indiquez un numéro au moins égal au minimum indiqué.";
  if (/NUMBERING_CONFLICT/.test(message)) return "La numérotation a changé depuis l’ouverture de la page (une facture vient peut-être d’être créée). Actualisez puis réessayez.";
  if (/NUMBERING_REASON_REQUIRED/.test(message)) return "Indiquez le motif du changement (au moins 5 caractères).";
  if (/NUMBERING_INVALID_NEXT_NUMBER/.test(message)) return "Le prochain numéro doit être un entier supérieur ou égal à 1.";
  if (/FINANCE_DOCUMENT_NUMBER_READ_ONLY/.test(message)) return "Le numéro d’une facture validée est figé et ne peut plus être modifié.";
  if (/NUMBERING_ADMIN_REQUIRED|OPERATOR_NUMBERING_READ_ONLY/.test(message) || error?.code === "42501") return "Seul un administrateur de l’entreprise peut choisir la numérotation des factures.";
  return fallback;
}

export function toInvoiceNumberingContext(value: unknown, today: string): InvoiceNumberingContext {
  const fallback: InvoiceNumberingContext = { ready: false, firstInvoice: false, isAdmin: false, configured: false, format: DEFAULT_INVOICE_FORMAT, proposedNumber: null, nextCounter: 1, today };
  if (!value || typeof value !== "object" || Array.isArray(value)) return fallback;
  const row = value as Record<string, unknown>;
  const template = typeof row.template === "string" ? row.template : DEFAULT_INVOICE_TEMPLATE;
  const padding = Number(row.padding ?? 5);
  const resetPeriod: InvoiceResetPeriod = row.reset_period === "yearly" || row.reset_period === "never" ? row.reset_period : "monthly";
  if (validateTemplate(template, padding, resetPeriod)) return fallback;
  const snapshot = row.snapshot && typeof row.snapshot === "object" ? row.snapshot as Record<string, unknown> : {};
  const nextCounter = Number(snapshot.next_number ?? 1);
  const counter = Number.isSafeInteger(nextCounter) && nextCounter >= 1 ? nextCounter : 1;
  const proposed = typeof snapshot.next_document_number === "string" ? snapshot.next_document_number : renderInvoiceNumber({ template, padding, resetPeriod }, today, counter);
  return { ready: true, firstInvoice: row.has_invoices === false, isAdmin: row.is_admin === true, configured: row.configured === true, format: { template, padding, resetPeriod }, proposedNumber: proposed, nextCounter: counter, today };
}

function samePeriod(resetPeriod: InvoiceResetPeriod, a: string, b: string) {
  if (resetPeriod === "never") return true;
  return resetPeriod === "yearly" ? a.slice(0, 4) === b.slice(0, 4) : a.slice(0, 7) === b.slice(0, 7);
}

/** Number proposed for a given invoice date (the counter restarts at 1 in another period). */
export function proposedNumberForDate(context: InvoiceNumberingContext, invoiceDate: string) {
  const counter = samePeriod(context.format.resetPeriod, context.today, invoiceDate) ? context.nextCounter : 1;
  return renderInvoiceNumber(context.format, invoiceDate, counter);
}

/** True when the number keeps a year that does not follow the invoice date (it will stay fixed). */
export function hasFixedYear(format: InvoiceNumberingFormat) {
  return !format.template.includes("{AA") && /(^|[^0-9])(19|20|21)\d{2}([^0-9]|$)/.test(format.template.replace("{N}", ""));
}
