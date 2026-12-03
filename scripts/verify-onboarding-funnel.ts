import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { essentialCompanyStepStatus } from "../src/lib/essential-company-step";
import { ONBOARDING_EVENT_STEPS, isOnboardingEventStep, onboardingStepNeedsCompany } from "../src/lib/onboarding-events";

const welcome = readFileSync("src/components/dashboard/first-steps-welcome.tsx", "utf8");
assert.match(welcome, /Ma première facture/);
assert.match(welcome, /Ajouter un client/);
assert.equal(welcome.includes("Saisir une facture d’achat") || welcome.includes("Saisir une facture d'achat"), false);
assert.equal(welcome.includes("welcome_click_purchase"), false);
assert.match(welcome, /welcome_click_invoice/);
assert.match(welcome, /welcome_click_customer/);
assert.match(welcome, /\/dashboard\?skipWelcome=1#premiers-pas/);
assert.match(welcome, /skip_welcome/);
assert.match(welcome, /md:grid-cols-2/);

const sidebar = readFileSync("src/components/layout/sidebar.tsx", "utf8");
assert.match(sidebar, /href="\/dashboard\?skipWelcome=1#premiers-pas"/);
assert.equal(sidebar.includes('href="/dashboard#premiers-pas"'), false);

const dashboard = readFileSync("src/components/dashboard/light-dashboard.tsx", "utf8");
assert.match(dashboard, /recordOnboardingEventServer\("welcome_shown"/);
assert.match(dashboard, /recordOnboardingEventServer\("skip_welcome"/);
assert.match(dashboard, /recordOnboardingEventServer\("dashboard_shown"/);

const invoiceForm = readFileSync("src/components/invoices/customer-invoice-form.tsx", "utf8");
assert.match(invoiceForm, /invoice_form_shown/);
assert.match(invoiceForm, /invoice_form_abandoned/);
const purchaseForm = readFileSync("src/components/purchases/supplier-invoice-form.tsx", "utf8");
assert.match(purchaseForm, /purchase_form_shown/);
assert.match(purchaseForm, /purchase_form_abandoned/);

for (const step of [
  "skip_welcome",
  "dashboard_shown",
  "invoice_form_shown",
  "purchase_form_shown",
  "invoice_form_abandoned",
  "purchase_form_abandoned",
  "welcome_shown",
  "company_form_shown",
  "welcome_click_purchase",
] as const) {
  assert.equal(isOnboardingEventStep(step), true, step);
}
assert.equal(onboardingStepNeedsCompany("company_form_shown"), false);
assert.equal(onboardingStepNeedsCompany("welcome_shown"), true);
assert.equal(onboardingStepNeedsCompany("skip_welcome"), true);
assert.ok(ONBOARDING_EVENT_STEPS.includes("dashboard_shown"));

assert.deepEqual(essentialCompanyStepStatus({ name: "ACME", city: "Safi", address: "" }), { completed: false, optional: true });
assert.deepEqual(essentialCompanyStepStatus({ name: "ACME", city: "Safi" }), { completed: false, optional: true });
assert.deepEqual(essentialCompanyStepStatus({ name: "ACME", city: "Safi", address: "12 rue X" }), { completed: true, optional: false });
assert.deepEqual(essentialCompanyStepStatus({ name: "ACME", city: "", address: "" }), { completed: false, optional: false });
assert.deepEqual(essentialCompanyStepStatus({ name: "", city: "Safi", address: "12 rue X" }), { completed: false, optional: false });

const forbidden = ["automatiquement", "automatique", "conforme DGI"];
for (const file of [
  "src/components/dashboard/first-steps-welcome.tsx",
  "src/lib/onboarding.ts",
  "src/components/dashboard/essential-checklist.tsx",
]) {
  const text = readFileSync(file, "utf8").toLowerCase();
  for (const word of forbidden) {
    assert.equal(text.includes(word.toLowerCase()), false, `${file} contains ${word}`);
  }
}

console.log("Onboarding funnel: welcome without purchase card, Premiers pas link, company step when only address is missing, and new event names verified.");
