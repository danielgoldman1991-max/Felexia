/**
 * Contrôle de format ICE, sans appel réseau.
 * Règle vérifiable uniquement : 15 positions (dépliant officiel ice.gov.ma, août 2015) réparties en
 * 9 (entreprise), 4 (établissement), 2 (contrôle). La formule des caractères de contrôle n'est pas publiée :
 * elle n'est jamais calculée ici, et un format correct ne prouve pas que le numéro existe.
 */
export type IceFormatResult =
  | { status: "empty" }
  | { status: "invalid"; digits: string; message: string }
  | { status: "demo"; digits: string; groups: IceGroups }
  | { status: "valid"; digits: string; groups: IceGroups };

export type IceGroups = { company: string; establishment: string; control: string };

export function checkIceFormat(input: string): IceFormatResult {
  const raw = input.trim();
  if (!raw) return { status: "empty" };
  if (/[^\d\s.\-]/.test(raw)) {
    return { status: "invalid", digits: raw.replace(/\D/g, ""), message: "L’ICE ne contient que des chiffres. Retirez les lettres et les autres signes." };
  }
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 15) {
    const gap = digits.length < 15 ? `il manque ${15 - digits.length} chiffre${15 - digits.length > 1 ? "s" : ""}` : `il y a ${digits.length - 15} chiffre${digits.length - 15 > 1 ? "s" : ""} en trop`;
    return { status: "invalid", digits, message: `Vous avez saisi ${digits.length} chiffre${digits.length > 1 ? "s" : ""} : ${gap}. Un ICE en compte exactement 15.` };
  }
  const groups = { company: digits.slice(0, 9), establishment: digits.slice(9, 13), control: digits.slice(13) };
  if (/^0{15}$/.test(digits)) return { status: "demo", digits, groups };
  return { status: "valid", digits, groups };
}
