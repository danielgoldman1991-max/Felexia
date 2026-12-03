import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { calculateInvoiceTotals, createEmptyInvoiceLine } from "../src/lib/invoice-calculations.ts";
import {
  EXAMPLE_INVOICE_LINE_DESCRIPTION,
  createExampleInvoiceLine,
  isDraftLineStarted,
  isPristineExampleLine,
} from "../src/lib/invoice-example-line.ts";
import { prepareDraftLine } from "../src/components/invoices/invoice-lines-editor.tsx";
import type { TaxRateForSalesSelect } from "../src/lib/sales-types.ts";

const root = resolve(process.cwd());
function read(rel: string) {
  return readFileSync(resolve(root, rel), "utf8");
}

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
  console.log("ok  ", message);
}

const taxRates: TaxRateForSalesSelect[] = [
  { id: "tax-20", name: "TVA 20 %", rate: 20, is_default: true, status: "active" },
  { id: "tax-0", name: "Exonéré", rate: 0, is_default: false, status: "active" },
];

const example = createExampleInvoiceLine(taxRates, "free");
assert(example.description === EXAMPLE_INVOICE_LINE_DESCRIPTION, "the example line uses an editable description");
assert(example.description === "Prestation de conseil", "the example description is a real wording, not just the placeholder prefix");
assert(example.quantity === 1, "the example quantity is 1");
assert(example.unit_price_ht === 0, "the example price is empty (0 until the user types)");
assert(example.tax_rate === 20 && example.tax_rate_id === "tax-20", "the example TVA is 20 %");
assert(isPristineExampleLine(example, "1"), "the untouched example is recognized as pristine");
assert(!isDraftLineStarted(example, "1"), "the untouched example is not a started draft");
assert(!isDraftLineStarted(example), "the untouched example is not started with the default quantity");

const cleared = { ...example, description: "" };
assert(!isPristineExampleLine(cleared, "1"), "clearing the description leaves the example");
assert(!isDraftLineStarted(cleared, "1"), "a cleared example is not saved as a stray line");

const priced = { ...example, unit_price_ht: 150 };
assert(!isPristineExampleLine(priced, "1"), "entering a price leaves the pristine example");
assert(isDraftLineStarted(priced, "1"), "entering a price starts the draft line");

const renamed = { ...example, description: "Audit comptable" };
assert(isDraftLineStarted(renamed, "1"), "editing the description starts the draft line");

const empty = createEmptyInvoiceLine();
assert(!isDraftLineStarted(empty, "1"), "an empty draft is still not started");

const preparedPriced = prepareDraftLine(priced, "1", [], taxRates);
assert(preparedPriced.error === null && preparedPriced.line, "a priced example can be prepared");
assert(preparedPriced.line && preparedPriced.line.unit_price_ht === 150 && preparedPriced.line.tax_rate === 20, "prepared line keeps price and 20 % TVA");

const preparedPristine = prepareDraftLine(example, "1", [], taxRates);
assert(preparedPristine.error === null, "prepareDraftLine still accepts a zero price when a description is set");
assert(!isDraftLineStarted(example, "1"), "but the form will not treat the pristine example as pending, so it is not saved");

function effectiveLines(lines: typeof example[], pending: typeof example | null) {
  return pending ? [...lines, pending] : lines;
}
const pending = isDraftLineStarted(example, "1") ? example : null;
const totalsEmpty = calculateInvoiceTotals(effectiveLines([], pending));
const totalsPlain = calculateInvoiceTotals([]);
assert(totalsEmpty.subtotal_ht === 0 && totalsEmpty.tax_total === 0 && totalsEmpty.total_ttc === 0, "the pristine example does not change totals");
assert(
  totalsEmpty.subtotal_ht === totalsPlain.subtotal_ht && totalsEmpty.tax_total === totalsPlain.tax_total && totalsEmpty.total_ttc === totalsPlain.total_ttc,
  "totals stay identical to an empty invoice",
);

const pricedLine = prepareDraftLine(priced, "1", [], taxRates).line;
assert(pricedLine, "priced line exists");
const totalsPriced = calculateInvoiceTotals([pricedLine!]);
assert(totalsPriced.subtotal_ht === 150 && totalsPriced.tax_total === 30 && totalsPriced.total_ttc === 180, "once a price is entered, existing totals logic applies (150 HT, TVA 20 %)");

const newPage = read("src/app/facturation/factures/new/page.tsx");
const form = read("src/components/invoices/customer-invoice-form.tsx");
const editor = read("src/components/invoices/invoice-lines-editor.tsx");
const invoices = read("src/lib/invoices.ts");
const editPage = read("src/app/facturation/factures/[id]/edit/page.tsx");

assert(invoices.includes("export async function organizationHasNoCustomerInvoices"), "the org invoice count lives with the other invoice queries");
assert(newPage.includes("organizationHasNoCustomerInvoices()"), "the new-invoice page asks whether the org already has invoices");
assert(newPage.includes("prefillExampleLine={hasNoInvoices && initialLines.length === 0}"), "the example is only offered on a first, empty invoice");
assert(!editPage.includes("prefillExampleLine"), "editing an existing invoice does not prefill an example line");
assert(form.includes("prefillExampleLine={prefillExampleLine}"), "the form forwards the first-invoice flag to the editor");
assert(editor.includes("createExampleInvoiceLine(taxRates"), "the editor can start on the example draft");
assert(editor.includes('value={draft.unit_price_ht === 0 ? "" : draft.unit_price_ht}'), "the price field is shown empty until the user types");
assert(editor.includes("isPristineExampleLine(draft, quantityText)"), "the editor recognizes the untouched example");
assert(editor.includes("Indiquez un prix pour ajouter la ligne"), "Ajouter la ligne will not commit the untouched example");
assert(!newPage.includes("supabase/migrations") && !form.includes("alter table") && !editor.includes("alter table"), "no migration is introduced in the form files");

for (const word of ["automatique", "automatiquement", "conforme DGI"]) {
  assert(![newPage, form, editor].join("\n").includes(word), `no banned wording « ${word} »`);
}
assert(!/\bOCR\b/.test([newPage, form, editor].join("\n")), "no banned wording OCR");

console.log("Example invoice line: first invoice only, not saved if left untouched, totals unchanged.");
