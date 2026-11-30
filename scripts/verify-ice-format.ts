/** Outil public /verifier-ice : seule la règle publiée (15 chiffres, 9/4/2) est appliquée. */
import { checkIceFormat } from "../src/lib/ice/ice-format";

let failed = 0;
const check = (ok: boolean, label: string) => { console.log((ok ? "ok   " : "FAIL ") + label); if (!ok) failed++; };

check(checkIceFormat("").status === "empty", "Champ vide : aucun verdict");
const spaced = checkIceFormat(" 001 234 567 0000 12 ");
check(spaced.status === "valid" && spaced.groups.company === "001234567" && spaced.groups.establishment === "0000" && spaced.groups.control === "12", "15 chiffres avec espaces : format correct, découpage 9/4/2");
const short = checkIceFormat("12345678901234");
check(short.status === "invalid" && short.message.includes("il manque 1 chiffre"), "14 chiffres : il manque 1 chiffre");
const long = checkIceFormat("1234567890123456");
check(long.status === "invalid" && long.message.includes("1 chiffre en trop"), "16 chiffres : 1 en trop");
check(checkIceFormat("12345678901234A").status === "invalid", "Lettre : refusée");
check(checkIceFormat("000000000000000").status === "demo", "Identifiant de démonstration signalé");

if (failed) { console.error(failed + " échec(s)"); process.exit(1); }
console.log("Format ICE : tous les contrôles passent.");
