function normalizedPath(href: string): string | null {
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\")) return null;
  try {
    const url = new URL(href, "https://felexia.internal");
    const path = decodeURIComponent(url.pathname);
    if (url.origin !== "https://felexia.internal" || path.includes("\\") || path.startsWith("//")) return null;
    return path.replace(/\/+$/, "") || "/";
  } catch {
    return null;
  }
}

export function isShopOwnerRole(role: string | null | undefined): boolean {
  return ["owner", "admin", "administrator", "administrateur"].includes(role?.trim().toLowerCase() ?? "");
}

export function isShopCashierRole(role: string | null | undefined): boolean {
  return ["cashier", "caissier", "caissiere", "caissière"].includes(role?.trim().toLowerCase() ?? "");
}

/** A cashier or server at the till needs a manager code. No staff session means the signed-in owner. */
export function staffSessionNeedsManagerPin(role: string | null | undefined): boolean {
  const value = role?.trim().toLowerCase() ?? "";
  if (!value || value === "manager") return false;
  return true;
}

export function isShopSellerRole(role: string | null | undefined): boolean {
  if (isShopOwnerRole(role) || isShopCashierRole(role)) return true;
  return ["operator", "operateur", "opérateur", "manager", "responsable", "sales", "commercial"].includes(role?.trim().toLowerCase() ?? "");
}

function shopOperations(path: string): boolean {
  return /^\/boutique(?:\/(?!parametres(?:\/|$)).*)?$/.test(path);
}

/** /shop/app uses the same limits as /boutique, without leaving the shop. */
function shopSurface(path: string): string {
  if (path === "/shop/app") return "/boutique";
  if (path.startsWith("/shop/app/")) return `/boutique${path.slice("/shop/app".length)}`;
  return path;
}

/** Cashiers stay on the register, their tickets and the drawer close. */
export function isCashierPathAllowed(href: string, method = "GET"): boolean {
  const path = normalizedPath(href);
  if (!path) return false;
  const surface = shopSurface(path);
  const read = method === "GET" || method === "HEAD";
  if (["/parametres/profil", "/parametres/preferences", "/parametres/securite"].includes(path)) return true;
  if (path === "/dashboard" || path === "/api/notifications" || path === "/api/global-search") return read;
  if (["/api/notifications/read", "/api/notifications/read-all"].includes(path)) return true;
  if (surface === "/boutique/parametres") return false;
  return shopOperations(surface);
}

export function isOperatorShopPath(path: string): boolean {
  const surface = shopSurface(path);
  return surface !== "/boutique/parametres" && shopOperations(surface);
}
