import type { ShopLocale } from "@shop/core";

export const SHOP_LOCALE_COOKIE = "felexia-shop-locale";
export const SHOP_LOCALE_STORAGE = "felexia-shop-locale";

export function parseShopLocale(value: string | null | undefined): ShopLocale | null {
  if (value === "ar" || value === "fr") return value;
  return null;
}

export const SHOP_LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

/** Host-wide path. Path=/shop is not sent on every production request the middleware rebuilds, and a second cookie at Path=/ can hide it. */
export function shopLocaleCookie(locale: ShopLocale, secure: boolean): string {
  const secureFlag = secure ? "; Secure" : "";
  return `${SHOP_LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${SHOP_LOCALE_MAX_AGE}; SameSite=Lax${secureFlag}`;
}

export function clearLegacyShopLocaleCookie(): string {
  return `${SHOP_LOCALE_COOKIE}=; Path=/shop; Max-Age=0; SameSite=Lax`;
}
