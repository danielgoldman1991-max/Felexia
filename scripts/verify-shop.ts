import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  amountInWords,
  barcodesMatch,
  bestSellers,
  closeDrawer,
  creditBalance,
  creditDecision,
  dailySales,
  dropOfflineSale,
  encodeEscPosTicket,
  formatCentimes,
  formatShopDateTime,
  vatSlices,
  grossMargin,
  isCashierPathAllowed,
  isRtl,
  isShopCashierRole,
  isShopOwnerRole,
  staffSessionNeedsManagerPin,
  mergeOfflineQueue,
  inferProductTaxRate,
  isShopProductImagePath,
  productInitials,
  isLowShopStock,
  parseMad,
  tenderOrTotal,
  weightMilliFromInput,
  combineImportResults,
  creditExceedsLimit,
  creditToPostCentimes,
  managerPromptForError,
  shopShouldReloadTill,
  shopVersionIsStale,
  importBatchSpans,
  importSummaryLine,
  vatLegend,
  vatLetter,
  decodeScaleBarcode,
  filterShopTiles,
  kitchenLineLabel,
  kitchenLineQuantity,
  parseProductCsv,
  sortShopCategories,
  priceTicket,
  saleNeedsManagerPin,
  roundDiv,
  shopErrorKey,
  shopProductImageUrl,
  suggestEan13,
  discountNeedsManager,
  discountRejected,
  settlePayments,
  buildShopRefund,
  refundPayments,
  refundTenderExcess,
  ticketFullyRefunded,
  refundLineSource,
  shopDictionaries,
  stockValue,
  whatsAppReminderUrl,
  type ShopLineDraft,
} from "@shop/core";

const line = (partial: Partial<ShopLineDraft> & Pick<ShopLineDraft, "quantityMilli" | "unitPriceCentimes" | "taxRate">): ShopLineDraft => ({
  key: "l",
  productId: "p",
  variantId: null,
  description: "Café",
  sku: null,
  barcode: null,
  unit: "kg",
  discountRate: 0,
  direction: "out",
  trackStock: true,
  ...partial,
});

const priced = priceTicket([line({ quantityMilli: 1000, unitPriceCentimes: 9000, taxRate: 20 })], { pricesIncludeTax: true });
assert.equal(priced.totalCentimes, 9000);
assert.equal(priced.taxCentimes, 1500);
assert.equal(priced.subtotalCentimes, 7500);

const discounted = priceTicket([line({ quantityMilli: 2000, unitPriceCentimes: 1000, taxRate: 10, discountRate: 10 })], { pricesIncludeTax: false, ticketDiscountCentimes: 100 });
assert.equal(discounted.lines[0].discountCentimes, 300);
assert.equal(discounted.totalCentimes, 1870);

const exchange = priceTicket([
  line({ key: "sale", quantityMilli: 1000, unitPriceCentimes: 2000, taxRate: 0 }),
  line({ key: "back", quantityMilli: 1000, unitPriceCentimes: 500, taxRate: 0, direction: "in", description: "Retour" }),
], { pricesIncludeTax: true });
assert.equal(exchange.totalCentimes, 1500);

const cash = settlePayments(1500, [{ method: "cash", amountCentimes: 2000 }], false);
assert.equal(cash.ok && cash.changeCentimes, 500);
const split = settlePayments(10000, [{ method: "card", amountCentimes: 4000 }, { method: "cash", amountCentimes: 6000 }], false);
assert.equal(split.ok, true);
const credit = settlePayments(4000, [{ method: "credit", amountCentimes: 4000 }], false);
assert.equal(credit.ok, false);
assert.equal(credit.error, "credit-customer");
const refund = settlePayments(-2500, [{ method: "cash", amountCentimes: 2500 }], true);
assert.equal(refund.ok && refund.changeCentimes, 0);

assert.equal(parseMad("12,50"), 1250);
assert.equal(formatCentimes(1250, "fr"), "12,50 DH");
assert.equal(formatCentimes(1250, "ar").includes("د.م."), true);
assert.equal(amountInWords(0, "fr"), "zéro dirham");
assert.equal(amountInWords(100, "fr"), "un dirham");
assert.equal(amountInWords(8000, "fr"), "quatre-vingts dirhams");
assert.equal(amountInWords(8100, "fr"), "quatre-vingt-un dirhams");
assert.equal(amountInWords(20000, "fr"), "deux cents dirhams");
assert.equal(amountInWords(100000, "fr"), "mille dirhams");
assert.equal(amountInWords(123450, "fr"), "mille deux cent trente-quatre dirhams et cinquante centimes");
assert.equal(amountInWords(100, "ar").includes("درهم"), true);
assert.equal(amountInWords(123450, "ar").includes("سنتيم"), true);

const balance = creditBalance([
  { id: "1", at: "2026-11-30", direction: "debit", amountCentimes: 5000, label: "", ticketNumber: null },
  { id: "2", at: "2026-11-30", direction: "credit", amountCentimes: 2000, label: "", ticketNumber: null },
]);
assert.equal(balance, 3000);
assert.equal(creditDecision(3000, 3000, 5000).allowed, false);
assert.equal(creditDecision(3000, 2000, 0).allowed, true);
assert.equal(whatsAppReminderUrl("0612345678", "Rappel")?.startsWith("https://wa.me/212612345678"), true);

const day = "2026-11-30";
const tickets = [{
  id: "t", number: "CS-1", at: `${day}T10:00:00.000Z`, status: "paid" as const, kind: "sale" as const, totalCentimes: 9000, taxCentimes: 1500, sessionId: "s",
  lines: [{ description: "Café", quantityMilli: 1000, totalCentimes: 9000, costCentimes: 6000, direction: "out" as const }],
  payments: [{ method: "cash" as const, amountCentimes: 10000 }],
}];
assert.equal(dailySales(tickets, day).netCentimes, 9000);
const drawer = closeDrawer({ openingCentimes: 20000, tickets, sessionId: "s", countedCentimes: 29000 });
assert.equal(drawer.expectedCentimes, 29000);
assert.equal(drawer.differenceCentimes, 0);
assert.equal(bestSellers(tickets)[0].description, "Café");
assert.equal(grossMargin(tickets).marginCentimes, 3000);
assert.equal(stockValue([{ sku: "CAF", name: "Café", quantityMilli: 2000, costCentimes: 6000 }]), 12000);

const csv = parseProductCsv("nom;prix;tva\nSavon;12,00;0\n");
assert.equal(csv.rows[0].name, "Savon");
assert.equal(csv.rows[0].salePrice, "12,00");
const categorized = parseProductCsv("nom;catégorie\nEau;Eau & boissons\n");
assert.equal(categorized.rows[0].category, "Eau & boissons");
const hanout = parseProductCsv("name,category,price_ttc,tva_rate,unit,barcode,pack_qty,pack_price\nŒuf,Épicerie,1.50,0,pièce,611,30,42\n");
assert.equal(hanout.rows[0].salePrice, "1.50");
assert.equal(hanout.rows[0].taxRate, "0");
assert.equal(hanout.rows[0].category, "Épicerie");
assert.equal(hanout.rows[0].unit, "pièce");
assert.equal(hanout.rows[0].packQty, "30");
assert.equal(hanout.rows[0].packPrice, "42");
assert.equal(decodeScaleBarcode("2112345001256")?.plu, "12345");
assert.equal(decodeScaleBarcode("2112345001256")?.grams, 125);
assert.equal(decodeScaleBarcode("2212345001506")?.priceCentimes, 150);
assert.equal(creditExceedsLimit(0, 0, 100), true);
assert.equal(creditExceedsLimit(5000, 1000, 1000), false);
const spans = importBatchSpans(21, 20);
assert.deepEqual(spans, [{ start: 0, end: 20 }, { start: 20, end: 21 }]);
const imported = combineImportResults([
  { created: 20, updated: 0, skipped: 0, errors: [] },
  { created: 1, updated: 0, skipped: 0, errors: [] },
]);
assert.equal(imported.created, 21);
assert.equal(importSummaryLine(imported, { created: "créés", updated: "mis à jour", skipped: "ignorés" }), "21 créés · 0 mis à jour · 0 ignorés");
assert.equal(vatLetter(20), "A");
assert.equal(vatLetter(10), "B");
assert.equal(vatLetter(0), "E");
assert.equal(vatLegend([10, 20, 0]), "A: TVA 20 % · B: TVA 10 % · E: Exonéré");
const tiles = [
  { name: "Eau", sku: null, barcode: null, category: "Eau & boissons" },
  { name: "Café", sku: "CAF", barcode: null, category: "Boissons chaudes" },
];
assert.equal(filterShopTiles(tiles, "Eau & boissons", "").length, 1);
assert.equal(filterShopTiles(tiles, "eau  &   boissons", "eau").length, 1);
assert.equal(filterShopTiles(tiles, "Eau & boissons", "café").length, 0);
assert.equal(filterShopTiles(tiles, "", "caf").length, 1);
assert.equal(sortShopCategories(["Hygiène", "Eau & boissons", "Plats"], "cafe")[0], "Eau & boissons");
assert.equal(sortShopCategories(["Services", "Chambres", "Minibar"], "hotel")[0], "Chambres");
assert.equal(kitchenLineLabel({ name: "Café" }), "Café");
assert.equal(kitchenLineLabel({ description: "Article" }), "");
assert.equal(kitchenLineLabel("Thé"), "Thé");
assert.equal(kitchenLineQuantity({ quantityMilli: 2000 }), 2);
const queued = mergeOfflineQueue([], { clientKey: "a", payload: { total: 1 }, createdAt: day });
assert.equal(dropOfflineSale(mergeOfflineQueue(queued, { clientKey: "a", payload: { total: 2 }, createdAt: day }), "a").length, 0);

const bytes = encodeEscPosTicket({ widthMm: 80, title: "Café", lines: ["Total 90,00 DH"] });
assert.equal(bytes[0], 0x1b);
assert.equal(bytes.at(-1), 0x00);
assert.equal(isRtl("ar"), true);
assert.equal(isShopOwnerRole("admin"), true);
assert.equal(isShopCashierRole("caissier"), true);
assert.equal(isCashierPathAllowed("/boutique/tickets", "POST"), true);
assert.equal(isCashierPathAllowed("/boutique/parametres"), false);
assert.equal(isCashierPathAllowed("/comptabilite"), false);
assert.equal(isCashierPathAllowed("/shop/app/tickets", "POST"), true);
assert.equal(isCashierPathAllowed("/shop/app/parametres"), false);
assert.equal(barcodesMatch("012345678905", "12345678905"), true);
assert.equal(barcodesMatch("6111234567890", "6111234567890"), true);
assert.equal(barcodesMatch("6111234567890", "999"), false);
const sale = 10000;
const tenHt = roundDiv(sale * 10000, 11000) / 100;
const twentyHt = roundDiv(sale * 10000, 12000) / 100;
assert.equal(inferProductTaxRate(tenHt, sale / 100, [20, 10, 0]), 10);
assert.equal(inferProductTaxRate(twentyHt, sale / 100, [20, 10, 0]), 20);
assert.equal(inferProductTaxRate(100, 100, [20, 10, 0]), 0);
assert.equal(shopErrorKey("SHOP_SESSION"), "close.noSession");
assert.equal(shopErrorKey("Could not find the function public.shop_close_session in the schema cache"), "common.migration");
assert.notEqual(shopErrorKey("SHOP_SESSION"), "common.migration");
const org = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const product = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
assert.equal(isShopProductImagePath(org, `organizations/${org}/${product}.jpg`), true);
assert.equal(isShopProductImagePath(org, `organizations/cccccccc-cccc-cccc-cccc-cccccccccccc/${product}.jpg`), false);
assert.equal(productInitials("Café grain"), "CG");
assert.equal(suggestEan13("cafe").length, 13);
assert.equal(/^\d{13}$/.test(suggestEan13("cafe")), true);
const staffSql = readFileSync("supabase/migrations/161_shop_staff_floor.sql", "utf8");
assert.equal(staffSql.includes("crypt(p_pin, gen_salt('bf', 10))"), true);
assert.equal(staffSql.includes("revoke all on public.shop_staff from public, anon, authenticated"), true);
assert.equal(staffSql.includes("shop_verify_pin"), true);
assert.equal(staffSql.includes("p_manager_pin"), true);
assert.equal(staffSql.includes("is_operator_org_member"), true);
assert.equal(staffSql.includes("unique (id, organization_id)"), true);
assert.equal(staffSql.includes("sha256"), false);
assert.equal(readFileSync("supabase/migrations/162_shop_floor_catalog.sql", "utf8").includes("v_kind = 'return'"), true);
assert.equal(readFileSync("supabase/migrations/163_shop_pin_lock_minutes.sql", "utf8").includes("SHOP_PIN_LOCKED:%"), true);
const businessTypeSql = readFileSync("supabase/migrations/164_shop_business_type_and_tables.sql", "utf8");
assert.equal(businessTypeSql.includes("shop_save_business_type"), true);
assert.equal(businessTypeSql.includes("set search_path = public, app_private"), true);
assert.equal(businessTypeSql.includes("units_organization_symbol_key"), false);
assert.equal(businessTypeSql.includes("unit_dedupe"), false);
const cascadeSql = readFileSync("supabase/migrations/165_shop_table_guard_cascade.sql", "utf8");
assert.equal(cascadeSql.includes("create or replace function public.shop_guard_table_shape()"), true);
assert.equal(cascadeSql.includes("set search_path = public, app_private"), true);
assert.equal(cascadeSql.includes("pg_trigger_depth() > 1 or auth.uid() is null"), true);
assert.equal(cascadeSql.includes("return coalesce(new, old);"), true);
assert.equal(cascadeSql.includes("SHOP_STAFF_EXISTS"), true);
assert.equal(weightMilliFromInput("0"), null);
assert.equal(weightMilliFromInput("0."), null);
assert.equal(weightMilliFromInput("0.5"), 500);
assert.equal(weightMilliFromInput("0,5"), 500);
assert.equal(tenderOrTotal("", 1700), 1700);
assert.equal(tenderOrTotal("20", 1700), 2000);
const catalogActions = readFileSync("src/lib/shop/actions.ts", "utf8");
const presetAction = catalogActions.slice(catalogActions.indexOf("export async function applyShopPreset"), catalogActions.indexOf("export async function saveShopStaff"));
assert.equal(presetAction.includes('rpc("shop_apply_preset"'), true);
assert.equal(presetAction.includes("p_replace_samples: replaceSamples"), true);
assert.equal(presetAction.includes("shop_settings"), false);
assert.equal(/from\("shop_settings"\)\.(insert|update|upsert)/.test(catalogActions), false);
assert.equal(isLowShopStock(3000, 5000, true), true);
assert.equal(isLowShopStock(0, 5000, true), false);
assert.equal(isLowShopStock(8000, 5000, true), false);
const ticketPrint = readFileSync("src/lib/shop/ticket-print.ts", "utf8");
assert.equal(ticketPrint.includes("@page { size: ${widthMm}mm auto; margin: 0; }"), true);
assert.equal(ticketPrint.includes("@page { size: ${size}; margin: 0; }"), true);
assert.equal(ticketPrint.includes("@page ${name} { size: ${size}; margin: 0; }"), true);
assert.equal(ticketPrint.includes("html, body { page: ${name}; }"), true);
assert.equal(readFileSync("src/styles/shop-ticket-print.css", "utf8").includes("size: 80mm 1000mm;"), true);
assert.equal(readFileSync("src/app/boutique/impression/[id]/ticket/page.tsx", "utf8").includes("shopTicketPageStyle(widthMm)"), true);
assert.equal(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("/boutique/impression/${result.ticketId}/ticket?auto=1"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("/boutique/impression/${ticket.id}/ticket`"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("ticket?auto=1"), false);
assert.equal(readFileSync("packages/shop-core/src/i18n.ts", "utf8").includes("Type de commerce enregistré."), true);
assert.equal(readFileSync("packages/shop-core/src/i18n.ts", "utf8").includes('"sale.refunded": "Remboursement enregistré"'), true);
assert.equal(readFileSync("packages/shop-core/src/i18n.ts", "utf8").includes('"sale.refunded": "تم تسجيل الاسترجاع"'), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes('t(locale, "sale.refunded")'), true);
assert.equal(staffSessionNeedsManagerPin(null), false);
assert.equal(staffSessionNeedsManagerPin("manager"), false);
assert.equal(staffSessionNeedsManagerPin("cashier"), true);
assert.equal(staffSessionNeedsManagerPin("server"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("cashierName: staffSession?.name ?? null"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("staffSessionNeedsManagerPin(staffSession?.role)"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes('t(locale, "lock.managerTitle")'), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("const formElement = event.currentTarget;"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("formElement.reset();"), true);
assert.equal(readFileSync("src/components/shop/shop-lock.tsx", "utf8").includes("setSession({ name: result.name, role: result.role })"), true);
assert.equal(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("setSession(null)"), false);
assert.equal(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("lockTill()"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("if (locked) return <ShopTillLock />"), true);
assert.equal(readFileSync("src/components/shop/staff-session.tsx", "utf8").includes("persist({ session: current.session, locked: true })"), true);
assert.equal(shopErrorKey("SHOP_TILL_LOCKED"), "lock.title");
const lockSql = readFileSync("supabase/migrations/180_shop_till_lock_refund.sql", "utf8");
assert.equal(lockSql.includes("return 'SHOP_TILL_LOCKED'"), true);
assert.equal(lockSql.includes("create or replace function public.shop_unlock_till(p_pin text)"), true);
assert.equal(lockSql.includes("app_private.shop_check_pin(v_org, p_pin, null)"), true);
assert.equal(lockSql.includes("raise exception 'SHOP_PIN_LOCKED:%'"), true);
assert.equal(lockSql.includes("if not coalesce(p_locked, false) then"), true);
assert.equal(lockSql.includes("delete from app_private.shop_till_locks"), true);
assert.equal(lockSql.slice(lockSql.indexOf("function public.shop_set_till_lock"), lockSql.indexOf("function public.shop_unlock_till")).includes("delete from"), false);
assert.equal(lockSql.includes("app_private.is_org_admin(p_org) and v_pin is null"), true);
assert.equal(readFileSync("src/components/shop/shop-lock.tsx", "utf8").includes("unlockShopTill(pin)"), true);
assert.equal(readFileSync("src/components/shop/staff-session.tsx", "utf8").includes("setShopTillLock(false)"), false);
assert.equal(lockSql.includes("status = 'archived'"), false);
assert.equal(lockSql.includes("begin;"), false);
const sessionSql = readFileSync("supabase/migrations/179_shop_staff_session_refund.sql", "utf8");
assert.equal(sessionSql.includes("v_role in ('cashier', 'server')"), true);
assert.equal(sessionSql.includes("app_private.is_org_admin(p_org) and v_pin is null"), true);
assert.equal(sessionSql.includes("status = 'archived'"), false);
assert.equal(sessionSql.includes("begin;"), false);
assert.equal(readFileSync("src/components/shop/preset-picker.tsx", "utf8").includes('t(locale, replacing ? "setup.replace" : "setup.samples")'), true);
assert.equal(readFileSync("src/components/shop/preset-picker.tsx", "utf8").includes("useState(true)"), true);
const sampleSql = readFileSync("supabase/migrations/178_shop_gate_refund_samples.sql", "utf8");
assert.equal(sampleSql.includes("description = 'Prix indicatif, à modifier.'"), true);
assert.equal(sampleSql.includes("shop_image_url like '/shop/starters/%'"), true);
assert.equal(sampleSql.includes("status = 'inactive'"), true);
assert.equal(sampleSql.includes("status = 'archived'"), false);
assert.equal(sampleSql.includes("app_private.is_org_admin(p_org) and v_pin is null"), true);
assert.equal(sampleSql.includes("return 'SHOP_MANAGER_REQUIRED'"), true);
assert.equal(sampleSql.includes("begin;"), false);
const shopUi = readFileSync("src/components/shop/shop-screens.tsx", "utf8");
assert.equal(shopUi.includes('autoComplete="name"'), true);
assert.equal(shopUi.includes('autoComplete="tel"'), true);
assert.equal(shopUi.includes('autoComplete="street-address"'), true);
assert.equal(shopUi.includes('autoComplete="organization"'), true);
assert.equal(readFileSync("packages/shop-core/src/i18n.ts", "utf8").includes('"modifier.noSugar": "بدون سكر"'), true);
assert.equal(readFileSync("packages/shop-core/src/i18n.ts", "utf8").includes('"modifier.large": "كبير"'), true);
assert.equal(readFileSync("src/lib/shop/locale.ts", "utf8").includes("Path=/;"), true);
assert.equal(readFileSync("src/lib/shop/locale.ts", "utf8").includes("Path=/shop; Max-Age=${SHOP_LOCALE_MAX_AGE}"), false);
assert.equal(readFileSync("src/components/shop/shop-chrome.tsx", "utf8").includes("if (standalone) commitShopLocale(value);"), true);
assert.equal(readFileSync("src/app/shop/layout.tsx", "utf8").includes("await connection();"), true);
assert.equal(catalogActions.includes("shop_apply_preset"), true);
assert.equal(catalogActions.includes(".limit(1)"), true);
assert.equal(/sold_by_weight\|pack_barcode\|column/.test(catalogActions), false);
assert.equal(catalogActions.includes('error.code === "PGRST204"'), true);
const tender = settlePayments(1700, [{ method: "cash", amountCentimes: 2000 }], false);
assert.equal(tender.ok, true);
assert.equal(tender.changeCentimes, 300);
assert.equal(discountRejected(150, [0], 100), true);
assert.equal(discountRejected(10, [0], -1), true);
assert.equal(discountRejected(10, [0], 100), false);
const cafe = line({ quantityMilli: 1000, unitPriceCentimes: 10000, taxRate: 0 });
assert.equal(discountNeedsManager([cafe], 10, 0), false);
assert.equal(discountNeedsManager([cafe], 0, 1000), false);
assert.equal(discountNeedsManager([cafe], 0, 1001), true);
assert.equal(discountNeedsManager([{ ...cafe, discountRate: 6 }], 5, 0), true);
assert.equal(creditToPostCentimes(4000, [{ method: "credit", amountCentimes: 4000 }]), 4000);
assert.equal(creditToPostCentimes(4000, [{ method: "cash", amountCentimes: 1000 }]), 3000);
assert.equal(creditToPostCentimes(-4000, []), 0);
assert.equal(saleNeedsManagerPin({ totalCentimes: 4000, lines: [cafe], ticketRate: 0, creditCentimes: 4000, limitCentimes: 5000, balanceCentimes: 2000 }), "credit");
assert.equal(saleNeedsManagerPin({ totalCentimes: -4000, lines: [{ ...cafe, direction: "in", unitPriceCentimes: 4000 }], ticketRate: 0, creditCentimes: 0, limitCentimes: 5000, balanceCentimes: 0 }), "return");
assert.equal(saleNeedsManagerPin({ totalCentimes: 4000, lines: [cafe], ticketRate: 0, creditCentimes: 1000, limitCentimes: 5000, balanceCentimes: 2000 }), null);
assert.equal(managerPromptForError("sale.limit", false), "confirm");
assert.equal(managerPromptForError("lock.invalid:4", false), "confirm");
assert.equal(managerPromptForError("lock.invalid:3", true), "invalid");
assert.equal(managerPromptForError("lock.manager", false), "confirm");
assert.equal(managerPromptForError("lock.manager", true), "confirm");
assert.equal(shopErrorKey("SHOP_MANAGER_REQUIRED"), "lock.manager");
assert.equal(shopVersionIsStale("dpl_old", "dpl_new"), true);
assert.equal(shopVersionIsStale("dpl_same", "dpl_same"), false);
assert.equal(shopVersionIsStale("local", "dpl_new"), false);
assert.equal(shopShouldReloadTill(true, true, 0), true);
assert.equal(shopShouldReloadTill(true, true, 2), false);
assert.equal(shopShouldReloadTill(true, false, 0), false);
assert.equal(readFileSync("supabase/migrations/169_shop_manager_pin_empty.sql", "utf8").includes("SHOP_MANAGER_REQUIRED"), true);
assert.equal(readFileSync("supabase/migrations/169_shop_manager_pin_empty.sql", "utf8").includes("begin;"), false);
assert.equal(readFileSync("scripts/verify-shop-pin.sql", "utf8").includes("SHOP_MANAGER_REQUIRED"), true);
assert.equal(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("creditToPostCentimes(sale.totalCentimes, parsedPayments)"), true);
assert.equal(readFileSync("scripts/verify-shop-pin.sql", "utf8").includes("SHOP_MANAGER_PIN"), false);
assert.equal(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("saleNeedsManagerPin({"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("setManagerPrompt(t(locale, \"lock.manager\"))"), true);
assert.equal(shopErrorKey("SHOP_PIN_LOCKED"), "lock.locked");
assert.equal(shopErrorKey("SHOP_MANAGER_PIN"), "lock.manager");
assert.equal(formatShopDateTime("2026-11-30T17:03:00.000Z", "fr"), "30/11/2026 18:03");
assert.equal(formatShopDateTime("2026-11-30T17:03:00.000Z", "ar"), "٣٠/١١/٢٠٢٦ ١٨:٠٣");
assert.equal(formatShopDateTime("2026-11-30T17:03:00.000Z", "fr"), formatShopDateTime("2026-11-30T17:03:00.000Z", "fr"));
assert.equal(readFileSync("packages/shop-core/src/time.ts", "utf8").includes("Intl.DateTimeFormat"), false);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("iso.slice(0, 10)"), false);
assert.equal(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("useShopLocalValue(() => readModifiers(organizationId), DEFAULT_MODIFIERS)"), true);
assert.equal(readFileSync("src/components/shop/till-local.ts", "utf8").includes("clientStoreReady ? read() : serverValue"), true);
assert.equal(vatSlices([{ taxRate: 20, totalCentimes: 12000 }, { taxRate: 10, totalCentimes: 1100 }], true).find((slice) => slice.rate === 10)?.taxCentimes, 100);
const photoPolicy = readFileSync("supabase/migrations/160_shop_product_image_write.sql", "utf8");
assert.equal(photoPolicy.includes("storage.foldername(objects.name)"), true);
assert.equal(photoPolicy.includes("storage.foldername(name)"), false);
assert.equal(photoPolicy.includes("storage.foldername(r.name)"), false);
assert.equal(photoPolicy.includes("gérant"), true);
assert.equal(photoPolicy.includes("'manager'"), true);
const storage = "https://abcd.supabase.co";
const photoPath = `organizations/${org}/${product}.jpg`;
const photoUrl = `${storage}/storage/v1/object/public/shop-product-images/${photoPath}`;
assert.equal(shopProductImageUrl({ supabaseUrl: storage, organizationId: org, productId: product, path: photoPath, storedUrl: "https://evil.example/photo.jpg" }), photoUrl);
assert.equal(shopProductImageUrl({ supabaseUrl: storage, organizationId: org, productId: product, storedUrl: photoUrl }), photoUrl);
assert.equal(shopProductImageUrl({ supabaseUrl: storage, organizationId: org, productId: product, storedUrl: "https://evil.example/storage/v1/object/public/shop-product-images/" + photoPath }), null);
assert.equal(shopProductImageUrl({ supabaseUrl: storage, organizationId: org, productId: product, path: `organizations/cccccccc-cccc-cccc-cccc-cccccccccccc/${product}.jpg` }), null);
assert.deepEqual(Object.keys(shopDictionaries.fr).sort(), Object.keys(shopDictionaries.ar).sort());

const saleTicket = {
  id: "sale-1",
  customerId: "client-1",
  pricesIncludeTax: true,
  lines: [{
    description: "Café",
    quantityMilli: 2000,
    totalCentimes: 2400,
    costCentimes: 800,
    direction: "out" as const,
    productId: "prod-cafe",
    variantId: "var-m",
    taxRate: 20,
    discountRate: 0,
    unit: "pièce",
    trackStock: true,
    unitPriceCentimes: 1200,
    sku: "CAF",
    barcode: "611",
  }],
  payments: [{ method: "card" as const, amountCentimes: 2400 }],
};
const fullRefund = buildShopRefund({ ticket: saleTicket, returns: [], quantitiesMilli: [2000] });
assert.equal(fullRefund.ok, true);
if (fullRefund.ok) {
  assert.equal(fullRefund.lines[0]?.productId, "prod-cafe");
  assert.equal(fullRefund.lines[0]?.variantId, "var-m");
  assert.equal(fullRefund.lines[0]?.taxRate, 20);
  assert.equal(fullRefund.lines[0]?.unit, "pièce");
  assert.equal(fullRefund.lines[0]?.trackStock, true);
  assert.equal(fullRefund.lines[0]?.quantityMilli, 2000);
  assert.equal(fullRefund.lines[0]?.unitPriceCentimes, 1200);
  assert.equal(fullRefund.lines[0]?.direction, "in");
  assert.equal(fullRefund.payments[0]?.method, "card");
  assert.equal(fullRefund.payments.reduce((sum, payment) => sum + payment.amountCentimes, 0), fullRefund.totalCentimes);
  assert.equal(fullRefund.customerId, "client-1");
  assert.notEqual(fullRefund.lines[0]?.taxRate, 0);
}
const storedReturn = {
  id: "return-1",
  parentTicketId: "sale-1",
  kind: "return",
  status: "paid",
  lines: fullRefund.ok ? fullRefund.lines.map(refundLineSource) : [],
};
assert.equal(ticketFullyRefunded({ id: saleTicket.id, lines: saleTicket.lines.map(refundLineSource) }, [storedReturn]), true);
const secondFull = buildShopRefund({ ticket: saleTicket, returns: [storedReturn], quantitiesMilli: [2000] });
assert.equal(secondFull.ok, false);
if (!secondFull.ok) assert.equal(secondFull.error, "refunded");
const partial = buildShopRefund({ ticket: saleTicket, returns: [], quantitiesMilli: [1000] });
assert.equal(partial.ok, true);
if (partial.ok) {
  assert.equal(partial.lines[0]?.quantityMilli, 1000);
  assert.equal(partial.payments[0]?.method, "card");
}
const partialStored = {
  id: "return-half",
  parentTicketId: "sale-1",
  kind: "return",
  status: "paid",
  lines: partial.ok ? partial.lines.map(refundLineSource) : [],
};
const rest = buildShopRefund({ ticket: saleTicket, returns: [partialStored], quantitiesMilli: [1000] });
assert.equal(rest.ok, true);
const tooMuch = buildShopRefund({ ticket: saleTicket, returns: [partialStored], quantitiesMilli: [2000] });
assert.equal(tooMuch.ok, false);
if (!tooMuch.ok) assert.equal(tooMuch.error, "over");
const creditSale = { ...saleTicket, payments: [{ method: "credit" as const, amountCentimes: 2400 }] };
const creditRefund = buildShopRefund({ ticket: creditSale, returns: [], quantitiesMilli: [2000] });
assert.equal(creditRefund.ok && creditRefund.payments[0]?.method === "credit", true);
const splitRefund = refundPayments([{ method: "card", amountCentimes: 3000 }, { method: "cash", amountCentimes: 2000 }], 2500);
assert.equal(splitRefund[0]?.method, "card");
assert.equal(splitRefund[1]?.method, "cash");
assert.equal(splitRefund.reduce((sum, payment) => sum + payment.amountCentimes, 0), 2500);
const rated = buildShopRefund({
  ticket: { ...saleTicket, ticketDiscountRate: 10, lines: [{ ...saleTicket.lines[0], totalCentimes: 2160 }] },
  returns: [],
  quantitiesMilli: [2000],
});
assert.equal(rated.ok && rated.totalCentimes, 2160);
assert.equal(rated.ok && rated.ticketDiscountRate, 10);
assert.equal(rated.ok && rated.payments[0]?.method, "card");
const fixedShare = buildShopRefund({
  ticket: { ...saleTicket, lines: [{ ...saleTicket.lines[0], totalCentimes: 2200 }] },
  returns: [],
  quantitiesMilli: [1000],
});
assert.equal(fixedShare.ok && fixedShare.ticketDiscountCentimes, 100);
assert.equal(fixedShare.ok && fixedShare.totalCentimes, 1100);
const exchangeBack = {
  id: "exchange-1",
  parentTicketId: "sale-1",
  kind: "exchange",
  status: "paid",
  lines: [refundLineSource({ ...saleTicket.lines[0], direction: "in", quantityMilli: 2000 })],
};
assert.equal(ticketFullyRefunded({ id: saleTicket.id, lines: saleTicket.lines.map(refundLineSource) }, [exchangeBack]), true);
assert.equal(refundTenderExcess([{ method: "card", amountCentimes: 2400 }], [], [{ method: "cash", amountCentimes: 2400 }]), true);
assert.equal(refundTenderExcess([{ method: "card", amountCentimes: 2400 }], [{ method: "card", amountCentimes: 1200 }], [{ method: "card", amountCentimes: 1200 }]), false);
assert.equal(shopErrorKey("SHOP_PARENT"), "receipt.parent");
assert.equal(shopErrorKey("SHOP_REFUND_LINE"), "receipt.line");
assert.equal(shopErrorKey("SHOP_REFUND_AMOUNT"), "receipt.amount");
assert.equal(shopErrorKey("SHOP_REFUND_TENDER"), "receipt.tender");
const refundSql = readFileSync("supabase/migrations/173_shop_refund_guard.sql", "utf8");
assert.equal(refundSql.includes("SHOP_ALREADY_REFUNDED"), true);
assert.equal(refundSql.includes("SHOP_PARENT"), true);
assert.equal(refundSql.includes("SHOP_REFUND_LINE"), true);
assert.equal(refundSql.includes("SHOP_REFUND_AMOUNT"), true);
assert.equal(refundSql.includes("SHOP_REFUND_TENDER"), true);
assert.equal(refundSql.includes("perform 1 from public.shop_tickets where id = v_parent and organization_id = v_org for update;"), true);
assert.equal(refundSql.includes("app_private.shop_refund_exceeds"), true);
assert.equal(refundSql.includes("set search_path = ''"), true);
assert.equal(refundSql.includes("begin;"), false);
const guardSql = refundSql.slice(refundSql.indexOf("function app_private.shop_refund_exceeds"), refundSql.indexOf("function public.shop_save_ticket"));
assert.equal(guardSql.includes("stable"), true);
assert.equal(guardSql.includes("for update"), false);
assert.equal(guardSql.includes("child.kind"), false);
assert.equal(guardSql.includes("returned.direction = 'in'"), true);
assert.equal(guardSql.includes("v_parent.kind = 'return'"), true);
const saveSql = refundSql.slice(refundSql.indexOf("function public.shop_save_ticket"));
const pinAt = saveSql.indexOf("if v_kind = 'return' then");
const lockAt = saveSql.indexOf("perform 1 from public.shop_tickets where id = v_parent and organization_id = v_org for update;");
const checkAt = saveSql.indexOf("shop_refund_exceeds");
assert.equal(pinAt >= 0 && lockAt > pinAt && checkAt > lockAt, true);
assert.equal(readFileSync("supabase/migrations/172_shop_sample_near_duplicates.sql", "utf8").includes("set search_path = ''"), false);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("taxRate: 0"), false);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes("buildShopRefund"), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes('!imageUrl.startsWith("/shop/starters/")'), false);
assert.equal(readFileSync("public/boutique/manifest.webmanifest", "utf8").includes("#2454d8"), true);
assert.equal(readFileSync("public/manifest.webmanifest", "utf8").includes("#2454d8"), true);
assert.equal(readFileSync("public/shop/manifest.webmanifest", "utf8").includes("felexiaerp-mark.png"), true);
assert.equal(readFileSync("public/boutique/sw.js", "utf8").includes("install"), true);
assert.equal(readFileSync("public/shop/sw.js", "utf8").includes("install"), true);
assert.equal(readFileSync("public/sw.js", "utf8").includes('addEventListener("fetch"'), false);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes('t(locale, "receipt.pin")'), true);
assert.equal(readFileSync("src/components/shop/shop-screens.tsx", "utf8").includes('t(locale, "receipt.refund")'), true);

console.log("Felexia Shop : prix, crédit, clôture, import, file hors ligne, ESC/POS et FR/AR vérifiés.");
