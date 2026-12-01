import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  SHOP_PRESETS,
  SHOP_PRESET_IDS,
  SHOP_VAT_CODES,
  foldShopName,
  parseShopPresetProfile,
  planShopPreset,
  shopLineDetail,
  shopPresetById,
  shopPresetCatalog,
  shopPresetIdOf,
  presetWidthOverride,
  shopStarterImageUrl,
  shopTillFeatures,
  withShopDetail,
} from "../packages/shop-core/src/presets";
import { shopProductImageUrl } from "../packages/shop-core/src/catalog";

const sql = readFileSync("supabase/migrations/170_shop_presets.sql", "utf8");
assert.equal(sql.includes("create or replace function public.shop_apply_preset(p_org uuid, p_preset text, p_with_samples boolean)"), true);
assert.equal(sql.includes("security definer"), true);
assert.equal(sql.includes("set search_path = public, app_private"), true);
assert.equal(sql.includes("app_private.is_org_member(p_org)"), true);
assert.equal(sql.includes("app_private.shop_can_manage_tables(p_org)"), true);
assert.equal(sql.includes("app_private.shop_actor(p_org)"), true);
assert.equal(sql.includes("is_operator_org_member"), true);
assert.equal(sql.includes("preset_profile jsonb"), true);
assert.equal(sql.includes("shop_variant"), true);
assert.equal(/delete\s+from\s+public\.(products|product_categories|shop_tables|shop_settings)/i.test(sql), false);
assert.equal(sql.includes("begin;"), false);
assert.equal(sql.includes("Prix indicatif, à modifier."), true);

assert.equal(SHOP_PRESET_IDS.length, 13);
assert.equal(new Set(SHOP_PRESETS.map((preset) => preset.id)).size, 13);
for (const id of SHOP_PRESET_IDS) assert.equal(sql.includes(`"${id}"`), true);

for (const preset of SHOP_PRESETS) {
  assert.equal(preset.labelFr.length > 0 && preset.labelAr.length > 0, true);
  assert.equal(preset.payments.includes("cash"), true);
  assert.equal(preset.ticketWidth === 58 || preset.ticketWidth === 80, true);
  assert.equal(preset.samples.length >= 6 && preset.samples.length <= 12, true, preset.id);
  assert.equal(preset.categories.length >= 2, true, preset.id);
  assert.equal(existsSync(`public${preset.image}`), true, preset.image);
  const names = new Set<string>();
  for (const sample of preset.samples) {
    assert.equal(names.has(foldShopName(sample.name)), false, `${preset.id} ${sample.name}`);
    names.add(foldShopName(sample.name));
    assert.equal((SHOP_VAT_CODES as readonly string[]).includes(sample.vat), true);
    assert.equal(sample.price > 0, true);
    assert.equal(sample.image.startsWith(`/shop/starters/${preset.id}/`), true);
    assert.equal(existsSync(`public${sample.image}`), true, sample.image);
    assert.equal(preset.categories.some((category) => category.name === sample.category), true, sample.name);
  }
  for (const category of preset.categories) {
    assert.equal((SHOP_VAT_CODES as readonly string[]).includes(category.vat), true);
    assert.equal(category.icon.length > 0, true);
  }
}

const grocery = shopPresetById("grocery");
const cafe = shopPresetById("cafe");
const hotel = shopPresetById("hotel");
const clothing = shopPresetById("clothing");
const phone = shopPresetById("phone");
const para = shopPresetById("parapharmacy");
const cosmetics = shopPresetById("cosmetics");
assert.ok(grocery && cafe && hotel && clothing && phone && para && cosmetics);
assert.deepEqual(grocery.modules.includes("credit") && grocery.modules.includes("weight") && grocery.modules.includes("packs") && grocery.modules.includes("barcode"), true);
assert.equal(shopPresetById("superette")?.modules.includes("packs"), true);
assert.equal(cafe.modules.includes("tables") && cafe.modules.includes("kitchen") && cafe.tips, true);
assert.equal(shopPresetById("restaurant")?.tips, true);
assert.equal(shopPresetById("bar")?.modules.includes("tables"), true);
assert.equal(hotel.modules.includes("rooms"), true);
assert.deepEqual(hotel.tables.map((table) => table.name), ["Chambre 1", "Chambre 2", "Chambre 3", "Chambre 4"]);
assert.equal(hotel.categories.some((category) => category.name === "Chambres"), true);
assert.equal(clothing.fields.variant, true);
assert.equal(phone.fields.serial, true);
assert.equal(para.fields.expiry && cosmetics.fields.expiry, true);
assert.equal(cafe.fields.barcode, false);
assert.equal(shopPresetIdOf("snack"), "restaurant");
assert.equal(shopPresetById("snack")?.id, "restaurant");
assert.equal(shopPresetById("unknown"), null);

const empty = { categories: [], products: [], tables: [] };
const first = planShopPreset("cafe", empty, true);
assert.ok(first);
assert.equal(first.categoriesToAdd.length, cafe.categories.length);
assert.equal(first.samplesToAdd.length, cafe.samples.length);
assert.equal(first.tablesToAdd.length, cafe.tables.length);
const again = planShopPreset("cafe", {
  categories: cafe.categories.map((category) => category.name),
  products: cafe.samples.map((sample) => sample.name.toUpperCase()),
  tables: cafe.tables,
}, true);
assert.ok(again);
assert.deepEqual(again.categoriesToAdd, []);
assert.deepEqual(again.samplesToAdd, []);
assert.deepEqual(again.tablesToAdd, []);
assert.equal(planShopPreset("grocery", empty, false)?.samplesToAdd.length, 0);
assert.equal(foldShopName("Riz 1kg"), foldShopName("Riz 1 kg"));
assert.equal(foldShopName("Œuf"), foldShopName("Œufs"));
assert.equal(foldShopName("Café"), foldShopName("cafe"));
assert.equal(foldShopName("Eau 1,5 L"), foldShopName("Eau 1.5L"));
const near = planShopPreset("grocery", { categories: ["épicerie"], products: ["Riz 1kg", "Œuf"], tables: [] }, true);
assert.ok(near);
assert.equal(near.categoriesToAdd.some((category) => foldShopName(category.name) === foldShopName("Épicerie")), false);
assert.equal(near.samplesToAdd.some((sample) => sample.name === "Riz 1 kg" || sample.name === "Œufs"), false);
assert.equal(planShopPreset("nope", empty, true), null);
assert.equal(planShopPreset("hotel", empty, false)?.tablesToAdd.some((table) => table.zone !== "salle"), false);

const catalog = shopPresetCatalog();
assert.equal(Object.keys(catalog).length, 13);
assert.equal(catalog.hotel.tables[0]?.name, "Chambre 1");
assert.equal(sql.includes("Chambre 1"), true);
assert.equal(sql.includes(cafe.samples[0]?.name ?? "missing"), true);

assert.equal(shopProductImageUrl({ supabaseUrl: "https://example.supabase.co", path: "/shop/starters/cafe/cafe-express.svg", storedUrl: "https://evil.example/photo.jpg" }), "/shop/starters/cafe/cafe-express.svg");
assert.equal(shopProductImageUrl({ supabaseUrl: "https://example.supabase.co", storedUrl: "/shop/starters/grocery.svg" }), "/shop/starters/grocery.svg");
assert.equal(shopStarterImageUrl("/shop/starters/cafe/cafe-express.svg"), "/shop/starters/cafe/cafe-express.svg");
assert.equal(shopStarterImageUrl("/shop/starters/cafe/cafe-express.webp"), "/shop/starters/cafe/cafe-express.webp");
assert.equal(shopStarterImageUrl("https://evil.example/shop/starters/cafe.svg"), null);
assert.equal(shopStarterImageUrl("/shop/starters/../secret.svg"), null);
assert.equal(shopStarterImageUrl("//evil.example/shop/starters/a.svg"), null);
assert.equal(shopStarterImageUrl("/shop/starters/cafe.svg?x=1"), "/shop/starters/cafe.svg");

assert.equal(withShopDetail("T-shirt", "M"), "T-shirt · M");
assert.equal(withShopDetail("T-shirt · M", "M"), "T-shirt · M");
assert.equal(shopLineDetail({ serial: " 356789 ", lot: "" }), "356789");
assert.equal(shopTillFeatures(null).barcode && shopTillFeatures(null).floor && shopTillFeatures(null).payments.length === 5, true);
assert.equal(shopTillFeatures(first.profile).barcode, false);
assert.equal(shopTillFeatures(first.profile).kitchen, true);
assert.equal(shopTillFeatures(planShopPreset("grocery", empty, false)?.profile ?? null).payments.includes("credit"), true);
assert.equal(parseShopPresetProfile({ id: "snack", modules: ["tables"], payments: ["cash"], ticketWidth: 58, tips: true })?.id, "restaurant");
assert.equal(parseShopPresetProfile(null), null);
assert.equal(parseShopPresetProfile({ id: "not-a-shop" }), null);

const fixes = readFileSync("supabase/migrations/171_shop_presets_fixes.sql", "utf8");
const applied = readFileSync("supabase/migrations/170_shop_presets.sql", "utf8");
assert.equal(applied.includes("ticket_width_mm = excluded.ticket_width_mm"), true);
assert.equal(fixes.includes("ticket_width_mm = excluded.ticket_width_mm"), false);
assert.equal(fixes.includes("ticket_width_mm is written only on the first insert"), true);
assert.equal(fixes.includes("business_type = excluded.business_type"), true);
assert.equal(fixes.includes("category.archived_at is null"), true);
assert.equal(fixes.includes("category.status = 'active'"), true);
assert.equal(fixes.includes("category.is_active"), true);
assert.equal(fixes.includes("unit.archived_at is null"), true);
assert.equal(fixes.includes("unit.status = 'active'"), true);
assert.equal(fixes.includes("unit.is_active"), true);
const types = ["grocery", "superette", "cafe", "restaurant", "bar", "snack", "hotel", "bakery", "clothing", "cosmetics", "hardware", "phone", "parapharmacy", "other"];
const saveType = fixes.slice(fixes.indexOf("function public.shop_save_business_type"));
assert.equal(types.every((type) => saveType.includes(`'${type}'`)), true);
assert.equal(fixes.includes('"vat":"VAT_0"'), true);
assert.equal(readFileSync("src/lib/shop/actions.ts", "utf8").includes("shop_save_business_type"), false);
assert.equal(presetWidthOverride(80, 58, 80), null);
assert.equal(presetWidthOverride(80, 58, 58), 58);
assert.equal(presetWidthOverride(null, 58, 58), null);
assert.equal(presetWidthOverride(null, 58, 80), 80);
const nearSql = readFileSync("supabase/migrations/172_shop_sample_near_duplicates.sql", "utf8");
assert.equal(nearSql.includes("app_private.shop_fold_product_name"), true);
assert.equal(nearSql.includes("shop_fold_product_name(name) = app_private.shop_fold_product_name(v_name)"), true);
assert.equal(nearSql.includes("begin;"), false);

console.log(`shop presets ok (${SHOP_PRESETS.reduce((sum, preset) => sum + preset.samples.length, 0)} samples)`);
