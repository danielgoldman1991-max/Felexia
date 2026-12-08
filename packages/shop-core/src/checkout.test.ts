import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatCentimes } from "./money";
import { isRtl, t } from "./i18n";
import {
  authSessionStore,
  readProductRpc,
  readRefundRpc,
  readShopAccess,
  readTicketRpc,
  shopRpcNotice,
  barcodeLookupFilter,
  canSubmitSale,
  catalogRange,
  catalogSearchFilter,
  createSaleClientKey,
  isUuid,
  randomUuid,
  mergeCatalog,
  newQuickProduct,
  saleStateAfterAttempt,
  shopErrorCode,
  shopRuntimeMode,
  SHOP_CATALOG_PAGE_SIZE,
  SHOP_CATALOG_TARGET,
  type SaleCartState,
} from "./checkout";
import { staffSessionNeedsManagerPin } from "./access";
import type { ShopLineDraft } from "./pricing";
import { shopDayClose } from "./reports";
import type { ReportTicket } from "./reports";

const line: ShopLineDraft = {
  key: "line-1",
  productId: "11111111-1111-4111-8111-111111111111",
  variantId: null,
  description: "Café grain",
  sku: null,
  barcode: "6111234567890",
  unit: null,
  quantityMilli: 1000,
  unitPriceCentimes: 9000,
  discountRate: 0,
  taxRate: 20,
  direction: "out",
  trackStock: true,
};

let assertions = 0;
function same(actual: unknown, expected: unknown, message: string) {
  assert.deepEqual(actual, expected, message);
  assertions += 1;
}

same(shopRuntimeMode({ dev: false, configured: false }), "config-error", "A production build without Supabase does not open the sample till");
same(shopRuntimeMode({ dev: true, configured: false }), "demo", "The sample till exists only in development");
same(shopRuntimeMode({ dev: false, configured: true }), "live", "A configured release uses the company catalogue");
same(shopRuntimeMode({ dev: true, configured: true }), "live", "Development with Supabase is not the sample till");

same(authSessionStore(400), "secure", "A short session value fits in the secure store");
same(authSessionStore(1801), "async", "A Supabase session above 1800 bytes uses AsyncStorage");

same(isUuid(randomUuid(() => 0)), true, "A client key can be built without global crypto");
same(createSaleClientKey(() => "22222222-2222-4222-8222-222222222222"), "22222222-2222-4222-8222-222222222222", "The client key is a UUID");
assert.throws(() => createSaleClientKey(() => "not-a-uuid"), /SHOP_CLIENT_KEY/);
assertions += 1;

const cart: SaleCartState = { lines: [line], clientKey: "33333333-3333-4333-8333-333333333333" };
const kept = saleStateAfterAttempt(cart, { ok: false }, "44444444-4444-4444-8444-444444444444");
same(kept.clientKey, cart.clientKey, "A failed sale keeps the idempotent client key");
same(kept.lines, cart.lines, "A failed sale keeps the cart");
const cleared = saleStateAfterAttempt(kept, { ok: true }, "44444444-4444-4444-8444-444444444444");
same(cleared.lines, [], "A successful sale clears the cart");
same(cleared.clientKey, "44444444-4444-4444-8444-444444444444", "The next sale receives a new client key");
same(canSubmitSale([]), false, "An empty cart cannot be sold");
same(canSubmitSale([line]), true, "A line can be sold");

const created = newQuickProduct({ name: "  Huile  ", barcode: "6111234567890", priceCentimes: 1800 }, () => "55555555-5555-4555-8555-555555555555");
same(created.id, "55555555-5555-4555-8555-555555555555", "A quick product uses a UUID");
same(created.id === created.barcode, false, "A barcode is never stored as the product id");
same(created.name, "Huile", "The name is trimmed");
assert.throws(() => newQuickProduct({ name: "Huile", barcode: "6111234567890", priceCentimes: 100, id: "6111234567890" }), /SHOP_PRODUCT_ID/);
assertions += 1;
assert.throws(() => newQuickProduct({ name: "Huile", barcode: "6111234567890", priceCentimes: 100, id: "55555555-5555-4555-8555-555555555555".replace("55555555-5555-4555-8555-555555555555", "6111234567890") }), /SHOP_PRODUCT_ID/);
assertions += 1;

same(SHOP_CATALOG_TARGET >= 300, true, "The phone catalogue reaches the web depth");
same(catalogRange(0), { from: 0, to: SHOP_CATALOG_PAGE_SIZE - 1 }, "The first page starts at zero");
same(catalogRange(1), { from: 60, to: 119 }, "The second page continues after 60 rows");
same(catalogSearchFilter("  "), null, "A blank search is not a filter");
same(catalogSearchFilter("café, or(id.eq.1)"), `name.ilike."%café orid.eq.1%",sku.ilike."%café orid.eq.1%",barcode.ilike."%café orid.eq.1%"`, "Search punctuation cannot add a filter clause");
same(barcodeLookupFilter("6111234567890"), `barcode.eq."6111234567890",sku.eq."6111234567890"`, "An unknown scan looks up the barcode and the sku");
same(mergeCatalog([{ id: "a", name: "old" }], [{ id: "a", name: "new" }, { id: "b", name: "b" }]), [{ id: "a", name: "new" }, { id: "b", name: "b" }], "A later page replaces the same product");

const ticketId = "66666666-6666-4666-8666-666666666666";
const saved = readTicketRpc({ data: { ticketId, replayed: false } });
same(saved, { ok: true, ticketId, replayed: false }, "A ticket id without an error field is a saved sale");
const pin = readTicketRpc({ data: { error: "SHOP_MANAGER_REQUIRED" } });
same(pin, { ok: false, code: "SHOP_MANAGER_REQUIRED" }, "A manager PIN refusal is a failure even though PostgREST did not raise");
const keptPin = saleStateAfterAttempt(cart, pin, "44444444-4444-4444-8444-444444444444");
same(keptPin.clientKey, cart.clientKey, "A PIN refusal keeps the client key");
same(keptPin.lines, cart.lines, "A PIN refusal keeps the cart");
same(readTicketRpc({ data: { error: "SHOP_CREDIT_LIMIT", ticketId } }).ok, false, "An error field wins over a ticket id");
same(readTicketRpc({ data: { number: "CS-1" } }), { ok: false, code: "SHOP_TICKET" }, "A body without a ticket id is a failure");
same(readTicketRpc({ transportError: "SHOP_DISABLED", data: { ticketId } }).ok, false, "A transport error is a failure");
same(readRefundRpc({ data: { error: "SHOP_REFUND_AMOUNT" } }).ok, false, "A refund guard returned as data is a failure");
same(readRefundRpc({ data: { error: "SHOP_REFUND_TENDER" } }).ok, false, "A refund tender mismatch is a failure");
same(readRefundRpc({ data: { error: "SHOP_PARENT" } }).ok, false, "A missing parent ticket is a failure");
same(readRefundRpc({ data: { error: "SHOP_REFUND_LINE" } }).ok, false, "A refund line mismatch is a failure");
same(readRefundRpc({ data: { error: "SHOP_ALREADY_REFUNDED" } }).ok, false, "An already refunded ticket is a failure");
same(readRefundRpc({ data: { ticketId, replayed: true } }), { ok: true, ticketId, replayed: true }, "A refund with a ticket id is saved");
same(staffSessionNeedsManagerPin("cashier"), true, "A cashier session needs a manager PIN");
same(staffSessionNeedsManagerPin("server"), true, "A server session needs a manager PIN");
same(staffSessionNeedsManagerPin("manager"), false, "A manager session does not need another PIN");
same(staffSessionNeedsManagerPin(null), false, "No staff session is the signed-in owner and needs no PIN");
same(staffSessionNeedsManagerPin(""), false, "A cleared staff session needs no PIN");
const productId = "77777777-7777-4777-8777-777777777777";
same(readProductRpc({ data: productId }), { ok: true, id: productId }, "A quick create returns the new UUID");
same(readProductRpc({ data: { id: productId } }), { ok: true, id: productId }, "A quick create can return the UUID in an object");
same(readProductRpc({ data: { error: "SHOP_PAYLOAD" } }).ok, false, "A quick create error field is a failure");
same(readProductRpc({ data: { id: "6111234567890" } }).ok, false, "A quick create without a UUID is a failure");
same(shopRpcNotice("fr", "SHOP_MANAGER_REQUIRED").includes("Le gérant doit confirmer cette opération."), true, "The manager PIN banner is French");
same(shopRpcNotice("ar", "SHOP_MANAGER_REQUIRED").includes("يجب أن يؤكد المسير هذه العملية."), true, "The manager PIN banner is Arabic");
same(shopRpcNotice("fr", "SHOP_PIN_INVALID:2").includes("Code incorrect."), true, "A wrong PIN is French");
same(shopRpcNotice("fr", "SHOP_PIN_INVALID:2").includes("2"), true, "A wrong PIN keeps the remaining attempts");
same(shopRpcNotice("fr", "SHOP_CREDIT_LIMIT").includes("Plafond de crédit dépassé"), true, "The credit limit banner is French");
same(shopRpcNotice("ar", "SHOP_CREDIT_LIMIT").includes("تم تجاوز سقف الدين"), true, "The credit limit banner is Arabic");
same(shopRpcNotice("fr", "SHOP_DISABLED"), "Felexia Shop bientôt disponible", "A closed company banner stays the availability sentence");
same(shopRpcNotice("fr", "SHOP_REFUND_AMOUNT").includes("Le montant dépasse ce qui reste à rembourser."), true, "A refund amount refusal is French");
same(shopRpcNotice("fr", "SHOP_REFUND_TENDER").includes("Le remboursement doit reprendre le même mode de paiement."), true, "A refund tender refusal is French");
same(shopRpcNotice("fr", "SHOP_STOCK_SHORT").includes("Stock insuffisant"), true, "A stock refusal is French");
const refused = saleStateAfterAttempt(cart, readTicketRpc({ data: { error: "SHOP_CREDIT_LIMIT" } }), "44444444-4444-4444-8444-444444444444");
same(refused.lines.length, 1, "A credit-limit payload does not clear the cart");
same(refused.clientKey, cart.clientKey, "A credit-limit payload keeps the idempotent key");

const org = "4b98f2cb-5277-4660-b661-e627e2d1ebb4";
same(readShopAccess({ data: { enabled: true, organizationId: org } }), { state: "open", organizationId: org }, "A confirmed company opens the till");
same(readShopAccess({ data: { enabled: false, organizationId: org } }), { state: "disabled", organizationId: org }, "A disabled company stays on the closed screen");
same(readShopAccess({ transportError: "SHOP_DISABLED" }), { state: "disabled", organizationId: null }, "SHOP_DISABLED does not open the till");
const blocked = readShopAccess({ transportError: "network down" });
same(blocked, { state: "blocked", code: "network down" }, "A non-SHOP_DISABLED access error keeps the till closed");
same(blocked.state === "open", false, "That error is not treated as access");
same(readShopAccess({ data: { error: "SHOP_MEMBERSHIP_REQUIRED" } }).state, "blocked", "A membership error can be retried and does not open the till");
same(readShopAccess({ data: null }).state, "blocked", "A missing access payload does not open the till");

same(shopErrorCode("SHOP_DISABLED"), "disabled", "The server gate is a known error");
same(shopErrorCode("Invalid login credentials"), "auth", "A rejected password is a login error");
same(shopErrorCode("duplicate key"), "sale", "Any other database error stays on the sale");
same(formatCentimes(1250, "fr"), "12,50 DH", "Prices use a comma and DH");
same(formatCentimes(9000, "fr"), "90,00 DH", "Whole dirhams keep two decimals");
same(t("fr", "shop.disabled"), "Felexia Shop bientôt disponible", "A closed company sees the French availability message");
same(t("fr", "sale.notFound"), "Produit introuvable", "An unknown barcode says the product was not found");
same(t("ar", "shop.disabled").includes("قريباً"), true, "The availability message has an Arabic translation");
same(t("ar", "sale.notFound").length > 0, true, "The missing-product message has an Arabic translation");
same(isRtl("ar"), true, "Arabic lays out from the right");
same(isRtl("fr"), false, "French lays out from the left");

const migration = readFileSync("supabase/migrations/176_shop_rpc_enabled_gate.sql", "utf8");
for (const needle of [
  "SHOP_DISABLED",
  "4b98f2cb-5277-4660-b661-e627e2d1ebb4",
  "shop_is_enabled",
  "public_enabled",
  "shop_addon",
  "product",
  "gen_random_uuid",
  "shop_get_access",
  "shop_quick_create_product",
  "revoke all on function public.shop_get_access() from public, anon",
]) {
  same(migration.includes(needle), true, `Migration 176 contains ${needle}`);
}
same(migration.includes("id: unknownCode"), false, "The migration does not store a barcode as an id");
same(migration.includes("set search_path = ''"), false, "Migration 176 stays as applied in production");
const followUp = readFileSync("supabase/migrations/177_shop_rollout_rls.sql", "utf8");
same(followUp.includes("enable row level security"), true, "Migration 177 enables RLS");
same(followUp.includes("app_private.shop_rollout"), true, "Migration 177 covers the rollout table");
same(followUp.includes("app_private.shop_allowed_organizations"), true, "Migration 177 covers the allowlist");
same(followUp.includes("set search_path = ''"), true, "Migration 177 pins an empty search_path");

const app = readFileSync("apps/mobile/App.tsx", "utf8");
same(app.includes("readShopAccess"), true, "The till reads shop_get_access before opening");
same(app.includes("access-retry"), true, "A failed access check offers a retry");
same(app.includes("readTicketRpc"), true, "The till reads the ticket body before clearing the cart");
same(app.includes("readRefundRpc"), true, "A refund reads the ticket body");
same(app.includes("staffSessionNeedsManagerPin"), true, "A cashier or server session asks for the manager PIN");
same(app.includes("showTill && !staffLocked ?"), true, "A locked till hides Tickets, Produits, Clôture and Paramètres");
same(app.includes("(staffLocked || staffSessionNeedsManagerPin(staff?.role))"), true, "A refund while the till is locked still asks for a manager PIN");
const activity = readFileSync("apps/mobile/src/activity.ts", "utf8");
same(activity.includes("shop_set_till_lock"), true, "Locking calls shop_set_till_lock");
same(activity.includes("p_locked: true"), true, "Locking sends true and does not clear the lock itself");
same(activity.includes("shop_unlock_till"), true, "Unlocking goes through shop_unlock_till with the staff PIN");
same(activity.includes("shop_get_till_lock"), true, "Startup reads the till lock from the server");
same(activity.includes("shop_set_staff_session"), true, "Signing out can still clear the staff session");
same(app.includes("setTillStaffSession(null)") && !app.slice(app.indexOf("async function closeStaff"), app.indexOf("async function openStaff")).includes("setTillStaffSession"), true, "Locking keeps the staff session");
same(readFileSync("apps/mobile/src/activity.ts", "utf8").includes("organization_members"), false, "The till does not read organization_members.role");
const menu = readFileSync("apps/mobile/src/places.tsx", "utf8");
same(menu.includes('id: "tickets"') && menu.includes("testID={`tab-${item.id}`}"), true, "Tickets is in the menu");
same(menu.includes('id: "products"'), true, "Produits is in the menu");
same(menu.includes('id: "close"'), true, "Clôture is in the menu");
same(menu.includes('id: "settings"'), true, "Paramètres is in the menu");
same(menu.includes("nav.tickets") && menu.includes("nav.products") && menu.includes("nav.close") && menu.includes("nav.settings"), true, "The four screens use the shared labels");
const closed = shopDayClose([], "2026-12-08", null);
same(closed.salesCentimes, 0, "An empty day has no sales");
same(closed.openingCentimes, null, "A day without a session has no opening float");
const sold: ReportTicket = {
  id: "33333333-3333-4333-8333-333333333333",
  number: null,
  at: "2026-12-08T12:00:00",
  status: "paid",
  kind: "sale",
  totalCentimes: 1000,
  taxCentimes: 167,
  sessionId: "44444444-4444-4444-8444-444444444444",
  lines: [],
  payments: [{ method: "cash", amountCentimes: 1000 }],
};
const withSession = shopDayClose([sold], "2026-12-08", { id: sold.sessionId!, openingCentimes: 500 });
same(withSession.salesCentimes, 1000, "The Z summary counts today's sale");
same(withSession.expectedCentimes, 1500, "Expected cash is the opening float plus cash sales");
same(app.includes("readProductRpc"), true, "Quick create reads an error field in the body");
const supabase = readFileSync("apps/mobile/src/supabase.ts", "utf8");
for (const needle of ["FlatList", "ScrollView", "saleStateAfterAttempt", "__DEV__", "shop.disabled", "auth.logout"]) {
  same(app.includes(needle), true, `The till contains ${needle}`);
}
same(app.includes("id: unknownCode"), false, "An unknown barcode is not used as the product id");
same(/setLines\(\[\]\)/.test(app), false, "The till does not clear the cart unconditionally");
same(supabase.includes("persistSession: true"), true, "The Supabase session is persisted");
same(supabase.includes("AsyncStorage"), true, "Long sessions use AsyncStorage");
same(supabase.includes("SecureStore"), true, "Short sessions use the secure store");

const eas = readFileSync("apps/mobile/eas.json", "utf8");
for (const profile of ["development", "preview", "production"]) same(eas.includes(`"${profile}"`), true, `EAS has a ${profile} profile`);
same(eas.includes("\"apk\""), true, "The preview profile builds an APK");
same(eas.includes("\"appVersionSource\": \"local\""), true, "EAS reads the app version from the project");
const workflow = readFileSync(".github/workflows/shop-mobile.yml", "utf8");
same(workflow.includes("assembleDebug"), true, "The debug APK job stays");
same(workflow.includes("android-smoke.sh"), true, "The debug job still runs the Maestro script");
const smoke = readFileSync("apps/mobile/scripts/android-smoke.sh", "utf8");
same(smoke.includes("maestro test"), true, "The Maestro smoke test stays");
same(workflow.includes("assembleRelease"), true, "A release-variant APK is built");
same(workflow.includes("felexia-shop-preview-release.apk"), true, "The release artifact has the preview name");
same(workflow.includes("https://ljpeidkggogwafyvqcrz.supabase.co"), true, "The release APK points at the Felexia Supabase project");
same(workflow.includes("NODE_ENV: production"), true, "The release bundle is built with NODE_ENV=production");
same(workflow.includes("service_role"), false, "The release job does not use the service role key");
same(workflow.includes("sb_publishable_"), true, "The release job uses the public publishable key");
const manifest = readFileSync("apps/mobile/app.json", "utf8");
const requestedPermissions = manifest.slice(0, manifest.indexOf("blockedPermissions"));
same(manifest.includes("RECORD_AUDIO"), true, "The microphone permission is named so it can be blocked");
same(requestedPermissions.includes("RECORD_AUDIO"), false, "The microphone is not requested");
same(requestedPermissions.includes("BLUETOOTH"), false, "Bluetooth is not requested");
same(manifest.includes("allowBackup"), true, "Android backup is set");
same(manifest.includes("\"allowBackup\": false"), true, "Android backup stays off");
same(manifest.includes("#2454d8"), true, "The splash uses Felexia blue");
same(manifest.includes("felexia.pro"), true, "Universal links use felexia.pro");
same(manifest.includes("/shop"), true, "Universal links open /shop");
same(manifest.includes("\"version\": \"0.1.0\""), true, "The app version stays 0.1.0");
same(manifest.includes("\"versionCode\": 1"), true, "Android versionCode is set");
same(manifest.includes("\"buildNumber\": \"1\""), true, "iOS buildNumber is set");
const frenchLocale = readFileSync("apps/mobile/locales/fr.json", "utf8");
const arabicLocale = readFileSync("apps/mobile/locales/ar.json", "utf8");
same(frenchLocale.includes("expo_camera_permission"), true, "French Android camera permission text is in the locale file");
same(arabicLocale.includes("expo_camera_permission"), true, "Arabic Android camera permission text is in the locale file");
same(frenchLocale.includes("NSCameraUsageDescription"), true, "French iOS camera permission text stays");
same(arabicLocale.includes("NSCameraUsageDescription"), true, "Arabic iOS camera permission text stays");

console.log(`shop mobile checkout: ${assertions} assertions`);
