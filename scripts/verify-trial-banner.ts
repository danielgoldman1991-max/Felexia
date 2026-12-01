/** Bandeau d'essai dans l'application : visible seulement pendant un essai valide, urgent à 3 jours ou moins. */
import { readFileSync } from "node:fs";
import { getTrialBanner } from "../src/lib/subscriptions/trial-banner";

let failed = 0;
const check = (ok: boolean, label: string) => { console.log((ok ? "ok   " : "FAIL ") + label); if (!ok) failed++; };
const now = new Date("2026-12-01T10:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

check(getTrialBanner(null, now) === null, "pas d'abonnement : pas de bandeau");
check(getTrialBanner({ status: "active", trialEndsAt: inDays(5) }, now) === null, "abonnement actif : pas de bandeau");
check(getTrialBanner({ status: "trialing", trialEndsAt: inDays(-1) }, now) === null, "essai terminé : pas de bandeau (le bandeau consultation prend le relais)");
check(getTrialBanner({ status: "trialing", trialEndsAt: "pas une date" }, now) === null, "date invalide : pas de bandeau");
const ten = getTrialBanner({ status: "trialing", trialEndsAt: inDays(10) }, now);
check(ten?.daysLeft === 10 && ten.urgent === false && ten.label.includes("10 jours"), "10 jours : bandeau informatif");
const three = getTrialBanner({ status: "trial", trialEndsAt: inDays(2.5) }, now);
check(three?.daysLeft === 3 && three.urgent === true, "3 jours : bandeau urgent");
const last = getTrialBanner({ status: "trialing", trialEndsAt: inDays(0.2) }, now);
check(last?.daysLeft === 1 && last.label === "Dernier jour de votre essai gratuit.", "dernier jour");

const shell = readFileSync(new URL("../src/components/layout/app-shell-client.tsx", import.meta.url), "utf8");
check(shell.includes("getTrialBanner(workspace.subscription)") && shell.includes("!readOnly && !operator"), "bandeau branché, jamais pour un opérateur ou en lecture seule");
check(shell.includes("Activer mon abonnement") && shell.includes('href="/parametres/abonnement"'), "lecture seule : bouton d'activation vers l'abonnement");
check(shell.includes("GUARANTEE_SHORT"), "garantie rappelée près des boutons");
check(!/mailto:/i.test(shell), "aucun brouillon d'e-mail");

if (failed) { console.error(`${failed} contrôle(s) en échec`); process.exit(1); }
console.log("Bandeau d'essai : tous les contrôles passent.");
