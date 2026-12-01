export const SHOP_TIME_ZONE = "Africa/Casablanca";

/** Morocco has stayed on UTC+1 since 2018. A fixed offset keeps server and browser text identical. */
const CASABLANCA_OFFSET_MS = 60 * 60 * 1000;
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function formatShopDateTime(iso: string, locale: "fr" | "ar" = "fr"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const shifted = new Date(date.getTime() + CASABLANCA_OFFSET_MS);
  const pad = (value: number) => String(value).padStart(2, "0");
  const text = `${pad(shifted.getUTCDate())}/${pad(shifted.getUTCMonth() + 1)}/${shifted.getUTCFullYear()} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
  if (locale !== "ar") return text;
  return text.replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)] ?? digit);
}
