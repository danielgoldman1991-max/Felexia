export const PRO_QUOTE_TEAM_SIZES = ["1 à 3", "4 à 10", "11 à 25", "Plus de 25"] as const;

export type ProQuoteLead = {
  fullName: string;
  company: string;
  phone: string;
  email: string | null;
  teamSize: string | null;
  needs: string | null;
};

export type ProQuoteParse =
  | { ok: true; honeypot: true }
  | { ok: true; honeypot: false; lead: ProQuoteLead }
  | { ok: false; error: string };

const EMAIL = /^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

function clean(value: unknown, max: number, multiline = false): string | null | false {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return false;
  const text = multiline
    ? value.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim()
    : value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > max ? false : text;
}

export function parseProQuoteBody(body: unknown): ProQuoteParse {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Le formulaire est incomplet." };
  const fields = body as Record<string, unknown>;
  if (typeof fields.fax_number === "string" && fields.fax_number.trim()) return { ok: true, honeypot: true };
  const fullName = clean(fields.fullName, 120);
  const company = clean(fields.company, 160);
  const phone = clean(fields.phone, 30);
  const emailRaw = clean(fields.email, 254);
  const teamSize = clean(fields.teamSize, 40);
  const needs = clean(fields.needs, 2000, true);
  if (fullName === false || company === false || phone === false || emailRaw === false || teamSize === false || needs === false) {
    return { ok: false, error: "Certains champs sont trop longs." };
  }
  if (!fullName || fullName.length < 2) return { ok: false, error: "Indiquez votre nom." };
  if (!company || company.length < 2) return { ok: false, error: "Indiquez le nom de votre entreprise." };
  if (!phone || !/^\+?[0-9][0-9 .()-]{7,28}$/.test(phone)) return { ok: false, error: "Indiquez un numéro de téléphone ou WhatsApp valide." };
  let email: string | null = null;
  if (emailRaw) {
    const lower = emailRaw.toLowerCase();
    if (lower.length < 6 || lower.includes("..") || !EMAIL.test(lower)) return { ok: false, error: "Indiquez une adresse e-mail valide, ou laissez le champ vide." };
    email = lower;
  }
  if (teamSize && !PRO_QUOTE_TEAM_SIZES.includes(teamSize as (typeof PRO_QUOTE_TEAM_SIZES)[number])) return { ok: false, error: "Le formulaire est incomplet." };
  return { ok: true, honeypot: false, lead: { fullName, company, phone, email, teamSize, needs } };
}
