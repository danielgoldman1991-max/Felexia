// PR A (FacturaGo) : partage WhatsApp de la facture, personnalisation PDF, montant en lettres.
// Sans réseau, sans base : fonctions pures + rendu serveur du gabarit PDF avec des données fictives.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { amountInWordsSentence } from "../src/lib/amount-in-words";
import { buildInvoiceWhatsAppMessage, invoiceWhatsAppHref, normalizeWhatsAppPhone } from "../src/lib/invoice-share";
import { applyDefaultTaxRate, clampLogoHeight, clampOpacity, logoFrameSize, normalizeColumns, toDocumentPresentation } from "../src/lib/document-presentation";
import { CustomerInvoicePrintView } from "../src/components/invoices/customer-invoice-print-view";
import type { CustomerInvoiceLineRecord, CustomerInvoiceRecord } from "../src/lib/invoice-types";
import type { OrganizationIdentity } from "../src/lib/company-identity";

const root = process.cwd();
const read = (rel: string) => readFileSync(resolve(root, rel), "utf8");
let count = 0;
function assert(cond: unknown, message: string) {
  if (!cond) throw new Error("ÉCHEC : " + message);
  count++;
  console.log("ok  ", message);
}

// 1. Numéros WhatsApp
assert(normalizeWhatsAppPhone("06 12 34 56 78") === "212612345678", "06… devient 2126…");
assert(normalizeWhatsAppPhone("+212 7 08 25 68 58") === "212708256858", "+212 7… est conservé");
assert(normalizeWhatsAppPhone("00212612345678") === "212612345678", "00212… devient 212…");
assert(normalizeWhatsAppPhone("+212 0612345678") === "212612345678", "le 0 après +212 est retiré");
assert(normalizeWhatsAppPhone("0522 12 34 56") === "212522123456", "un fixe 05… est accepté");
assert(normalizeWhatsAppPhone("12") === null && normalizeWhatsAppPhone(null) === null && normalizeWhatsAppPhone("") === null, "numéro vide ou trop court : aucun destinataire");
assert(normalizeWhatsAppPhone("+33 6 12 34 56 78") === "33612345678", "numéro étranger conservé");

// 2. Message et lien
const message = buildInvoiceWhatsAppMessage({ invoiceNumber: "F-2026-12-0148", invoiceDate: "2026-12-04", dueDate: "2027-01-03", customerName: "Client Fictif SARL", companyName: "Atelier Fictif FacturaGo", totalTtc: 1200, remaining: 1200, currency: "MAD" });
assert(message.includes("F-2026-12-0148") && message.includes("04/12/2026"), "le message cite le numéro et la date");
assert(/Montant TTC : 1 200,00 MAD/.test(message), "le montant TTC est au format marocain");
assert(message.includes("Échéance : 03/01/2027") && message.includes("Atelier Fictif FacturaGo"), "échéance et signature présentes");
const partial = buildInvoiceWhatsAppMessage({ invoiceNumber: "F-1", invoiceDate: "2026-12-04", customerName: null, companyName: null, totalTtc: 1200, remaining: 200 });
assert(partial.startsWith("Bonjour,") && partial.includes("Reste à payer : 200,00 MAD"), "paiement partiel : le reste à payer est indiqué");
const paid = buildInvoiceWhatsAppMessage({ invoiceNumber: "F-2", invoiceDate: null, customerName: "X", companyName: null, totalTtc: 100, remaining: 0 });
assert(paid.includes("réglée") && !paid.includes("Reste à payer"), "facture réglée : pas de reste à payer");
const href = invoiceWhatsAppHref("0612345678", message);
assert(href.startsWith("https://wa.me/212612345678?text=") && decodeURIComponent(href.split("text=")[1]) === message, "lien wa.me vers le client, message encodé");
assert(invoiceWhatsAppHref(null, "x").startsWith("https://wa.me/?text="), "sans numéro, WhatsApp laisse choisir le contact");

// 3. Montant en lettres
assert(amountInWordsSentence(1000.02, "MAD") === "Arrêtée la présente facture à la somme de : Mille dirhams et deux centimes toutes taxes comprises.", "montant en lettres avec centimes");
assert(amountInWordsSentence(21400, "MAD")!.includes("Vingt et un mille quatre cents dirhams"), "montant en lettres sans centimes");
assert(amountInWordsSentence(100, "EUR") === null, "pas de montant en lettres hors dirhams");

// 4. Réglages PDF
const standard = toDocumentPresentation(null);
assert(!standard.customized && standard.titleColor === "#2454D8" && standard.showAmountInWords && standard.showStampSignature && standard.logoHeight === 52, "sans réglage : apparence Felexia, bleu #2454D8, montant en lettres, cachet, logo 52 px");
assert(clampLogoHeight(80) === 80 && clampLogoHeight(10) === 32 && clampLogoHeight(200) === 96 && clampLogoHeight("abc") === 52, "hauteur du logo bornée entre 32 et 96 px");
assert(logoFrameSize(52).width === 128 && logoFrameSize(80).width === 197, "le cadre du logo garde le rapport 128/52");
assert(!toDocumentPresentation({ primary_color: "#111827" }).customized, "l’ancienne valeur par défaut #111827 n’active pas de thème");
const custom = toDocumentPresentation({ pdf_theme: "bordeaux", primary_color: "#c82103", table_header_color: "#C82103", table_header_text_color: "#ffffff", watermark_mode: "text", watermark_text: "ORIGINAL", watermark_opacity: 0.9, visible_columns: { unit: false, discount: false, foo: true }, default_tax_rate: 14 });
assert(custom.customized && custom.titleColor === "#C82103" && custom.tableHeaderTextColor === "#FFFFFF", "couleurs personnalisées normalisées");
assert(custom.watermarkOpacity === 0.3 && clampOpacity("abc") === 0.08 && clampOpacity(0) === 0.02, "opacité du filigrane bornée entre 2 et 30 %");
assert(custom.columns.unit === false && custom.columns.total_ttc === true && !("foo" in normalizeColumns({ foo: true })), "colonnes : clés connues seulement");
assert(custom.defaultTaxRate === 14 && toDocumentPresentation({ default_tax_rate: 5 }).defaultTaxRate === null, "TVA par défaut limitée à 20/14/10/7/0");
const rates = applyDefaultTaxRate([{ id: "a", rate: 20, is_default: true }, { id: "b", rate: 14, is_default: false }], 14);
assert(rates.find((r) => r.is_default)?.id === "b" && rates.filter((r) => r.is_default).length === 1, "le taux par défaut devient le taux proposé");
assert(applyDefaultTaxRate([{ id: "a", rate: 20, is_default: true }], 7)[0].is_default, "taux absent de la liste : rien ne change");

assert(!readFileSync("src/lib/invoice-share.ts", "utf8").includes("@shop/core") && !readFileSync("src/components/invoices/customer-invoice-print-view.tsx", "utf8").includes("@shop/core"), "vues de facture sans dépendance au paquet boutique (test des dates)");

// 5. Rendu du gabarit PDF (données fictives)
const identity: OrganizationIdentity = { name: "Atelier Fictif FacturaGo", logoUrl: null, ice: "000000000000000", rc: "12345", ifNumber: "1234567", patente: null, cnss: null, address: "10, rue Exemple", city: "Casablanca", country: "Maroc", phone: "0600000000", email: "contact@exemple.ma", website: null, footerText: null, currency: "MAD" };
const invoice = { id: "inv-1", invoice_number: "F-2026-12-0148", invoice_date: "2026-12-04", due_date: null, status: "validated", payment_status: "unpaid", currency: "MAD", customer_name: "Client Fictif SARL", subtotal_ht: 1000, discount_total: 0, tax_total: 200, total_ttc: 1200, paid_amount: 0, credit_amount: 0, remaining_amount: 1200, notes: null } as unknown as CustomerInvoiceRecord;
const lines = [{ id: "l1", description: "Prestation fictive", product_name: null, quantity: 1, unit_name: "u", unit_price_ht: 1000, discount_rate: 0, tax_rate: 20, subtotal_ht: 1000, total_ttc: 1200 }] as unknown as CustomerInvoiceLineRecord[];
const htmlStandard = renderToStaticMarkup(createElement(CustomerInvoicePrintView, { invoice, lines, identity, amountInWords: amountInWordsSentence(1200, "MAD") }));
assert(htmlStandard.includes("print-page-standard") && !htmlStandard.includes("print-page-themed"), "PDF sans réglage : classe standard");
assert(htmlStandard.includes("Mille deux cents dirhams") && htmlStandard.includes("Cachet et signature"), "PDF : montant en lettres et emplacement cachet");
const htmlCustom = renderToStaticMarkup(createElement(CustomerInvoicePrintView, { invoice, lines, identity, amountInWords: amountInWordsSentence(1200, "MAD"), presentation: toDocumentPresentation({ pdf_theme: "emeraude", watermark_mode: "text", watermark_text: "ORIGINAL", visible_columns: { unit: false, index: false }, show_amount_in_words: false, show_stamp_signature: false, footer_note: "RIB fictif 000" }) }));
assert(htmlCustom.includes("print-page-themed") && htmlCustom.includes("--doc-accent:#0F9D58"), "PDF personnalisé : thème appliqué");
assert(htmlStandard.includes("--doc-logo-height:52px") && htmlStandard.includes("--doc-logo-width:128px"), "PDF sans réglage : logo à la taille moyenne");
const htmlLogo = renderToStaticMarkup(createElement(CustomerInvoicePrintView, { invoice, lines, identity, presentation: toDocumentPresentation({ pdf_logo_height: 80 }) }));
assert(htmlLogo.includes("--doc-logo-height:80px") && htmlLogo.includes("--doc-logo-width:197px"), "PDF : hauteur de logo 80 px appliquée, proportions conservées");
assert(htmlCustom.includes("ORIGINAL") && htmlCustom.includes("print-watermark"), "PDF : filigrane texte");
assert(!htmlCustom.includes(">Unité<") && !htmlCustom.includes("<th>#</th>") && htmlCustom.includes(">Quantité<"), "PDF : colonnes masquées, quantité toujours visible");
assert(!htmlCustom.includes("dirhams") && !htmlCustom.includes("Cachet et signature") && htmlCustom.includes("RIB fictif 000"), "PDF : options désactivées, pied de page personnalisé");

// 6. Garde-fous texte et base
const ui = ["src/components/settings/document-settings-form.tsx", "src/components/invoices/customer-invoice-detail.tsx", "src/lib/invoice-share.ts", "src/lib/actions/documents.ts", "src/components/print/PrintWatermark.tsx"].map(read).join("\n");
assert(!/automatiquement|automatique|conforme DGI|\bOCR\b/i.test(ui), "aucun mot interdit dans l’interface");
assert(!/fetch\(|sendMessage|api\.whatsapp|graph\.facebook/.test(read("src/lib/invoice-share.ts")), "aucun envoi côté serveur : lien wa.me seulement");
const migration = read("supabase/migrations/20261204130000_document_pdf_personalization.sql").replace(/^--.*$/gm, "");
assert(!/\bdrop\b|\bdelete\b|\bupdate\b|\btruncate\b/i.test(migration) && /add column if not exists/.test(migration), "migration additive (ajout de colonnes uniquement)");
assert(existsSync(resolve(root, "supabase/rollbacks/20261204130000_document_pdf_personalization_rollback.sql")), "script de rollback présent");
const logoMigration = read("supabase/migrations/20261204160000_document_pdf_logo_size.sql").replace(/^--.*$/gm, "");
assert(!/\bdrop\b|\bdelete\b|\bupdate\b|\btruncate\b/i.test(logoMigration) && /add column if not exists pdf_logo_height/.test(logoMigration), "migration taille du logo additive");
assert(existsSync(resolve(root, "supabase/rollbacks/20261204160000_document_pdf_logo_size_rollback.sql")), "rollback de la taille du logo présent");
const settingsUi = read("src/components/settings/document-settings-form.tsx");
assert(settingsUi.includes("data-testid=\"pdf-logo-height\"") && settingsUi.includes("data-testid=\"pdf-logo-preview\"") && settingsUi.includes("Les proportions"), "réglage de la taille du logo avec aperçu");
assert(read("src/lib/actions/documents.ts").includes("pdf_logo_height") && read("src/lib/actions/documents.ts").includes("withoutLogo"), "enregistrement de la hauteur, avec repli si la colonne n’existe pas encore");

console.log(`\n${count} contrôles PR A réussis.`);
