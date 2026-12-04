// Editable customer invoice number: pure rules, wiring and the additive migration.
// npx tsx scripts/verify-invoice-numbering.ts
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  analyzeInvoiceNumber,
  hasFixedYear,
  invoiceNumberingErrorMessage,
  isInvoiceNumberingMigrationMissing,
  numberingWarnings,
  proposedNumberForDate,
  renderInvoiceNumber,
  resetPeriodForTemplate,
  settingsGapWarning,
  splitInvoiceNumber,
  toInvoiceNumberingContext,
  validateTemplate,
} from "../src/lib/invoice-numbering-model";
import { numberingErrorMessage } from "../src/lib/numbering-model";

const read = (path: string) => readFileSync(path, "utf8");
let checks = 0;
const ok = (value: unknown, message: string) => { assert.ok(value, message); checks++; };
const eq = (actual: unknown, expected: unknown, message: string) => { assert.deepEqual(actual, expected, message); checks++; };

// 1. Reading a typed number.
const resume = analyzeInvoiceNumber("F-2025-12-0148", "2025-12-15");
eq(resume.ok && resume.format, { template: "F-{AAAA}-{MM}-{N}", padding: 4, resetPeriod: "monthly" }, "F-2025-12-0148 resumes a monthly series");
eq(resume.ok && resume.next, "F-2025-12-0149", "the next number follows 0148");
const standard = analyzeInvoiceNumber("FAC-2612-00001", "2026-12-04");
eq(standard.ok && standard.format, { template: "FAC-{AA}{MM}-{N}", padding: 5, resetPeriod: "monthly" }, "the standard number keeps the standard format");
eq(analyzeInvoiceNumber("FAC-2612-00042", "2026-12-04").ok && (analyzeInvoiceNumber("FAC-2612-00042", "2026-12-04") as { next: string }).next, "FAC-2612-00043", "only the counter can be changed");
const yearly = analyzeInvoiceNumber("FACT2025-0042", "2025-06-10");
eq(yearly.ok && yearly.format, { template: "FACT{AAAA}-{N}", padding: 4, resetPeriod: "yearly" }, "year only gives a yearly series");
const continuous = analyzeInvoiceNumber("F000148", "2025-06-10");
eq(continuous.ok && continuous.format, { template: "F{N}", padding: 6, resetPeriod: "never" }, "no date gives a continuous series");
const compact = analyzeInvoiceNumber("FA261200007", "2026-12-04");
eq(compact.ok && compact.format, { template: "FA{AA}{MM}{N}", padding: 5, resetPeriod: "monthly" }, "compact number without separator is split");
const slash = analyzeInvoiceNumber("2025/12/148", "2025-12-01");
eq(slash.ok && slash.format, { template: "{AAAA}/{MM}/{N}", padding: 3, resetPeriod: "monthly" }, "year/month with slashes");
const otherYear = analyzeInvoiceNumber("F-2025-12-0148", "2026-12-04");
eq(otherYear.ok && otherYear.format, { template: "F-2025-12-{N}", padding: 4, resetPeriod: "never" }, "a date that does not match the invoice stays literal");
ok(otherYear.ok && hasFixedYear(otherYear.format), "a literal year is flagged in the form");
ok(resume.ok && !hasFixedYear(resume.format), "a year that follows the dates is not flagged");
for (const [value, pattern] of [
  ["", /Indiquez le numéro/],
  ["F 2025 0148", /sans espace/],
  ["F-2025-12-", /compteur/],
  ["F-2025-12-0000", /supérieur ou égal à 1/],
  ["-F-0001", /commencer/],
  ["F#0001", /séparateurs/],
  ["F".repeat(41) + "1", /40 caractères/],
] as const) {
  const result = analyzeInvoiceNumber(value, "2025-12-15");
  ok(!result.ok && pattern.test(result.error), `refused: ${JSON.stringify(value)}`);
}
ok(!analyzeInvoiceNumber("F-1", "2025-13-01").ok, "invalid invoice date refused");

// 2. Templates (same rules as app_private.customer_invoice_numbering_valid).
eq(validateTemplate("FAC-{AA}{MM}-{N}", 5), null, "standard template valid");
ok(validateTemplate("FAC-{N}-{MM}", 5), "{N} must end the template");
ok(validateTemplate("F {N}", 5), "spaces refused");
ok(validateTemplate("F-{AAAA}-{MM}-{N}", 0), "padding 0 refused");
ok(validateTemplate("F-{AAAA}-{MM}-{N}", 4, "yearly"), "yearly with month refused");
ok(validateTemplate("F{N}", 4, "monthly"), "monthly without month refused");
eq(resetPeriodForTemplate("F-{AAAA}-{N}"), "yearly", "year only → yearly");
eq(renderInvoiceNumber({ template: "F-{AAAA}-{MM}-{N}", padding: 4, resetPeriod: "monthly" }, "2026-01-05", 1), "F-2026-01-0001", "rendering restarts with the month");
eq(renderInvoiceNumber({ template: "F{N}", padding: 3, resetPeriod: "never" }, "2026-01-05", 12345), "F12345", "a longer counter is never cut");

// 3. Proposed number in the form.
const context = toInvoiceNumberingContext({ configured: false, template: "FAC-{AA}{MM}-{N}", padding: 5, reset_period: "monthly", has_invoices: false, is_admin: true, snapshot: { next_number: 1, next_document_number: "FAC-2612-00001" } }, "2026-12-04");
eq([context.ready, context.firstInvoice, context.isAdmin, context.proposedNumber], [true, true, true, "FAC-2612-00001"], "context of a new organization");
eq(proposedNumberForDate(context, "2026-11-30"), "FAC-2611-00001", "the proposal follows the invoice date");
eq(toInvoiceNumberingContext(null, "2026-12-04").ready, false, "no RPC answer: the field stays hidden");
ok(isInvoiceNumberingMigrationMissing({ code: "PGRST202", message: "Could not find the function public.get_customer_invoice_numbering" }), "missing migration detected");
ok(!isInvoiceNumberingMigrationMissing({ code: "42501", message: "NUMBERING_ADMIN_REQUIRED" }), "permission error is not a missing migration");

// 4. Non-blocking warnings (art. 145 du CGI).
const series = [
  { invoice_number: "F-2025-12-0148", invoice_date: "2025-12-15", status: "validated" },
  { invoice_number: "F-2025-12-0149", invoice_date: "2025-12-20", status: "paid" },
  { invoice_number: "EXP-0001", invoice_date: "2025-12-28", status: "validated" },
];
eq(numberingWarnings({ invoice_number: "F-2025-12-0150", invoice_date: "2025-12-21" }, series), [], "continuous and chronological: no warning");
const gap = numberingWarnings({ invoice_number: "F-2025-12-0152", invoice_date: "2025-12-21" }, series);
ok(gap.length === 1 && gap[0].kind === "gap" && /2 numéros manquent entre F-2025-12-0149 et F-2025-12-0152/.test(gap[0].message), "gap of two numbers");
const draftGap = numberingWarnings({ invoice_number: "F-2025-12-0151", invoice_date: "2025-12-21" }, [...series, { invoice_number: "F-2025-12-0150", invoice_date: "2025-12-21", status: "draft" }]);
ok(draftGap.length === 1 && /F-2025-12-0150 est encore en brouillon/.test(draftGap[0].message), "a smaller draft is named instead of a gap");
const late = numberingWarnings({ invoice_number: "F-2025-12-0150", invoice_date: "2025-12-18" }, series);
ok(late.length === 1 && late[0].kind === "date" && /18\/12\/2025.*F-2025-12-0149.*20\/12\/2025/.test(late[0].message) && /art\. 145 du CGI/.test(late[0].message), "date earlier than the previous validated invoice");
eq(numberingWarnings({ invoice_number: "EXP-0002", invoice_date: "2025-12-01" }, series).length, 1, "another series is compared only with itself");
eq(numberingWarnings({ invoice_number: "FA26120003", invoice_date: "2026-12-05" }, [{ invoice_number: "FA26120001", invoice_date: "2026-12-01", status: "validated" }, { invoice_number: "FA26110009", invoice_date: "2026-11-30", status: "validated" }], "FA2612").map((w) => w.kind), ["gap"], "compact series compared within its rendered prefix");
eq(splitInvoiceNumber("FA26120003", "FA2612"), { prefix: "FA2612", counter: 3 }, "split with the rendered prefix");
eq(splitInvoiceNumber("FAC-2612-00012"), { prefix: "FAC-2612-", counter: 12 }, "split before the final digits");
ok(/2 numéros seront sautés/.test(settingsGapWarning(12, 10) ?? ""), "settings gap warning");
eq(settingsGapWarning(10, 10), null, "no settings warning without a gap");

// 5. Error messages: clear French, no forbidden wording.
const codes = ["NUMBERING_DUPLICATE_INVOICE_NUMBER", "NUMBERING_BELOW_VALIDATED_NUMBER", "NUMBERING_FIRST_INVOICE_ONLY", "NUMBERING_TEMPLATE_MISMATCH", "NUMBERING_INVALID_FORMAT", "NUMBERING_FORWARD_ONLY", "NUMBERING_BELOW_USED_NUMBER", "NUMBERING_CONFLICT", "NUMBERING_REASON_REQUIRED", "FINANCE_DOCUMENT_NUMBER_READ_ONLY", "NUMBERING_ADMIN_REQUIRED"];
const messages = codes.map((code) => invoiceNumberingErrorMessage({ message: code }));
eq(new Set(messages).size, codes.length, "each refusal has its own message");
ok(/déjà utilisé/.test(messages[0]) && /inférieur au dernier numéro validé/.test(messages[1]) && /figé/.test(messages[9]), "duplicate, below-validated and frozen messages");
ok(/déjà utilisé/.test(invoiceNumberingErrorMessage({ code: "23505", message: "duplicate key value violates unique constraint \"customer_invoices_org_number_normalized_uidx\"" })), "unique index violation explained");

// 6. Wiring and wording.
const files = {
  model: read("src/lib/invoice-numbering-model.ts"),
  server: read("src/lib/invoice-numbering.ts"),
  field: read("src/components/invoices/invoice-number-field.tsx"),
  form: read("src/components/invoices/customer-invoice-form.tsx"),
  actions: read("src/lib/invoice-actions.ts"),
  settings: read("src/components/settings/invoice-numbering-format.tsx"),
  settingsAction: read("src/lib/actions/invoice-numbering.ts"),
  page: read("src/app/parametres/numerotation/page.tsx"),
  newPage: read("src/app/facturation/factures/new/page.tsx"),
  detail: read("src/components/invoices/customer-invoice-detail.tsx"),
  detailPage: read("src/app/facturation/factures/[id]/page.tsx"),
};
ok(files.form.includes("numbering?.ready && numbering.firstInvoice && numbering.isAdmin") && files.form.includes("!invoiceId"), "field only for the first invoice of an administrator, never on edit");
ok(files.form.includes('name="invoice_number_choice"') && files.form.includes("numberChanged ?"), "a chosen number is sent only when it differs from the proposal");
ok(files.actions.includes('rpc("create_first_customer_invoice"') && files.actions.includes('rpc("save_customer_invoice_atomic"'), "chosen number uses the dedicated RPC, otherwise the usual save");
ok(files.actions.includes("analyzeInvoiceNumber(chosenNumber"), "server re-reads the number; the client format is not trusted");
ok(files.newPage.includes("getInvoiceNumberingContext") && files.newPage.includes("isAdminRole(workspace.role)"), "new invoice page reads the context for administrators");
ok(files.server.includes("isInvoiceNumberingMigrationMissing(error)"), "without the migration the form keeps its current behaviour");
ok(files.page.includes("InvoiceNumberingFormat") && files.settingsAction.includes('rpc("set_customer_invoice_numbering"'), "settings card and action");
ok(files.settings.includes("!data.ready) return null"), "settings card hidden until the migration is installed");
ok(files.detailPage.includes("getInvoiceNumberingWarnings") && files.detail.includes('data-testid="numbering-warnings"') && files.detail.includes("la validation reste possible"), "warnings shown before « Valider », non-blocking");
const banned = /automatique|automatiquement|conforme DGI|\bOCR\b/i;
for (const [name, content] of Object.entries(files)) ok(!banned.test(content), `${name}: no forbidden wording`);

// 7. Migration: additive, guarded, rollback ready.
const migration = read("supabase/migrations/20261204090000_customer_invoice_numbering.sql");
const rollback = read("supabase/rollbacks/20261204090000_customer_invoice_numbering_rollback.sql");
ok(!/\bdrop\s+(table|column|schema)\b|\btruncate\b|alter\s+column[^;]*\btype\b|\bdelete\s+from\s+public\./i.test(migration), "migration is additive (no drop table/column, truncate, type change or business delete)");
ok(!/\bupdate\s+public\.customer_invoices\b/i.test(migration), "migration never rewrites an existing invoice number");
for (const fragment of [
  "create table if not exists public.customer_invoice_numbering",
  "create table if not exists app_private.customer_invoice_number_requests",
  "create trigger customer_invoices_number_guard",
  "NUMBERING_DUPLICATE_INVOICE_NUMBER",
  "NUMBERING_BELOW_VALIDATED_NUMBER",
  "FINANCE_DOCUMENT_NUMBER_READ_ONLY",
  "create unique index if not exists customer_invoices_org_number_normalized_uidx",
  "NUMBERING_FIRST_INVOICE_ONLY",
  "NUMBERING_FORWARD_ONLY",
  "'customize_invoice_number'",
  "'customize_invoice_numbering'",
  "'numbering_counter_corrected'",
  "app_private.numbering_lock(new.organization_id,'customer_invoice',pfx)",
  "return app_private.numbering_descriptor_standard(p_organization_id,p_counter_key,p_period)",
]) ok(migration.includes(fragment), `migration contains ${fragment}`);
ok(/if p_counter_key='customer_invoice' then/.test(migration), "only the customer invoice series gets the custom branch (credit notes and other series unchanged)");
ok(!/set_config\('felexia\./.test(migration), "the requested number cannot be forged through a session setting");
for (const fragment of ["drop trigger if exists customer_invoices_number_guard", "drop table if exists public.customer_invoice_numbering", "create or replace function app_private.numbering_descriptor(", "create or replace function public.generate_customer_invoice_number()"]) ok(rollback.includes(fragment), `rollback contains ${fragment}`);
ok(!/numbering_descriptor_standard\(p_organization_id/.test(rollback), "rollback restores the original descriptor body");
ok(read("package.json").includes("tsx scripts/verify-invoice-numbering.ts"), "this script runs in an npm test chain (test:light-launch, CI essential)");

// 9. Business conflicts answer HTTP 409 (PT409), never a serialization failure that PostgREST retries without end.
const conflictMigration = read("supabase/migrations/20261204103000_conflict_http_status.sql");
const conflictRollback = read("supabase/rollbacks/20261204103000_conflict_http_status_rollback.sql");
ok(!/\bdrop\s+(table|column|schema)\b|\btruncate\b|\bdelete\s+from\b|\bupdate\s+public\./i.test(conflictMigration), "conflict migration is additive (functions only, no data change)");
ok(conflictMigration.includes("errcode=''PT409''") && conflictMigration.includes("'{\"NUMBERING_CONFLICT\":1}'") && conflictMigration.includes("CONFLICT409_POSTCHECK_FAILED"), "conflict migration targets NUMBERING_CONFLICT and checks the result");
ok(!/raise exception[^;]*errcode\s*=\s*'40001'/i.test(read("supabase/migrations/20261204090000_customer_invoice_numbering.sql").replace(/raise exception 'NUMBERING_CONFLICT' using errcode='40001'/g, "")), "no other 40001 in the numbering migration");
ok((conflictRollback.match(/CREATE OR REPLACE FUNCTION/g) ?? []).length === 8 && /40001/.test(conflictRollback), "conflict rollback restores the 8 previous definitions");
const staleMessage = invoiceNumberingErrorMessage({ code: "PT409", message: "NUMBERING_CONFLICT" });
ok(/Actualisez puis réessayez/.test(staleMessage), "the interface shows « Actualisez puis réessayez » for a PT409 numbering conflict");
ok(/Actualisez la page puis réessayez/.test(numberingErrorMessage({ code: "PT409", message: "NUMBERING_CONFLICT" })), "the counters page keeps its refresh message for PT409");
ok(!banned.test(staleMessage), "conflict message: no forbidden wording");
ok(read("src/components/ui/card.tsx").includes('"data-testid"') && files.settings.includes('data-testid="invoice-numbering-format"'), "the settings card exposes its data-testid");

// 8. Database rules on disposable PostgreSQL (PGlite): the real migrations, then this one.
const pgliteVersion = "@electric-sql/pglite@0.5.14";
const hasPglite = (root: string) => existsSync(join(root, "node_modules/@electric-sql/pglite/package.json"));
const candidates = [process.env.FELEXIA_PGLITE_ROOT, process.env.RUNNER_TEMP ? join(process.env.RUNNER_TEMP, "felexia-qa") : undefined].filter((value): value is string => Boolean(value));
let pgliteRoot = candidates.find(hasPglite);
if (!pgliteRoot) {
  pgliteRoot = join(tmpdir(), "felexia-invoice-numbering-pglite");
  if (!hasPglite(pgliteRoot)) {
    mkdirSync(pgliteRoot, { recursive: true });
    const install = spawnSync("npm", ["install", "--prefix", pgliteRoot, "--no-save", "--ignore-scripts", pgliteVersion], { stdio: "inherit" });
    assert.equal(install.status, 0, "isolated PGlite runtime installed");
  }
}
const database = spawnSync(process.execPath, ["training/invoice-numbering/20261204/verify-database.mjs", `--pglite-root=${pgliteRoot}`], { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
process.stdout.write(database.stdout ?? "");
ok(database.status === 0 && /Invoice numbering database checks passed/.test(database.stdout ?? ""), "database checks pass (duplicates, below-validated, frozen number, audit, settings, other series, PT409 conflicts, rollbacks)");

console.log(`Invoice numbering checks passed (${checks}).`);
