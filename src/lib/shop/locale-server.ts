import { cookies } from "next/headers";
import type { ShopLocale } from "@shop/core";
import { parseShopLocale, SHOP_LOCALE_COOKIE } from "@/lib/shop/locale";

export async function readShopLocale(): Promise<ShopLocale> {
  const value = (await cookies()).get(SHOP_LOCALE_COOKIE)?.value;
  return parseShopLocale(value) ?? "fr";
}
