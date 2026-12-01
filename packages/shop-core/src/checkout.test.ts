import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatCentimes } from "./money";
import { isRtl, t } from "./i18n";
import {
  authSessionStore,
  barcodeLookupFilter,
  canSubmitSale,
  catalogRange,
  catalogSearchFilter,
  createSaleClientKey,
  mergeCatalog,
  newQuickProduct,
  saleStateAfterAttempt,
  shopErrorCode,
  shopRuntimeMode,
  SHOP_CATALOG_PAGE_SIZE,
  SHOP_CATALOG_TARGET,
  type SaleCartState,
} from "./checkout";
import type { ShopLineDraft } from "./pricing";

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

const app = readFileSync("apps/mobile/App.tsx", "utf8");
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

console.log(`shop mobile checkout: ${assertions} assertions`);
