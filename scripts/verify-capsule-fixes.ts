// Product fixes found while recording the tutorials: routes, labels, wording, public offer pages, region.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import { NextRequest } from "next/server";

// The proxy imports server-only helpers; outside Next they are an empty module.
const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = function (request: string, ...rest: unknown[]) {
  return request === "server-only" ? {} : originalLoad.call(this, request, ...rest);
};

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "build-only-placeholder";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "build-only-placeholder";

const read = (path: string) => readFileSync(path, "utf8");
let checks = 0;
function ok(condition: boolean, label: string) {
  assert.equal(condition, true, label);
  checks += 1;
  console.log(`ok - ${label}`);
}

async function main() {
  // 1. /tiers/import keeps the app layout and goes back to an existing page.
  const importPage = read("src/app/tiers/import/page.tsx");
  ok(importPage.includes("<ModulePage>"), "/tiers/import is wrapped in the app layout");
  ok(importPage.includes('href="/tiers/clients"') && !importPage.includes('href="/tiers"'), "« Retour aux tiers » points to /tiers/clients");

  // 2. Payment modes are French labels, never the stored code.
  const { getPaymentMethodLabel } = await import("../src/lib/payment-terms");
  const { documentPaymentMethodLabel } = await import("../src/lib/print-format");
  const expected: Record<string, string> = {
    transfer: "Virement bancaire", bank_transfer: "Virement bancaire", cash: "Espèces", check: "Chèque",
    bank_card: "Carte bancaire", card: "Carte bancaire", direct_debit: "Prélèvement automatique",
    bill_of_exchange: "Effet de commerce", compensation: "Compensation", other: "Autre",
  };
  for (const [code, label] of Object.entries(expected)) {
    assert.equal(getPaymentMethodLabel(code), label, code);
    assert.equal(documentPaymentMethodLabel(code), label, `print ${code}`);
  }
  ok(true, `payment mode codes map to French labels (${Object.keys(expected).join(", ")})`);
  ok(getPaymentMethodLabel(null) === "", "an empty payment mode stays empty");
  const supplierPayment = read("src/components/purchases/supplier-payment-detail.tsx");
  ok(supplierPayment.includes("getPaymentMethodLabel(payment.payment_method)") && !supplierPayment.includes("payment.payment_method ?? \"-\""), "supplier payment detail shows the label");
  const supplierInvoice = read("src/components/purchases/supplier-invoice-detail.tsx");
  ok(supplierInvoice.includes("getPaymentMethodLabel(payment.payment_method)"), "supplier invoice payments table shows the label");

  // 4. Treasury overview help text.
  ok(!read("src/app/tresorerie/page.tsx").includes("automatiquement"), "treasury overview help has no « automatiquement »");

  // 5. Public offer pages stay readable without a session; private pages still redirect.
  const { updateSession } = await import("../src/lib/supabase/middleware");
  for (const path of ["/pro", "/essentiel"]) {
    const response = await updateSession(new NextRequest(`https://www.felexia.pro${path}`));
    ok(response.status === 200 && !response.headers.get("location"), `anonymous ${path} is not redirected (status ${response.status})`);
  }
  for (const path of ["/dashboard", "/tiers/import"]) {
    const response = await updateSession(new NextRequest(`https://www.felexia.pro${path}`));
    ok(response.status === 307 && (response.headers.get("location") ?? "").includes("/login"), `anonymous ${path} still goes to /login`);
  }

  // 6. Physical inventory is available in PRO, never announced as « à venir ».
  const comingSoon = /inventaire physique[^\n]{0,80}à venir|à venir[^\n]{0,80}inventaire physique|Inventaire physique \(à venir\)/;
  const inventorySources = [
    "src/lib/content/guides.ts", "src/lib/support/knowledge.ts", "src/lib/content/blog/articles/gestion-de-stock-au-maroc.ts",
    "src/lib/content/blog/articles/gestion-stock-excel-maroc.ts", "src/lib/content/blog/articles/choisir-entre-essentiel-et-pro.ts",
    "src/lib/stock/inventory-actions.ts", "src/components/layout/sidebar-data.ts", "src/app/stock/inventaire/page.tsx",
    "src/app/stock/inventaire/sessions/page.tsx", "src/lib/content/offer-comparison.ts", "src/app/pro/page.tsx",
  ];
  for (const path of inventorySources) ok(!comingSoon.test(read(path)), `${path} does not announce physical inventory as « à venir »`);
  ok(read("src/lib/content/offer-comparison.ts").includes("Inventaire physique par sessions de comptage"), "the offer grid lists physical inventory");
  ok(read("src/lib/stock/inventory-actions.ts").includes("L’inventaire physique est réservé à l’offre PRO."), "inventory writes remain reserved to PRO");
  ok(read("src/app/stock/inventaire/sessions/page.tsx").includes("Une session fige le stock théorique"), "inventory sessions describe the available workflow");

  // Marketing no longer sells the quotes module as a PRO argument; pricing « sur devis » stays.
  const offerPages = ["src/app/pro/page.tsx", "src/app/essentiel/page.tsx", "src/components/landing/LandingPricing.tsx", "src/lib/content/offer-comparison.ts"];
  const sellingQuotes = /Devis convertis|Prospects, devis et commandes|Les devis, le stock et la paie sont réservés|ajoute les devis, le stock|ni devis, ni stock/;
  for (const path of offerPages) ok(!sellingQuotes.test(read(path)), `${path} does not list Devis as a PRO selling point`);
  ok(read("src/app/pro/page.tsx").includes("Sur devis") && read("src/app/pro/page.tsx").includes("Demandez votre devis PRO"), "PRO stays quote-only, with the quote CTA");
  ok(read("src/lib/payment-options.ts").includes("Prélèvement automatique"), "the payment mode « Prélèvement automatique » is unchanged");

  // 3. Functions run next to the database (eu-west-1 → Dublin).
  const vercel = JSON.parse(read("vercel.json")) as { regions?: string[] };
  ok(vercel.regions?.length === 1 && vercel.regions[0] === "dub1", "Vercel functions run in dub1");

  console.log(`${checks} checks passed`);
}

main().catch((error) => { console.error(error); process.exit(1); });
