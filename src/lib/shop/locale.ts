import type { ShopLocale } from "@shop/core";

export const SHOP_LOCALE_COOKIE = "felexia-shop-locale";
export const SHOP_LOCALE_STORAGE = "felexia-shop-locale";

export function parseShopLocale(value: string | null | undefined): ShopLocale | null {
  if (value === "ar" || value === "fr") return value;
  return null;
}

export function shopLocaleCookie(locale: ShopLocale): string {
  return `${SHOP_LOCALE_COOKIE}=${locale}; Path=/shop; Max-Age=31536000; SameSite=Lax`;
}
