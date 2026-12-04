// Modes de calcul des lignes (pièce, m², ml, kg, jour) : calculs, contrôle serveur, affichage PDF,
// migration additive et base jetable (PGlite). Données fictives uniquement, aucun réseau hors installation de PGlite.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CustomerInvoicePrintView } from "../src/components/invoices/customer-invoice-print-view";
import { computeCalcQuantity, describeLineCalc, LINE_CALC_LABELS, LINE_CALC_MODES, normalizeLineCalc } from "../src/lib/line-calculation";
import { prepareDraftLine } from "../src/components/invoices/invoice-lines-editor";
import { calculateInvoiceLine, createEmptyInvoiceLine } from "../src/lib/invoice-calculations";
import type { CustomerInvoiceLineRecord, CustomerInvoiceRecord } from "../src/lib/invoice-types";
import type { OrganizationIdentity } from "../src/lib/company-identity";

let checks = 0;
function ok(condition: unknown, message: string) {
  assert.ok(condition, `ÉCHEC : ${message}`);
  checks += 1;
  console.log(`ok   ${message}`);
}

// 1. Calculs
ok(LINE_CALC_MODES.join(",") === "unit,area,linear,weight,day", "5 modes : pièce, m², ml, kg, jour");
ok(computeCalcQuantity({ calc_mode: "area", calc_width: 2.5, calc_height: 1.2, calc_count: 3 }) === 9, "m² = largeur × hauteur × nombre");
ok(computeCalcQuantity({ calc_mode: "area", calc_width: 0.333, calc_height: 0.333, calc_count: 1 }) === 0.111, "m² arrondi au millième");
ok(computeCalcQuantity({ calc_mode: "linear", calc_width: 12.4, calc_count: 2 }) === 24.8, "ml = longueur × nombre");
ok(computeCalcQuantity({ calc_mode: "linear", calc_width: 3 }) === 3, "nombre absent = 1");
ok(computeCalcQuantity({ calc_mode: "area", calc_width: 2, calc_height: null, calc_count: 1 }) === null, "m² sans hauteur : pas de quantité");
ok(computeCalcQuantity({ calc_mode: "weight", calc_width: 2 }) === null && computeCalcQuantity({ calc_mode: "day" }) === null, "kg et jour : la quantité est saisie directement");
ok(describeLineCalc({ calc_mode: "area", calc_width: 2.5, calc_height: 1.2, calc_count: 3 }) === "2,50 m × 1,20 m × 3 = 9,000 m²", "PDF : « 2,50 m × 1,20 m × 3 = 9,000 m² »");
ok(describeLineCalc({ calc_mode: "area", calc_width: 2, calc_height: 1.5, calc_count: 1 }) === "2,00 m × 1,50 m = 3,000 m²", "PDF : nombre 1 non répété");
ok(describeLineCalc({ calc_mode: "linear", calc_width: 1250.5, calc_count: 2 }) === "1 250,50 m × 2 = 2 501,000 ml", "PDF : mètre linéaire avec séparateur de milliers");
ok(describeLineCalc({ calc_mode: "weight", quantity: 12.5 }) === "Poids : 12,500 kg", "PDF : poids en kg");
ok(describeLineCalc({ calc_mode: "day", quantity: 3 }) === "3 jours" && describeLineCalc({ calc_mode: "day", quantity: 1 }) === "1 jour", "PDF : jours");
ok(describeLineCalc({ calc_mode: "unit", quantity: 4 }) === null && describeLineCalc({ quantity: 4 }) === null, "ligne classique : rien de plus sur le PDF");
ok(LINE_CALC_LABELS.area.unit === "m²" && LINE_CALC_LABELS.linear.unit === "ml" && LINE_CALC_LABELS.day.unit === "jour", "unités imprimées");

// 2. Contrôle serveur
const area = normalizeLineCalc({ calc_mode: "area", calc_width: "2,5", calc_height: 1.2, calc_count: 3, quantity: 999 }, 2);
ok(area.ok && area.quantity === 9 && area.unitName === "m²", "serveur : la quantité m² est recalculée (la valeur envoyée est ignorée)");
const missing = normalizeLineCalc({ calc_mode: "area", calc_width: 2, calc_count: 1 }, 2);
ok(!missing.ok && /Ligne 2 : indiquez une largeur, une hauteur/.test(missing.error), "serveur : m² sans hauteur refusé avec un message clair");
ok(!normalizeLineCalc({ calc_mode: "volume" }, 1).ok, "serveur : mode inconnu refusé");
ok(!normalizeLineCalc({ calc_mode: "linear", calc_width: -2 }, 1).ok, "serveur : longueur négative refusée");
const legacy = normalizeLineCalc({ quantity: 2 }, 1);
ok(legacy.ok && legacy.quantity === null && legacy.fields.calc_mode === null, "serveur : ligne sans mode inchangée");
const kg = normalizeLineCalc({ calc_mode: "weight", calc_width: 5 }, 1);
ok(kg.ok && kg.quantity === null && kg.fields.calc_width === null && kg.unitName === "kg", "serveur : kg garde la quantité saisie et ignore les dimensions");

// 3. Ligne en cours de saisie (même contrôle que « Ajouter la ligne »)
const draft = calculateInvoiceLine({ ...createEmptyInvoiceLine(), mode: "free", description: "Vitrage fictif", unit_price_ht: 150, tax_rate: 20, calc_mode: "area", calc_width: 2.5, calc_height: 1.2, calc_count: 3, quantity: 9 });
const prepared = prepareDraftLine(draft, "9", [], []);
ok(prepared.line?.quantity === 9 && prepared.line.subtotal_ht === 1350 && prepared.line.calc_mode === "area", "ligne m² : 9 m² × 150 = 1 350,00 HT");
const incomplete = prepareDraftLine({ ...draft, calc_height: null }, "", [], []);
ok(incomplete.error === "Indiquez une largeur, une hauteur et un nombre supérieurs à zéro.", "ligne m² incomplète : message clair");

// 4. PDF (données fictives)
const identity = { name: "Atelier Fictif", logoUrl: null, ice: "000000000000000", rc: "12345", ifNumber: "1234567", patente: null, cnss: null, address: "10, rue Exemple", city: "Casablanca", country: "Maroc", phone: "0600000000", email: "contact@exemple.ma", website: null, footerText: null, currency: "MAD" } as unknown as OrganizationIdentity;
const invoice = { id: "inv-1", invoice_number: "F-2026-12-0001", invoice_date: "2026-12-04", due_date: null, status: "validated", payment_status: "unpaid", currency: "MAD", customer_name: "Client Fictif SARL", subtotal_ht: 1450, discount_total: 0, tax_total: 290, total_ttc: 1740, paid_amount: 0, credit_amount: 0, remaining_amount: 1740, notes: null } as unknown as CustomerInvoiceRecord;
const lines = [
  { id: "l1", description: "Vitrage fictif", product_name: null, quantity: 9, unit_name: "m²", unit_price_ht: 150, discount_rate: 0, tax_rate: 20, subtotal_ht: 1350, total_ttc: 1620, calc_mode: "area", calc_width: 2.5, calc_height: 1.2, calc_count: 3 },
  { id: "l2", description: "Pose fictive", product_name: null, quantity: 1, unit_name: "u", unit_price_ht: 100, discount_rate: 0, tax_rate: 20, subtotal_ht: 100, total_ttc: 120 },
] as unknown as CustomerInvoiceLineRecord[];
const html = renderToStaticMarkup(createElement(CustomerInvoicePrintView, { invoice, lines, identity }));
ok(html.includes("2,50 m × 1,20 m × 3 = 9,000 m²"), "PDF : dimensions et quantité calculée imprimées sous la description");
ok((html.match(/print-line-calc/g) ?? []).length === 1, "PDF : ligne classique sans détail de calcul");
ok(html.includes("m²"), "PDF : unité m² dans la colonne unité");

// 5. Code et migration
const actions = readFileSync("src/lib/invoice-actions.ts", "utf8");
ok(/normalizeLineCalc\(raw, index \+ 1\)/.test(actions) && /calc\.quantity \?\? numberValue\(raw\.quantity\)/.test(actions), "enregistrement : contrôle et recalcul serveur avant la base");
const migration = readFileSync("supabase/migrations/20261204140000_invoice_line_calculation.sql", "utf8");
ok(!/\b(drop|truncate|delete\s+from|update\s+public)\b/i.test(migration.replace(/--.*$/gm, "")), "migration additive (aucune suppression ni mise à jour de données)");
ok(/add column if not exists calc_mode text/.test(migration) && !/not null/i.test(migration.replace(/--.*$/gm, "").split("do $migration$")[0]), "colonnes facultatives : les lignes existantes ne changent pas");
ok(existsSync("supabase/rollbacks/20261204140000_invoice_line_calculation_rollback.sql"), "script de rollback présent");
const editor = readFileSync("src/components/invoices/invoice-lines-editor.tsx", "utf8");
ok(!/automatique|conforme DGI|OCR/i.test(editor + readFileSync("src/lib/line-calculation.ts", "utf8")), "aucun mot interdit dans l’interface");

// 6. Base jetable (PGlite) : avant migration, migration, rejouée, rollback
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
const database = spawnSync(process.execPath, ["training/facturago/20261204/verify-line-calc-database.mjs", `--pglite-root=${pgliteRoot}`], { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
process.stdout.write(database.stdout ?? "");
ok(database.status === 0 && /Line calculation database checks passed/.test(database.stdout ?? ""), "base : clés ignorées avant migration, dimensions stockées après, montants inchangés, rollback à l’identique");

console.log(`\n${checks} contrôles PR C réussis.`);
