// Numérotation par type de document : construction du format, aperçu, messages, écran et base jetable (PGlite).
// Données fictives uniquement ; aucun réseau hors installation isolée de PGlite.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildTemplate, checkNumberingDraft, documentNumberingErrorMessage, documentNumberingTypes, parseTemplate, DOCUMENT_NUMBERING_TYPES } from "../src/lib/document-numbering-model";
import { DocumentNumberingFormats } from "../src/components/settings/document-numbering-formats";
import type { DocumentNumberingSettingsData } from "../src/lib/document-numbering";

let checks = 0;
function ok(condition: unknown, message: string) {
  assert.ok(condition, `ÉCHEC : ${message}`);
  checks += 1;
  console.log(`ok   ${message}`);
}

// 1. Format
ok(buildTemplate({ prefix: "DEV", separator: "-", year: "AAAA", month: false }) === "DEV-{AAAA}-{N}", "DEV + année → DEV-{AAAA}-{N}");
ok(buildTemplate({ prefix: "REG", separator: "-", year: "AA", month: true }) === "REG-{AA}{MM}-{N}", "format standard REG-{AA}{MM}-{N}");
ok(buildTemplate({ prefix: "BL", separator: "/", year: "AAAA", month: true }) === "BL/{AAAA}/{MM}/{N}", "année et mois séparés");
ok(buildTemplate({ prefix: "AV", separator: "", year: "none", month: false }) === "AV{N}", "sans année ni séparateur");
for (const template of ["DEV-{AAAA}-{N}", "REG-{AA}{MM}-{N}", "BL/{AAAA}/{MM}/{N}", "AV{N}", "CMD.{AA}.{N}"]) ok(buildTemplate(parseTemplate(template)!) === template, `relecture du format ${template}`);
ok(parseTemplate("F-{MM}{AAAA}-{N}") === null, "format avancé : non décomposé, l’écran l’indique");
ok(DOCUMENT_NUMBERING_TYPES.every((type) => buildTemplate(parseTemplate(`${type.standardPrefix}-{AA}{MM}-{N}`)!) === `${type.standardPrefix}-{AA}{MM}-{N}`), "chaque série standard se relit dans l’écran");

// 2. Aperçu et contrôles
const draft = checkNumberingDraft({ prefix: "DEV", separator: "-", year: "AAAA", month: false }, 4, 25, "2026-12-04");
ok(draft.preview === "DEV-2026-0025" && draft.resetPeriod === "yearly", "aperçu DEV-2026-0025, remise à 1 chaque année");
ok(checkNumberingDraft({ prefix: "REG", separator: "-", year: "AA", month: true }, 5, 1, "2026-12-04").preview === "REG-2612-00001", "aperçu de la série standard");
ok(checkNumberingDraft({ prefix: "AV", separator: "-", year: "none", month: false }, 3, 7, "2026-12-04").resetPeriod === "never", "sans année : numérotation continue");
ok(checkNumberingDraft({ prefix: "", separator: "-", year: "AAAA", month: false }, 4, 1, "2026-12-04").error !== null, "préfixe obligatoire");
ok(checkNumberingDraft({ prefix: "DEV", separator: "-", year: "none", month: true }, 4, 1, "2026-12-04").error === "Le mois s’affiche avec l’année.", "mois sans année refusé");
ok(checkNumberingDraft({ prefix: "DEV", separator: "-", year: "AAAA", month: false }, 4, 0, "2026-12-04").error !== null, "numéro de départ ≥ 1");
ok(checkNumberingDraft({ prefix: "DEV", separator: "-", year: "AAAA", month: false }, 11, 1, "2026-12-04").error !== null, "au plus 10 chiffres");

// 3. Offres
ok(documentNumberingTypes(false).map((type) => type.key).join(",") === "customer_payment,customer_credit_note,supplier_invoice,supplier_credit_note,supplier_payment", "ESSENTIEL : règlements, avoirs et factures fournisseurs");
ok(documentNumberingTypes(true).length === 12 && documentNumberingTypes(true).some((type) => type.key === "sales_quote"), "PRO : devis, commandes, livraisons, retours, relances et achats en plus");

// 4. Messages
ok(/autre type de document/.test(documentNumberingErrorMessage({ message: "NUMBERING_PREFIX_IN_USE" })), "message : début de numéro déjà utilisé");
ok(/Actualisez/.test(documentNumberingErrorMessage({ code: "PT409", message: "NUMBERING_CONFLICT" })), "message : conflit PT409");
ok(/activation/.test(documentNumberingErrorMessage({ code: "PGRST202", message: "Could not find the function public.set_document_numbering" })), "message : migration non appliquée");
const numberingUi = readFileSync(new URL("../src/components/settings/document-numbering-formats.tsx", import.meta.url), "utf8");
ok(numberingUi.includes("toast.success(result.message)") && numberingUi.includes("await saveAction(previous, formData)"), "un toast confirme l’enregistrement de la numérotation dès le retour de l’action, avant le rechargement de la ligne");
ok(/administrateur/.test(documentNumberingErrorMessage({ code: "42501", message: "NUMBERING_ADMIN_REQUIRED" })), "message : administrateur requis");

// 5. Écran (données fictives)
const data: DocumentNumberingSettingsData = { ready: true, canEdit: true, today: "2026-12-04", items: [
  { key: "sales_quote", label: "Devis", configured: true, template: "DEV-{AAAA}-{N}", padding: 4, resetPeriod: "yearly", nextNumber: 25, minimumNextNumber: 25, nextDocumentNumber: "DEV-2026-0025", lastDocumentNumber: "DEV-2026-0024", revision: "a".repeat(32) },
  { key: "customer_payment", label: "Règlements clients", configured: false, template: "REG-{AA}{MM}-{N}", padding: 5, resetPeriod: "monthly", nextNumber: 3, minimumNextNumber: 3, nextDocumentNumber: "REG-2612-00003", lastDocumentNumber: null, revision: "b".repeat(32) },
] };
const noop = async () => ({ success: false, error: null });
const html = renderToStaticMarkup(createElement(DocumentNumberingFormats, { data, saveAction: noop, openKey: "sales_quote" }));
ok(html.includes("Numérotation par type de document") && html.includes("DEV-2026-0025") && html.includes("REG-2612-00003"), "écran : chaque type avec son prochain numéro");
ok(html.includes('data-testid="document-numbering-preview-sales_quote"') && html.includes("Préfixe") && html.includes("Numéro de départ") && html.includes("Nombre de chiffres"), "écran : préfixe, année, départ, zéros et aperçu");
ok(renderToStaticMarkup(createElement(DocumentNumberingFormats, { data: { ...data, ready: false }, saveAction: noop })) === "", "écran masqué tant que la migration n’est pas appliquée");
ok(renderToStaticMarkup(createElement(DocumentNumberingFormats, { data: { ...data, canEdit: false }, saveAction: noop })) === "", "écran réservé aux administrateurs");
const sources = ["src/components/settings/document-numbering-formats.tsx", "src/lib/document-numbering-model.ts", "src/lib/actions/document-numbering.ts"].map((file) => readFileSync(file, "utf8")).join("\n");
ok(!/automatique|conforme DGI|OCR/i.test(sources + html), "aucun mot interdit dans l’interface");
ok(readFileSync("src/app/parametres/numerotation/page.tsx", "utf8").includes("<DocumentNumberingFormats"), "carte ajoutée à Paramètres › Numérotation");

// 6. Migration et base jetable (PGlite)
const migration = readFileSync("supabase/migrations/20261204150000_document_numbering_formats.sql", "utf8").replace(/--.*$/gm, "");
ok(!/\b(drop\s+table|truncate|delete\s+from|update\s+public\.(?!document_numbering_formats))/i.test(migration), "migration additive (aucune suppression de données)");
ok(/errcode='PT409'/.test(migration) && !/errcode='40001'/.test(migration), "conflit en PT409, jamais 40001");
ok(existsSync("supabase/rollbacks/20261204150000_document_numbering_formats_rollback.sql"), "script de rollback présent");
const pgliteVersion = "@electric-sql/pglite@0.5.14";
const hasPglite = (root: string) => existsSync(join(root, "node_modules/@electric-sql/pglite/package.json"));
const candidates = [process.env.FELEXIA_PGLITE_ROOT, process.env.RUNNER_TEMP ? join(process.env.RUNNER_TEMP, "felexia-qa") : undefined, join(tmpdir(), "felexia-invoice-numbering-pglite")].filter((value): value is string => Boolean(value));
let pgliteRoot = candidates.find(hasPglite);
if (!pgliteRoot) {
  pgliteRoot = join(tmpdir(), "felexia-invoice-numbering-pglite");
  mkdirSync(pgliteRoot, { recursive: true });
  const install = spawnSync("npm", ["install", "--prefix", pgliteRoot, "--no-save", "--ignore-scripts", pgliteVersion], { stdio: "inherit" });
  assert.equal(install.status, 0, "isolated PGlite runtime installed");
}
const database = spawnSync(process.execPath, ["training/facturago/20261204/verify-document-numbering-database.mjs", `--pglite-root=${pgliteRoot}`], { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
process.stdout.write(database.stdout ?? "");
ok(database.status === 0 && /Document numbering database checks passed/.test(database.stdout ?? ""), "base : série standard inchangée, formats par type, avance seule, pas de doublon, PT409, droits, rollback à l’identique");

console.log(`\n${checks} contrôles PR D réussis.`);
