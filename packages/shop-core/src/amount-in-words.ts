const FR_UNITS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const FR_TENS = ["", "dix", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

function frBelowHundred(value: number): string {
  if (value < 17) return FR_UNITS[value];
  if (value < 20) return `dix-${FR_UNITS[value - 10]}`;
  const ten = Math.floor(value / 10);
  const unit = value % 10;
  if (ten === 7 || ten === 9) {
    const base = ten === 7 ? "soixante" : "quatre-vingt";
    if (unit === 1 && ten === 7) return `${base} et onze`;
    return `${base}-${frBelowHundred(10 + unit)}`;
  }
  if (unit === 0) return ten === 8 ? "quatre-vingts" : FR_TENS[ten];
  if (unit === 1 && ten !== 8) return `${FR_TENS[ten]} et un`;
  return `${FR_TENS[ten]}-${FR_UNITS[unit]}`;
}

function frBelowThousand(value: number): string {
  if (value < 100) return frBelowHundred(value);
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  const prefix = hundreds === 1 ? "cent" : `${FR_UNITS[hundreds]} cent`;
  if (rest === 0) return hundreds > 1 ? `${prefix}s` : prefix;
  return `${prefix} ${frBelowHundred(rest)}`;
}

function frenchInteger(value: number): string {
  if (value === 0) return "zéro";
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1000);
  const rest = value % 1000;
  const parts: string[] = [];
  if (millions) parts.push(millions === 1 ? "un million" : `${frenchInteger(millions)} millions`);
  if (thousands) parts.push(thousands === 1 ? "mille" : `${frBelowThousand(thousands)} mille`);
  if (rest) parts.push(frBelowThousand(rest));
  return parts.join(" ");
}

const AR_UNITS = ["صفر", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
const AR_TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const AR_HUNDREDS = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];

function arabicBelowHundred(value: number): string {
  if (value < 20) return AR_UNITS[value];
  const ten = Math.floor(value / 10);
  const unit = value % 10;
  if (unit === 0) return AR_TENS[ten];
  return `${AR_UNITS[unit]} و${AR_TENS[ten]}`;
}

function arabicBelowThousand(value: number): string {
  if (value < 100) return arabicBelowHundred(value);
  const hundreds = Math.floor(value / 100);
  const rest = value % 100;
  if (rest === 0) return AR_HUNDREDS[hundreds];
  return `${AR_HUNDREDS[hundreds]} و${arabicBelowHundred(rest)}`;
}

function arabicInteger(value: number): string {
  if (value === 0) return "صفر";
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1000);
  const rest = value % 1000;
  const parts: string[] = [];
  if (millions === 1) parts.push("مليون");
  else if (millions === 2) parts.push("مليونان");
  else if (millions) parts.push(`${arabicBelowThousand(millions)} ملايين`);
  if (thousands === 1) parts.push("ألف");
  else if (thousands === 2) parts.push("ألفان");
  else if (thousands) parts.push(`${arabicBelowThousand(thousands)} آلاف`);
  if (rest) parts.push(arabicBelowThousand(rest));
  return parts.join(" و");
}

function currencyWords(value: number, locale: "fr" | "ar", kind: "main" | "sub"): string {
  if (locale === "fr") {
    if (kind === "main") return value > 1 ? "dirhams" : "dirham";
    return value > 1 ? "centimes" : "centime";
  }
  if (kind === "main") {
    if (value === 1) return "درهم";
    if (value === 2) return "درهمان";
    if (value >= 3 && value <= 10) return "دراهم";
    return "درهمًا";
  }
  if (value === 1) return "سنتيم";
  if (value === 2) return "سنتيمان";
  if (value >= 3 && value <= 10) return "سنتيمات";
  return "سنتيمًا";
}

export function amountInWords(centimes: number, locale: "fr" | "ar"): string {
  const absolute = Math.abs(Math.round(centimes));
  const dirhams = Math.floor(absolute / 100);
  const cents = absolute % 100;
  const words = locale === "fr" ? frenchInteger : arabicInteger;
  const main = `${words(dirhams)} ${currencyWords(dirhams, locale, "main")}`;
  const body = cents === 0 ? main : `${main} ${locale === "fr" ? "et" : "و"} ${words(cents)} ${currencyWords(cents, locale, "sub")}`;
  return centimes < 0 ? (locale === "fr" ? `moins ${body}` : `ناقص ${body}`) : body;
}
