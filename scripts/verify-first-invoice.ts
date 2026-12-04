import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
function read(rel: string) {
  return readFileSync(resolve(root, rel), "utf8");
}

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
  console.log("ok  ", message);
}

const invoiceForm = read("src/components/invoices/customer-invoice-form.tsx");
const combobox = read("src/components/sales/customer-combobox.tsx");
const lines = read("src/components/invoices/invoice-lines-editor.tsx");
const css = read("src/styles/forms.css");
const surfaces = [invoiceForm, combobox, lines].join("\n");

assert(invoiceForm.includes("onCreate={() => setQuickCustomerOpen(true)}"), "the invoice form opens Nouveau client from the empty combobox");
assert(!invoiceForm.includes("« + Nouveau client »"), "the save hint uses the same label as the button, without a leading +");
assert(invoiceForm.includes("« Nouveau client »"), "the save hint names « Nouveau client »");
assert(invoiceForm.includes("min-w-0 flex-1"), "the first-client helper can wrap on a narrow screen");
const actionsBlock = invoiceForm.match(/className="erp-form-actions"[\s\S]*?<\/div>\s*<\/div>/);
assert(actionsBlock && !actionsBlock[0].includes("submitHint") && !actionsBlock[0].includes("brouillon"), "the sticky action bar no longer contains the long hints");

assert(combobox.includes("Aucun client ou prospect trouvé"), "the empty combobox typo is corrected (trouvé)");
assert(!combobox.includes("prospect trouve"), "the typo « trouve » is gone");
assert(combobox.includes("onCreate"), "the combobox can create a client without leaving the page");
assert(combobox.includes('href="/tiers/new?type=prospect"'), "other forms still have a fallback link when onCreate is not passed");

assert(lines.includes('placeholder="Ex. : Prestation de conseil"'), "the line description has an example placeholder");
assert(lines.includes("Les lignes de la facture apparaîtront ici."), "the empty table no longer tells the user to click « Ajouter la ligne »");

assert(css.includes(".erp-form { padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px)); }"), "narrow screens keep space under the sticky buttons");
const formRules = css.replace(/\s+/g, " ");
assert(/\.felexia-app \.erp-form \{[^}]*min-width: 0/.test(formRules) && /max-width: 100%/.test(formRules), "the form cannot grow past the screen (min-width: 0, max-width: 100%)");
assert(css.includes(".erp-form-lines { min-width: 0; max-width: 100%; }") && css.includes(".erp-form .ui-table-shell { max-width: 100%; }"), "the lines card and table shell stay inside the form");
const table = read("src/components/ui/table.tsx");
assert(table.includes("ui-table-scroll") && table.includes("overflow-x-auto") && table.includes("min-w-max"), "wide line tables scroll inside their own frame");

for (const word of ["automatique", "automatiquement", "conforme DGI"]) {
  assert(!surfaces.includes(word), `no banned wording « ${word} »`);
}
assert(!/\bOCR\b/.test(surfaces), "no banned wording OCR");

console.log("First invoice: empty-client path stays on the form, typo fixed, mobile hints, spacing and overflow checked.");
