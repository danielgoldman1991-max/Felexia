// Felexia Shop stays hidden unless the company is allowlisted or SHOP_PUBLIC=1.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getVisibleNavigationSections } from "../src/components/layout/navigation-model";
import { isCashierPathAllowed, isOperatorShopPath } from "@shop/core";
import { getLaunchDestination, isLaunchPathAvailable } from "../src/lib/launch-profile";
import { isOperatorPathAllowed } from "../src/lib/auth/operator-access";
import { shopSurfaceHref } from "../src/lib/shop/surface-path";
import {
  DEFAULT_SHOP_ALLOWED_ORG_ID,
  isShopEnabled,
  isShopErpModuleEnabled,
  isShopOnlyProduct,
  isShopPublic,
  shopAccessDecision,
  shopAllowedOrganizationIds,
  shopCompanyMustLeaveErp,
  shopOnlyDestination,
  type ShopVisibilityEnv,
} from "../src/lib/feature-flags/shop";

const ATLAS = DEFAULT_SHOP_ALLOWED_ORG_ID;
const OTHER = "11111111-1111-4111-8111-111111111111";
const SECOND = "22222222-2222-4222-8222-222222222222";
const closed: ShopVisibilityEnv = {};
const listed: ShopVisibilityEnv = { SHOP_ALLOWED_ORG_IDS: ` ${SECOND.toUpperCase()} , ${OTHER} ` };
const opened: ShopVisibilityEnv = { SHOP_PUBLIC: "1", SHOP_ALLOWED_ORG_IDS: OTHER };
const fixture: ShopVisibilityEnv = { SHOP_PRINT_FIXTURE: "1" };

let assertions = 0;
function same(actual: unknown, expected: unknown, message: string) {
  assert.equal(actual, expected, message);
  assertions += 1;
}

same(ATLAS, "4b98f2cb-5277-4660-b661-e627e2d1ebb4", "Pilot company is ATLAS DISTRIBUTION");
same(shopAllowedOrganizationIds(closed)[0], ATLAS, "Unset allowlist keeps the pilot company");
same(shopAllowedOrganizationIds({ SHOP_ALLOWED_ORG_IDS: "   " })[0], ATLAS, "Blank allowlist keeps the pilot company");
assert.deepEqual(shopAllowedOrganizationIds(listed), [SECOND, OTHER]);
assertions += 1;
assert.deepEqual(shopAllowedOrganizationIds({ SHOP_ALLOWED_ORG_IDS: "none, not-a-uuid" }), []);
assertions += 1;

same(isShopEnabled(ATLAS, closed), true, "Pilot company can open the shop");
same(isShopEnabled({ organizationId: ATLAS.toUpperCase(), userId: "user" }, closed), true, "Organization ids are case-insensitive");
same(isShopEnabled(OTHER, closed), false, "Another company stays hidden");
same(isShopEnabled({ organizationId: OTHER, userId: ATLAS }, closed), false, "A user id never grants the shop");
same(isShopEnabled(null, closed), false, "Anonymous visitors are hidden");
same(isShopEnabled({ organizationId: "  " }, closed), false, "An empty company is hidden");
same(isShopEnabled(ATLAS, listed), false, "An explicit list replaces the pilot company");
same(isShopEnabled(SECOND, listed), true, "The first explicit company is allowed");
same(isShopEnabled(OTHER, listed), true, "The second explicit company is allowed");
same(isShopEnabled(OTHER, opened), true, "SHOP_PUBLIC=1 opens every company");
same(isShopEnabled(null, opened), true, "SHOP_PUBLIC=1 does not require a company");
same(isShopPublic(opened), true, "Only the exact value 1 is the public switch");
for (const value of ["0", "true", "yes", "TRUE", ""]) {
  same(isShopEnabled(OTHER, { SHOP_PUBLIC: value }), false, `SHOP_PUBLIC=${value || "blank"} stays closed`);
}

const pages = ["/boutique", "/boutique/", "/boutique/cuisine", "/boutique/parametres", "/boutique/apercu", "/boutique/demo", "/boutique/impression/abc/ticket"];
for (const pathname of pages) {
  same(shopAccessDecision({ pathname, organizationId: OTHER, env: closed }), "dashboard", `${pathname} returns a signed-in company to the dashboard`);
  same(shopAccessDecision({ pathname, organizationId: null, env: closed }), "not_found", `${pathname} is not found anonymously`);
  same(shopAccessDecision({ pathname, method: "POST", organizationId: OTHER, env: closed }), "not_found", `${pathname} mutations are not found`);
  same(shopAccessDecision({ pathname, organizationId: ATLAS, userId: "cashier", env: closed }), "allow", `${pathname} stays open for the pilot`);
}
for (const pathname of ["/api/shop", "/api/shop/tickets", "/api/shop/tickets/"]) {
  same(shopAccessDecision({ pathname, organizationId: OTHER, env: closed }), "not_found", `${pathname} is not found`);
  same(shopAccessDecision({ pathname, method: "GET", organizationId: OTHER, env: closed }), "not_found", `${pathname} does not redirect`);
  same(shopAccessDecision({ pathname, organizationId: ATLAS, env: closed }), "allow", `${pathname} stays open for the pilot`);
}
same(shopAccessDecision({ pathname: "/api/shopify", organizationId: OTHER, env: closed }), "allow", "Unrelated API names stay untouched");
same(shopAccessDecision({ pathname: "/dashboard", organizationId: OTHER, env: closed }), "allow", "The dashboard stays available");
same(shopAccessDecision({ pathname: "/facturation/factures", organizationId: OTHER, env: closed }), "allow", "Invoices stay available");
same(shopAccessDecision({ pathname: "/stock", organizationId: OTHER, env: closed }), "allow", "Stock stays available");
same(shopAccessDecision({ pathname: "/boutique/apercu?vue=caisse", organizationId: null, env: opened }), "allow", "The public switch opens the preview");
same(shopAccessDecision({ pathname: "/boutique/impression/fixture/ticket", organizationId: null, env: fixture }), "allow", "The print fixture stays available");
same(shopAccessDecision({ pathname: "/boutique/apercu", organizationId: null, env: fixture }), "allow", "The print harness can open the preview");
same(shopAccessDecision({ pathname: "/boutique", organizationId: OTHER, env: fixture }), "dashboard", "The print fixture does not open the register");
for (const pathname of ["/shop", "/shop/connexion", "/shop/inscription", "/shop/app", "/shop/app/produits"]) {
  same(shopAccessDecision({ pathname, organizationId: null, env: closed }), "not_found", `${pathname} stays hidden for visitors`);
  same(shopAccessDecision({ pathname, organizationId: OTHER, env: closed }), "not_found", `${pathname} stays hidden for another company`);
  same(shopAccessDecision({ pathname, organizationId: ATLAS, env: closed }), "allow", `${pathname} is visible for the pilot`);
}
same(shopAccessDecision({ pathname: "/shopping", organizationId: null, env: closed }), "allow", "A different /shopping path is not Felexia Shop");
same(isShopEnabled({ organizationId: OTHER, databaseEnabled: true }, closed), true, "shop_get_access is an extra allow");
same(shopAccessDecision({ pathname: "/shop/app", organizationId: OTHER, env: closed, databaseEnabled: true }), "allow", "A shop company recorded in the database can open the register");
same(shopAccessDecision({ pathname: "/boutique", organizationId: OTHER, env: closed, databaseEnabled: true }), "allow", "The database gate also opens the ERP boutique");
same(shopAccessDecision({ pathname: "/shop", organizationId: null, env: closed, publicEnabled: false }), "not_found", "The landing stays hidden while public_enabled is off");
same(shopAccessDecision({ pathname: "/shop/inscription", organizationId: null, env: closed, publicEnabled: false }), "not_found", "Signup stays hidden while public_enabled is off");
same(shopAccessDecision({ pathname: "/shop/app", organizationId: null, env: closed, publicEnabled: false }), "not_found", "Anonymous visitors get a 404 on the register while public_enabled is off");
same(shopAccessDecision({ pathname: "/shop/app", organizationId: null, env: closed, publicEnabled: true }), "not_found", "The public flag does not open an anonymous register");
same(shopAccessDecision({ pathname: "/shop", organizationId: null, env: closed, publicEnabled: true }), "allow", "The landing follows public_enabled");
same(shopAccessDecision({ pathname: "/shop/inscription", organizationId: null, env: closed, publicEnabled: true }), "allow", "Signup follows public_enabled");
same(shopAccessDecision({ pathname: "/shop/connexion", organizationId: null, env: closed, publicEnabled: true }), "allow", "Sign-in follows public_enabled");
for (const pathname of ["/shop/icons/icon-192.png", "/shop/favicon.ico", "/shop/starters/other/accessoire.svg"]) {
  same(shopAccessDecision({ pathname, organizationId: null, env: closed }), "allow", `${pathname} is a public shop file`);
}
for (const pathname of ["/manifest.webmanifest", "/sw.js", "/boutique/manifest.webmanifest", "/boutique/sw.js", "/shop/manifest.webmanifest", "/shop/sw.js", "/shop/starters/grocery/cafe.svg"]) {
  same(shopAccessDecision({ pathname, organizationId: null, env: closed }), "allow", `${pathname} is a public asset`);
  same(shopAccessDecision({ pathname, organizationId: OTHER, env: closed }), "allow", `${pathname} is not hidden from another company`);
}
same(isShopOnlyProduct("shop"), true, "shop is the standalone product");
same(isShopOnlyProduct("erp"), false, "erp stays the ERP product");
same(isShopErpModuleEnabled({ gate: true }), true, "A missing product column keeps Boutique in the ERP menu");
same(isShopErpModuleEnabled({ gate: false, shopAddon: true }), false, "The launch gate still hides the add-on");
same(isShopErpModuleEnabled({ gate: true, product: "erp", shopAddon: false }), true, "An ERP company keeps Boutique while the gate is open");
same(isShopErpModuleEnabled({ gate: true, product: "shop", shopAddon: false }), false, "A shop-only company does not use the ERP menu");
same(isShopErpModuleEnabled({ gate: true, product: "erp", shopAddon: true }), true, "The add-on flag enables Boutique inside the ERP");
same(shopOnlyDestination("/dashboard"), "/shop/app", "Shop-only users leave the ERP dashboard");
same(shopOnlyDestination("/boutique/produits"), "/shop/app/produits", "Shop-only boutique links stay in the shop shell");
same(shopOnlyDestination("/boutique/impression/abc/ticket"), null, "Printed tickets stay on their route");
same(shopOnlyDestination("/shop/app"), null, "The shop shell is not redirected to itself");
same(shopCompanyMustLeaveErp({ product: "shop", shopAddon: false }), true, "A shop company must leave the ERP");
same(shopCompanyMustLeaveErp({ product: "shop", shopAddon: null }), true, "A missing add-on flag still leaves the ERP");
same(shopCompanyMustLeaveErp({ product: "shop", shopAddon: true }), true, "The add-on flag does not keep a shop company in the ERP");
same(shopCompanyMustLeaveErp({ product: "erp", shopAddon: true }), false, "An ERP company with the shop add-on stays in the ERP");
for (const root of ["/dashboard", "/stock", "/factures", "/parametres", "/clients", "/vente", "/onboarding", "/abonnement", "/essentiel", "/pro", "/supervision"]) {
  same(shopOnlyDestination(root), "/shop/app", `${root} sends a shop company to the register`);
  same(readFileSync("src/proxy.ts", "utf8").includes(`"${root}",`), true, `${root} is an exact middleware root`);
}
same(readFileSync("src/lib/auth.ts", "utf8").includes("redirectShopOnlyCompany"), true, "The workspace guard sends a shop company back to the shop");
same(readFileSync("src/components/layout/app-shell.tsx", "utf8").includes("redirectShopOnlyCompany"), true, "The ERP shell sends a shop company back to the shop");
same(readFileSync("src/components/erp/module-guard-layout.tsx", "utf8").includes("redirectShopOnlyCompany"), true, "Module pages send a shop company back to the shop");
const migration175 = readFileSync("supabase/migrations/175_shop_product_lock.sql", "utf8");
same(migration175.includes("set search_path = ''"), true, "The shop product guard sets an empty search path");
same(migration175.includes("SHOP_PRODUCT_LOCKED"), true, "An admin cannot change the shop product columns");
same(migration175.split("actor = 'none'").length - 1 === 2, true, "A postgres session whose role is none is not locked out");
same(migration175.includes("execute function app_private.guard_shop_product_columns()"), true, "The guard is a before update trigger");
same(migration175.includes("create_shop_organization"), true, "A shop company is created with its product already set");
same(!readFileSync("supabase/migrations/174_shop_product.sql", "utf8").includes("guard_shop_product_columns"), true, "Applied migration 174 is unchanged");
same(readFileSync("src/app/shop/onboarding/page.tsx", "utf8").includes('product !== "shop"'), true, "Shop onboarding refuses an ERP membership");
same(readFileSync("src/lib/actions/create-shop-organization.ts", "utf8").includes("isShopPublic()"), true, "Shop signup checks the gate");
same(readFileSync("src/lib/actions/create-shop-organization.ts", "utf8").includes("organization_members"), true, "Shop signup refuses an existing company");
same(readFileSync("src/lib/shop/actions.ts", "utf8").includes('revalidatePath(path === "/boutique" ? "/shop/app"'), true, "Shop edits refresh the standalone pages");
same(readFileSync("src/components/shop/shop-chrome.tsx", "utf8").includes('"/shop/app/salle"'), true, "A hospitality preset can open the floor plan");
same(readFileSync("src/components/shop/shop-chrome.tsx", "utf8").includes('"/shop/app/cuisine"'), true, "A hospitality preset can open the kitchen");
same(readFileSync("src/components/shop/shop-chrome.tsx", "utf8").includes('"/shop/app/cloture"'), true, "A hospitality preset can open the Z close");
same(readFileSync("src/components/shop/shop-chrome.tsx", "utf8").includes('"/shop/app/devis"'), true, "A hospitality preset can open quotes");
same(shopSurfaceHref(true, "/boutique/parametres"), "/shop/app/parametres", "Ticket identity stays in the shop shell");
same(shopSurfaceHref(true, "/boutique?table=1"), "/shop/app?table=1", "A floor table opens the shop register");
same(shopSurfaceHref(false, "/boutique/parametres"), "/boutique/parametres", "The ERP boutique keeps its own settings link");
same(readFileSync("src/components/shop/sale-desk.tsx", "utf8").includes("shopSurfaceHref(paths.home.startsWith(\"/shop\"), settingsHref)"), true, "The till identity link uses the shop base path");
same(readFileSync("src/app/shop/connexion/page.tsx", "utf8").includes('redirect("/shop/app")'), true, "A signed-in shop visit leaves the login form");
same(readFileSync("src/app/shop/inscription/page.tsx", "utf8").includes('redirect("/shop/app")'), true, "A signed-in shop visit leaves the signup form");
same(readFileSync("public/shop/starters/grocery/cafe.svg", "utf8").includes("M108 86h84"), true, "Café has a cup illustration");
same(readFileSync("public/shop/starters/grocery/olives.svg", "utf8").includes("ellipse"), true, "Olives are drawn as fruit");
same(readFileSync("public/shop/starters/grocery/riz-1-kg.svg", "utf8").includes("circle"), true, "Rice is drawn as grains");
same(readFileSync("public/shop/starters/grocery/savon.svg", "utf8").includes("rect"), true, "Soap is drawn as a bar");
same(shopAccessDecision({ pathname: "/shop/mot-de-passe-oublie", organizationId: null, env: closed }), "not_found", "Shop password recovery stays hidden while the gate is closed");
same(shopAccessDecision({ pathname: "/shop/mot-de-passe-oublie", organizationId: null, env: fixture }), "allow", "The fixture can open shop password recovery");
same(getLaunchDestination("/shop/app"), null, "Shop is not sent to an Essentiel or Pro module page");
same(isLaunchPathAvailable("/shop/connexion"), true, "Shop sign-in stays available without the ERP");
same(isCashierPathAllowed("/shop/app"), true, "A cashier stays on the shop register");
same(isOperatorShopPath("/shop/app/clients"), true, "Shop clients count as shop work");
same(isOperatorPathAllowed("/shop/app/rapports"), true, "An operator is not bounced from shop reports");
same(readFileSync("src/lib/supabase/middleware.ts", "utf8").includes('shopEntry(pathname) ? "/shop/connexion" : "/login"'), true, "An anonymous shop visit opens the shop sign-in");

const previous = {
  SHOP_PUBLIC: process.env.SHOP_PUBLIC,
  SHOP_ALLOWED_ORG_IDS: process.env.SHOP_ALLOWED_ORG_IDS,
  SHOP_PRINT_FIXTURE: process.env.SHOP_PRINT_FIXTURE,
};
delete process.env.SHOP_PUBLIC;
delete process.env.SHOP_ALLOWED_ORG_IDS;
delete process.env.SHOP_PRINT_FIXTURE;
try {
  same(isShopEnabled(ATLAS), true, "The process environment defaults to the pilot company");
  same(isShopEnabled(OTHER), false, "The process environment hides other companies");
} finally {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

const menu = { fullAccess: false, operator: false, showWelcomeGuide: false, shopCashier: false };
same(getVisibleNavigationSections(menu).some((section) => section.key === "shop"), false, "The default menu has no Felexia Shop entry");
same(getVisibleNavigationSections({ ...menu, fullAccess: true, shopEnabled: true }).some((section) => section.key === "shop"), true, "An enabled company sees Felexia Shop");
const cashierClosed = getVisibleNavigationSections({ ...menu, shopCashier: true });
same(cashierClosed.some((section) => section.key === "shop"), false, "A cashier outside the allowlist does not see the shop");
same(cashierClosed.some((section) => section.key === "ventes"), true, "A cashier outside the allowlist is not trapped on the shop");
const cashierOpen = getVisibleNavigationSections({ ...menu, fullAccess: true, shopCashier: true, shopEnabled: true });
assert.deepEqual(cashierOpen.map((section) => section.key), ["dashboard", "shop"]);
assertions += 1;
same(cashierOpen.find((section) => section.key === "shop")?.items?.some((item) => item.href === "/boutique/parametres"), false, "Cashiers still cannot open shop settings");
const hanoutMenu = getVisibleNavigationSections({ ...menu, fullAccess: true, shopEnabled: true, shopFloor: false, shopKitchen: false });
same(hanoutMenu.find((section) => section.key === "shop")?.items?.some((item) => item.href === "/boutique/salle"), false, "Hanout hides Salle in the app menu");
same(hanoutMenu.find((section) => section.key === "shop")?.items?.some((item) => item.href === "/boutique/cuisine"), false, "Hanout hides Cuisine in the app menu");
same(hanoutMenu.find((section) => section.key === "shop")?.items?.some((item) => item.href === "/boutique"), true, "Hanout keeps the till");
const cafeMenu = getVisibleNavigationSections({ ...menu, fullAccess: true, shopEnabled: true, shopFloor: true, shopKitchen: true });
same(cafeMenu.find((section) => section.key === "shop")?.items?.some((item) => item.href === "/boutique/salle"), true, "A floor preset keeps Salle");
same(cafeMenu.find((section) => section.key === "shop")?.items?.some((item) => item.href === "/boutique/cuisine"), true, "A kitchen preset keeps Cuisine");

const shell = readFileSync("src/components/layout/app-shell.tsx", "utf8");
const sidebar = readFileSync("src/components/layout/sidebar.tsx", "utf8");
const middleware = readFileSync("src/lib/supabase/middleware.ts", "utf8");
const proxy = readFileSync("src/proxy.ts", "utf8");
const layout = readFileSync("src/app/boutique/layout.tsx", "utf8");
same(shell.includes("isShopEnabled"), true, "The server shell decides the menu");
same(shell.includes("@/lib/feature-flags/shop"), true, "The app shell reads the neutral shop flag");
same(shell.includes("@/lib/shop/"), false, "The app shell does not import the shop module");
same(sidebar.includes("isShopEnabled"), false, "The browser menu does not read the allowlist");
same(middleware.includes("shopAccessDecision"), true, "The session middleware uses the gate");
same(middleware.includes("@/lib/feature-flags/shop"), true, "The session middleware reads the neutral shop flag");
same(middleware.includes("@/lib/shop/"), false, "The session middleware does not import the shop module");
same(proxy.includes("\"/api/shop\""), true, "Shop APIs pass through the middleware matcher");
same(layout.includes("notFound()"), true, "A hidden page renders not found");
same(layout.includes("redirect(\"/dashboard\")"), true, "A signed-in company returns to the dashboard");
same(readFileSync("src/components/layout/sidebar-data.ts", "utf8").includes("label: \"Felexia Shop\""), true, "The shop section remains defined for allowlisted companies");
same(middleware.includes("if (isShopStaticAssetPath(pathname)) return true;"), true, "Starter drawings skip the sign-in redirect");
same(middleware.includes("readShopDatabaseAccess"), true, "The session gate reads shop_get_access");
same(middleware.includes("@/lib/shop/"), false, "The session middleware still does not import the shop module");
same(readFileSync("src/app/shop/layout.tsx", "utf8").includes("readShopDatabaseAccess"), true, "The shop layout reads shop_get_access");
same(readFileSync("src/lib/feature-flags/shop.ts", "utf8").includes('rpc("shop_get_access")'), true, "The database gate calls shop_get_access");
const gateSql = readFileSync("supabase/migrations/178_shop_gate_refund_samples.sql", "utf8");
same(gateSql.includes("'publicEnabled', coalesce(v_public, false)"), true, "shop_get_access reports public_enabled");
same(gateSql.includes("grant execute on function public.shop_get_access() to anon, authenticated"), true, "Anonymous visitors can read the public flag");

console.log(JSON.stringify({ passed: true, assertions }));
