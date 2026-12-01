/**
 * Product flag for Felexia Shop. This file is not part of the shop module:
 * the session middleware and the app shell read it without importing shop code.
 *
 * SHOP_PUBLIC=1 opens the shop to every company. Otherwise only the
 * organization ids in SHOP_ALLOWED_ORG_IDS can see it. An unset or blank
 * allowlist keeps the ATLAS DISTRIBUTION pilot.
 */

export const DEFAULT_SHOP_ALLOWED_ORG_ID = "4b98f2cb-5277-4660-b661-e627e2d1ebb4";

const ORG_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ShopVisibilityEnv = {
  SHOP_PUBLIC?: string;
  SHOP_ALLOWED_ORG_IDS?: string;
  SHOP_PRINT_FIXTURE?: string;
};

export type ShopVisibilitySubject = {
  organizationId?: string | null;
  userId?: string | null;
  /** shop_get_access.enabled. The environment allowlist stays an extra allow. */
  databaseEnabled?: boolean | null;
};

export type ShopAccessDecision = "allow" | "not_found" | "dashboard";

export type ShopDatabaseAccess = {
  enabled: boolean;
  publicEnabled: boolean;
};

const CLOSED_DATABASE_ACCESS: ShopDatabaseAccess = { enabled: false, publicEnabled: false };

type ShopAccessRpc = {
  rpc: (fn: "shop_get_access") => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
};

/**
 * shop_get_access is the database source of truth.
 * A missing function or a signed-out refusal keeps the environment allowlist.
 */
export async function readShopDatabaseAccess(supabase: ShopAccessRpc): Promise<ShopDatabaseAccess> {
  try {
    const { data, error } = await supabase.rpc("shop_get_access");
    if (error || !data || typeof data !== "object") return CLOSED_DATABASE_ACCESS;
    const row = data as { enabled?: unknown; publicEnabled?: unknown; public_enabled?: unknown };
    return {
      enabled: row.enabled === true,
      publicEnabled: row.publicEnabled === true || row.public_enabled === true,
    };
  } catch {
    return CLOSED_DATABASE_ACCESS;
  }
}

function envOf(env?: ShopVisibilityEnv): ShopVisibilityEnv {
  if (env) return env;
  return {
    SHOP_PUBLIC: process.env.SHOP_PUBLIC,
    SHOP_ALLOWED_ORG_IDS: process.env.SHOP_ALLOWED_ORG_IDS,
    SHOP_PRINT_FIXTURE: process.env.SHOP_PRINT_FIXTURE,
  };
}

function cleanPath(pathname: string): string {
  const withoutQuery = pathname.split("?")[0]?.split("#")[0] ?? "";
  if (!withoutQuery.startsWith("/") || withoutQuery.startsWith("//")) return "/";
  return withoutQuery.replace(/\/+$/, "") || "/";
}

export function shopAllowedOrganizationIds(env?: ShopVisibilityEnv): string[] {
  const raw = envOf(env).SHOP_ALLOWED_ORG_IDS;
  if (raw === undefined || raw.trim() === "") return [DEFAULT_SHOP_ALLOWED_ORG_ID];
  return [...new Set(raw.split(",").map((id) => id.trim().toLowerCase()).filter((id) => ORG_ID.test(id)))];
}

/** True for the public kill switch, an allowlisted company, or shop_get_access. The user id is accepted and unused. */
export function isShopEnabled(subject?: ShopVisibilitySubject | string | null, env?: ShopVisibilityEnv): boolean {
  const source = envOf(env);
  if (source.SHOP_PUBLIC === "1") return true;
  if (typeof subject === "object" && subject?.databaseEnabled === true) return true;
  const organizationId = (typeof subject === "string" ? subject : subject?.organizationId)?.trim().toLowerCase() ?? "";
  if (!ORG_ID.test(organizationId)) return false;
  return shopAllowedOrganizationIds(source).includes(organizationId);
}

export function isShopPublic(env?: ShopVisibilityEnv): boolean {
  return envOf(env).SHOP_PUBLIC === "1";
}

export function isShopPagePath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return path === "/boutique" || path.startsWith("/boutique/");
}

/** Standalone Felexia Shop at /shop. /shopping is not this product. */
export function isShopPlatformPath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return path === "/shop" || path.startsWith("/shop/");
}

/** Landing, sign-in and the manifest. The register itself stays behind a session. */
export function isShopPlatformPublicPath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return path === "/shop" || path === "/shop/connexion" || path === "/shop/inscription" || path === "/shop/mot-de-passe-oublie" || path === "/shop/manifest.webmanifest";
}

export type OrganizationProduct = "erp" | "shop";

export function normalizeOrganizationProduct(value: unknown): OrganizationProduct {
  return value === "shop" ? "shop" : "erp";
}

export function isShopOnlyProduct(value: unknown): boolean {
  return normalizeOrganizationProduct(value) === "shop";
}

/**
 * product 'shop' leaves the ERP. shop_addon is only the ERP add-on:
 * it keeps an ERP company in the ERP and does not keep a shop company there.
 */
export function shopCompanyMustLeaveErp(input: { product?: unknown; shopAddon?: boolean | null }): boolean {
  return isShopOnlyProduct(input.product);
}

/**
 * ERP menu entry for Boutique. The launch gate still wins.
 * A missing product column keeps today's menu. shop_addon turns the module on
 * for an ERP company without sending them through /shop.
 */
export function isShopErpModuleEnabled(input: { gate: boolean; product?: unknown; shopAddon?: boolean | null }): boolean {
  if (!input.gate) return false;
  if (input.shopAddon === true) return true;
  if (input.product == null && input.shopAddon == null) return true;
  return !isShopOnlyProduct(input.product);
}

/** Shop-only companies leave the ERP and land in the standalone register. */
export function shopOnlyDestination(pathname: string): string | null {
  const path = cleanPath(pathname);
  if (path === "/shop" || path.startsWith("/shop/") || path.startsWith("/auth/") || path === "/login") return null;
  if (path.startsWith("/boutique/impression") || path.startsWith("/boutique/apercu") || path === "/boutique/manifest.webmanifest") return null;
  if (path === "/boutique") return "/shop/app";
  if (path.startsWith("/boutique/")) return `/shop/app${path.slice("/boutique".length)}`;
  return "/shop/app";
}

export function isShopApiPath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return path === "/api/shop" || path.startsWith("/api/shop/");
}

export function isShopSurfacePath(pathname: string): boolean {
  return isShopPagePath(pathname) || isShopApiPath(pathname) || isShopPlatformPath(pathname);
}

export function isShopPublicPreviewPath(pathname: string): boolean {
  const path = cleanPath(pathname);
  return path === "/boutique/apercu" || path.startsWith("/boutique/apercu/")
    || path === "/boutique/demo" || path.startsWith("/boutique/demo/")
    || path === "/boutique/manifest.webmanifest";
}

export function isShopFixturePath(pathname: string): boolean {
  return cleanPath(pathname) === "/boutique/impression/fixture/ticket";
}

const SHOP_STATIC_FILE = /\.(?:svg|png|webp|ico|jpe?g|js|webmanifest|txt|json|map)$/i;

/** Manifests, the service worker, starter drawings and icons carry no tenant data. */
export function isShopStaticAssetPath(pathname: string): boolean {
  const path = cleanPath(pathname);
  if (path === "/manifest.webmanifest" || path === "/sw.js" || path === "/boutique/manifest.webmanifest" || path === "/boutique/sw.js") return true;
  if (!path.startsWith("/shop/") || path.startsWith("/shop/app")) return false;
  return path === "/shop/manifest.webmanifest"
    || path === "/shop/sw.js"
    || path.startsWith("/shop/starters/")
    || path.startsWith("/shop/icons/")
    || SHOP_STATIC_FILE.test(path);
}

/**
 * Pages of a signed-in company outside the allowlist go back to the dashboard.
 * Anonymous visitors and /api/shop* receive a not-found. SHOP_PRINT_FIXTURE
 * keeps the local ticket harness reachable.
 */
export function shopAccessDecision(input: {
  pathname: string;
  method?: string;
  organizationId?: string | null;
  userId?: string | null;
  databaseEnabled?: boolean | null;
  /** app_private.shop_rollout.public_enabled. It opens the landing and signup, not an anonymous register. */
  publicEnabled?: boolean | null;
  env?: ShopVisibilityEnv;
}): ShopAccessDecision {
  const source = envOf(input.env);
  const path = cleanPath(input.pathname);
  if (isShopStaticAssetPath(path)) return "allow";
  if (!isShopSurfacePath(path)) return "allow";
  if (isShopPlatformPath(path)) {
    if (source.SHOP_PRINT_FIXTURE === "1" && (isShopPlatformPublicPath(path) || path === "/shop/app" || path.startsWith("/shop/app/") || path === "/shop/onboarding")) return "allow";
    if (isShopEnabled({ organizationId: input.organizationId, userId: input.userId, databaseEnabled: input.databaseEnabled }, source)) return "allow";
    if (input.publicEnabled === true && isShopPlatformPublicPath(path)) return "allow";
    return "not_found";
  }
  if (source.SHOP_PRINT_FIXTURE === "1" && (
    isShopFixturePath(path)
    || path === "/boutique/apercu" || path.startsWith("/boutique/apercu/")
    || path === "/boutique/demo" || path.startsWith("/boutique/demo/")
  )) return "allow";
  if (isShopEnabled({ organizationId: input.organizationId, userId: input.userId, databaseEnabled: input.databaseEnabled }, source)) return "allow";
  if (isShopApiPath(path)) return "not_found";
  const method = (input.method ?? "GET").toUpperCase();
  if (input.organizationId && (method === "GET" || method === "HEAD")) return "dashboard";
  return "not_found";
}
