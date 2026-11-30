/**
 * Offre annuelle ESSENTIEL « 2 mois offerts » : inactive par défaut, active seulement avec un Price Stripe configuré.
 * Chaque cas tourne dans un processus séparé, car les modules lisent l'environnement à l'import.
 */
import { execFileSync } from "node:child_process";

const probe = new URL("./annual-offer-probe.ts", import.meta.url).pathname;

function run(env: Record<string, string | undefined>) {
  const out = execFileSync("npx", ["tsx", probe], {
    env: { ...process.env, STRIPE_PRICE_ESSENTIEL_YEARLY: "price_standardYearly", NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER: "", ...env },
    encoding: "utf8",
  });
  return JSON.parse(out.trim().split("\n").pop() as string);
}

let failed = 0;
const check = (ok: boolean, label: string) => { console.log((ok ? "ok   " : "FAIL ") + label); if (!ok) failed++; };

const off = run({});
check(!off.active && off.yearly === 1188 && off.label === "sans remise", "Sans variable : 1 188 MAD HT/an, « sans remise » (comportement actuel)");
check(off.priceId === "price_standardYearly", "Sans variable : le Price annuel actuel reste utilisé");

const bad = run({ NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER: "990" });
check(!bad.active && bad.yearly === 1188, "Valeur qui n'est pas un Price Stripe : offre inactive");

const on = run({ NEXT_PUBLIC_STRIPE_PRICE_ESSENTIEL_ANNUAL_OFFER: "price_offer990" });
check(on.active && on.yearly === 990 && on.monthly === 99 && on.label === "2 mois offerts", "Avec Price : 990 MAD HT/an, « 2 mois offerts », mensuel inchangé");
check(on.priceId === "price_offer990", "Avec Price : le checkout annuel utilise le nouveau Price");
check(on.oldMaps === "essentiel" && on.all.includes("price_standardYearly"), "Avec Price : les abonnés annuels existants restent reconnus");

if (failed) { console.error(failed + " échec(s)"); process.exit(1); }
console.log("Offre annuelle : tous les contrôles passent.");
