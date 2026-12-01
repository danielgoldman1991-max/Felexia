/** Integer centimes: 10.10 + 10.20 stays 20.30. */

export function parseMad(input: string): number | null {
  const normalized = input.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, frac = ""] = normalized.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** Positive weight in thousandths of the unit. A leading zero or a trailing separator stays unset. */
export function weightMilliFromInput(raw: string): number | null {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 1000);
}

/** Above zero and at or below the product threshold. Zero stock is a rupture, not a low-stock warning. */
export function isLowShopStock(stockMilli: number, minStockMilli: number, trackStock: boolean): boolean {
  return trackStock && stockMilli > 0 && minStockMilli > 0 && stockMilli <= minStockMilli;
}

/** An empty tender field means the customer handed over the exact total. */
export function tenderOrTotal(amount: string, totalCentimes: number): number {
  if (amount.trim() === "") return Math.abs(Math.round(totalCentimes));
  return parseMad(amount) ?? 0;
}

export function madToCentimes(value: number | string | null | undefined): number {
  if (value == null || value === "") return 0;
  const text = typeof value === "number" ? value.toFixed(4) : String(value).trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(text)) return 0;
  const negative = text.startsWith("-");
  const [whole, frac = ""] = text.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0").slice(0, 2));
  const remainder = frac.length > 2 ? Number(frac[2]) : 0;
  return (negative ? -1 : 1) * (cents + (remainder >= 5 ? 1 : 0));
}

export function formatCentimes(centimes: number, locale: "fr" | "ar" = "fr"): string {
  const negative = centimes < 0;
  const abs = Math.abs(Math.round(centimes));
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  const frac = String(abs % 100).padStart(2, "0");
  const amount = `${negative ? "-" : ""}${whole},${frac}`;
  return locale === "ar" ? `${amount} د.م.` : `${amount} DH`;
}

export function roundDiv(numerator: number, denominator: number): number {
  if (denominator === 0) return 0;
  const negative = numerator < 0 !== denominator < 0;
  const rounded = Math.round(Math.abs(numerator) / Math.abs(denominator));
  return negative ? -rounded : rounded;
}
