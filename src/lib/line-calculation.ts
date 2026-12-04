// Modes de calcul d’une ligne de facture : à la pièce, surface (m²), mètre linéaire, poids (kg), jour.
// La quantité facturée reste la seule valeur utilisée pour les montants ; les dimensions la justifient
// et sont imprimées sous la description.

export const LINE_CALC_MODES = ["unit", "area", "linear", "weight", "day"] as const;
export type LineCalcMode = (typeof LINE_CALC_MODES)[number];

export type LineCalcFields = {
  calc_mode?: LineCalcMode | null;
  calc_width?: number | null;
  calc_height?: number | null;
  calc_count?: number | null;
};

export const LINE_CALC_LABELS: Record<LineCalcMode, { label: string; unit: string; quantityLabel: string }> = {
  unit: { label: "À la pièce", unit: "", quantityLabel: "Quantité" },
  area: { label: "Surface (m²)", unit: "m²", quantityLabel: "Surface (m²)" },
  linear: { label: "Mètre linéaire (ml)", unit: "ml", quantityLabel: "Longueur totale (ml)" },
  weight: { label: "Poids (kg)", unit: "kg", quantityLabel: "Poids (kg)" },
  day: { label: "Jour", unit: "jour", quantityLabel: "Nombre de jours" },
};

const MAX_DIMENSION = 1_000_000;

export function isLineCalcMode(value: unknown): value is LineCalcMode {
  return typeof value === "string" && (LINE_CALC_MODES as readonly string[]).includes(value);
}

export function usesDimensions(mode: LineCalcMode | null | undefined) {
  return mode === "area" || mode === "linear";
}

function round3(value: number) {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

function positive(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "string" ? Number(value.replace(",", ".")) : Number(value);
  return Number.isFinite(number) && number > 0 && number <= MAX_DIMENSION ? round3(number) : null;
}

/** Quantité déduite des dimensions (m² : largeur × hauteur × nombre ; ml : longueur × nombre). */
export function computeCalcQuantity(fields: LineCalcFields): number | null {
  const width = positive(fields.calc_width);
  const count = positive(fields.calc_count ?? 1);
  if (fields.calc_mode === "area") {
    const height = positive(fields.calc_height);
    return width && height && count ? round3(width * height * count) : null;
  }
  if (fields.calc_mode === "linear") return width && count ? round3(width * count) : null;
  return null;
}

function decimal(value: number, digits: number) {
  const [int, dec] = value.toFixed(digits).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return dec ? `${grouped},${dec}` : grouped;
}

function short(value: number) {
  return decimal(value, Number.isInteger(value) ? 0 : Number.isInteger(value * 100) ? 2 : 3);
}

/** Ligne imprimée sous la description, par exemple « 2,50 m × 1,20 m × 3 = 9,000 m² ». */
export function describeLineCalc(fields: LineCalcFields & { quantity?: number }): string | null {
  const mode = fields.calc_mode;
  if (!mode || mode === "unit") return null;
  const quantity = computeCalcQuantity(fields) ?? (Number.isFinite(Number(fields.quantity)) ? Number(fields.quantity) : null);
  if (quantity === null) return null;
  const count = positive(fields.calc_count ?? 1) ?? 1;
  const times = count !== 1 ? ` × ${short(count)}` : "";
  if (mode === "area" && fields.calc_width && fields.calc_height) {
    return `${decimal(Number(fields.calc_width), 2)} m × ${decimal(Number(fields.calc_height), 2)} m${times} = ${decimal(quantity, 3)} m²`;
  }
  if (mode === "linear" && fields.calc_width) {
    return `${decimal(Number(fields.calc_width), 2)} m${times} = ${decimal(quantity, 3)} ml`;
  }
  if (mode === "weight") return `Poids : ${decimal(quantity, 3)} kg`;
  if (mode === "day") return `${short(quantity)} jour${quantity > 1 ? "s" : ""}`;
  return null;
}

export type NormalizedLineCalc =
  | { ok: true; fields: Required<LineCalcFields>; quantity: number | null; unitName: string | null }
  | { ok: false; error: string };

/**
 * Vérification serveur : mode connu, dimensions positives et quantité recalculée.
 * `quantity` est la quantité à enregistrer quand le mode en impose une (m², ml), sinon null.
 */
export function normalizeLineCalc(raw: Record<string, unknown>, lineNumber: number): NormalizedLineCalc {
  const empty = { calc_mode: null, calc_width: null, calc_height: null, calc_count: null };
  if (raw.calc_mode === undefined || raw.calc_mode === null || raw.calc_mode === "" || raw.calc_mode === "unit") {
    return { ok: true, fields: { ...empty, calc_mode: raw.calc_mode === "unit" ? "unit" : null }, quantity: null, unitName: null };
  }
  if (!isLineCalcMode(raw.calc_mode)) return { ok: false, error: `Le mode de calcul de la ligne ${lineNumber} est inconnu.` };
  const mode = raw.calc_mode;
  if (!usesDimensions(mode)) return { ok: true, fields: { ...empty, calc_mode: mode }, quantity: null, unitName: LINE_CALC_LABELS[mode].unit };
  const width = positive(raw.calc_width);
  const height = mode === "area" ? positive(raw.calc_height) : null;
  const count = positive(raw.calc_count ?? 1);
  if (!width || !count || (mode === "area" && !height)) {
    return { ok: false, error: mode === "area"
      ? `Ligne ${lineNumber} : indiquez une largeur, une hauteur et un nombre supérieurs à zéro.`
      : `Ligne ${lineNumber} : indiquez une longueur et un nombre supérieurs à zéro.` };
  }
  const fields = { calc_mode: mode, calc_width: width, calc_height: height, calc_count: count };
  return { ok: true, fields, quantity: computeCalcQuantity(fields), unitName: LINE_CALC_LABELS[mode].unit };
}
