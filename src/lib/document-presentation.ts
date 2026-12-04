// Personnalisation des PDF (factures et documents de vente). Module pur, partagé client / serveur.
// Les valeurs absentes (migration non installée, réglages jamais enregistrés) donnent l’apparence Felexia actuelle.

export const DEFAULT_DOCUMENT_COLOR = "#2454D8";
export const DEFAULT_TABLE_HEADER_TEXT = "#FFFFFF";
/** Ancienne valeur par défaut du formulaire, jamais appliquée aux PDF : traitée comme « non réglée ». */
const LEGACY_UNUSED_DEFAULT = "#111827";

export type DocumentTheme = { key: string; label: string; color: string };

export const DOCUMENT_THEMES: DocumentTheme[] = [
  { key: "felexia", label: "Bleu Felexia", color: "#2454D8" },
  { key: "emeraude", label: "Émeraude", color: "#0F9D58" },
  { key: "ocean", label: "Bleu océan", color: "#0369A1" },
  { key: "indigo", label: "Indigo", color: "#4338CA" },
  { key: "teal", label: "Vert d’eau", color: "#0F766E" },
  { key: "pourpre", label: "Pourpre", color: "#7E22CE" },
  { key: "ambre", label: "Ambre", color: "#B45309" },
  { key: "bordeaux", label: "Bordeaux", color: "#B91C1C" },
  { key: "ardoise", label: "Ardoise", color: "#334155" },
];

export const DOCUMENT_COLUMNS = [
  { key: "index", label: "N° de ligne" },
  { key: "unit", label: "Unité" },
  { key: "unit_price", label: "Prix unitaire HT" },
  { key: "discount", label: "Remise" },
  { key: "tax_rate", label: "TVA" },
  { key: "total_ht", label: "Total HT" },
  { key: "total_ttc", label: "Total TTC" },
] as const;
export type DocumentColumnKey = (typeof DOCUMENT_COLUMNS)[number]["key"];
export type DocumentColumns = Record<DocumentColumnKey, boolean>;
export const DEFAULT_DOCUMENT_COLUMNS: DocumentColumns = { index: true, unit: true, unit_price: true, discount: true, tax_rate: true, total_ht: true, total_ttc: true };

export const WATERMARK_MODES = [
  { key: "none", label: "Aucun" },
  { key: "logo", label: "Mon logo" },
  { key: "text", label: "Un texte" },
] as const;
export type WatermarkMode = (typeof WATERMARK_MODES)[number]["key"];

export const VAT_RATE_CHOICES = [20, 14, 10, 7, 0] as const;

/** Hauteur du logo sur le PDF, en pixels. Le rapport largeur/hauteur du fichier est conservé (object-fit: contain). */
export const DEFAULT_LOGO_HEIGHT = 52;
export const MIN_LOGO_HEIGHT = 32;
export const MAX_LOGO_HEIGHT = 96;
export const LOGO_HEIGHT_PRESETS = [
  { key: "small", label: "Petit", height: 36 },
  { key: "medium", label: "Moyen", height: 52 },
  { key: "large", label: "Grand", height: 80 },
] as const;
/** Cadre du logo : 128×52 à la taille moyenne, pour laisser de la place aux logos larges. */
export const LOGO_FRAME_RATIO = 128 / 52;

export function clampLogoHeight(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return DEFAULT_LOGO_HEIGHT;
  return Math.min(MAX_LOGO_HEIGHT, Math.max(MIN_LOGO_HEIGHT, Math.round(n)));
}

export function logoFrameSize(height: number): { height: number; width: number } {
  const logoHeight = clampLogoHeight(height);
  return { height: logoHeight, width: Math.round(logoHeight * LOGO_FRAME_RATIO) };
}

export type DocumentPresentation = {
  /** false tant qu’aucun thème ni couleur n’a été choisi : le PDF garde exactement l’apparence Felexia actuelle. */
  customized: boolean;
  themeKey: string;
  titleColor: string;
  tableHeaderColor: string;
  tableHeaderTextColor: string;
  watermarkMode: WatermarkMode;
  watermarkText: string | null;
  watermarkOpacity: number;
  logoHeight: number;
  columns: DocumentColumns;
  showAmountInWords: boolean;
  showStampSignature: boolean;
  stampSignatureLabel: string;
  paymentTerms: string | null;
  legalMentions: string | null;
  footerNote: string | null;
  defaultTaxRate: number | null;
  showIce: boolean;
  showRc: boolean;
};

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) return null;
  return v.toUpperCase();
}

function text(value: unknown, max = 600): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  return v ? v.slice(0, max) : null;
}

export function clampOpacity(value: unknown): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return 0.08;
  return Math.min(0.3, Math.max(0.02, Math.round(n * 100) / 100));
}

export function normalizeColumns(value: unknown): DocumentColumns {
  const out: DocumentColumns = { ...DEFAULT_DOCUMENT_COLUMNS };
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const column of DOCUMENT_COLUMNS) {
      const v = (value as Record<string, unknown>)[column.key];
      if (typeof v === "boolean") out[column.key] = v;
    }
  }
  return out;
}

export function themeByKey(key: unknown): DocumentTheme {
  return DOCUMENT_THEMES.find((theme) => theme.key === key) ?? DOCUMENT_THEMES[0];
}

/** Lit une ligne document_settings (colonnes optionnelles) et rend une présentation complète. */
export function toDocumentPresentation(row: Record<string, unknown> | null | undefined): DocumentPresentation {
  const s = row ?? {};
  const theme = themeByKey(s.pdf_theme);
  const legacyColor = normalizeHexColor(s.primary_color);
  const titleColor = legacyColor && legacyColor !== LEGACY_UNUSED_DEFAULT ? legacyColor : theme.color;
  const mode = WATERMARK_MODES.some((m) => m.key === s.watermark_mode) ? (s.watermark_mode as WatermarkMode) : "none";
  const rate = typeof s.default_tax_rate === "number" || typeof s.default_tax_rate === "string" ? Number(s.default_tax_rate) : NaN;
  return {
    customized: typeof s.pdf_theme === "string" || Boolean(legacyColor && legacyColor !== LEGACY_UNUSED_DEFAULT),
    themeKey: theme.key,
    titleColor,
    tableHeaderColor: normalizeHexColor(s.table_header_color) ?? titleColor,
    tableHeaderTextColor: normalizeHexColor(s.table_header_text_color) ?? DEFAULT_TABLE_HEADER_TEXT,
    watermarkMode: mode,
    watermarkText: text(s.watermark_text, 40),
    watermarkOpacity: clampOpacity(s.watermark_opacity),
    logoHeight: clampLogoHeight(s.pdf_logo_height ?? s.logo_height),
    columns: normalizeColumns(s.visible_columns),
    showAmountInWords: s.show_amount_in_words !== false,
    showStampSignature: s.show_stamp_signature !== false,
    stampSignatureLabel: text(s.stamp_signature_label, 60) ?? "Cachet et signature",
    paymentTerms: text(s.invoice_terms),
    legalMentions: text(s.legal_mentions),
    footerNote: text(s.footer_note, 300),
    defaultTaxRate: (VAT_RATE_CHOICES as readonly number[]).includes(rate) ? rate : null,
    showIce: s.show_ice !== false,
    showRc: s.show_rc !== false,
  };
}

/** Contraste lisible pour un texte posé sur une couleur (aperçu et PDF). */
export function readableTextOn(hex: string): "#FFFFFF" | "#14213D" {
  const v = normalizeHexColor(hex) ?? DEFAULT_DOCUMENT_COLOR;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.45 ? "#14213D" : "#FFFFFF";
}

/** Variables CSS posées sur la page imprimée. */
export function documentStyleVars(p: DocumentPresentation): Record<string, string> {
  const logo = logoFrameSize(p.logoHeight);
  return {
    "--doc-accent": p.titleColor,
    "--doc-table-head-bg": p.tableHeaderColor,
    "--doc-table-head-ink": p.tableHeaderTextColor,
    "--doc-watermark-opacity": String(p.watermarkOpacity),
    "--doc-logo-height": `${logo.height}px`,
    "--doc-logo-width": `${logo.width}px`,
  };
}

/** Le taux choisi dans Paramètres › Documents devient le taux proposé sur une nouvelle ligne (s’il existe dans la liste). */
export function applyDefaultTaxRate<T extends { rate: number | string; is_default?: boolean | null }>(rates: T[], defaultRate: number | null): T[] {
  if (defaultRate === null || !rates.some((tax) => Number(tax.rate) === defaultRate)) return rates;
  let marked = false;
  return rates.map((tax) => {
    const isDefault = !marked && Number(tax.rate) === defaultRate;
    if (isDefault) marked = true;
    return { ...tax, is_default: isDefault };
  });
}
