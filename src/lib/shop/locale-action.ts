"use server";

import { cookies } from "next/headers";
import { parseShopLocale, SHOP_LOCALE_COOKIE, SHOP_LOCALE_MAX_AGE } from "@/lib/shop/locale";

/** Sets the shop language cookie from the server so a reload does not depend on document.cookie. */
export async function setShopLocaleAction(value: string): Promise<void> {
  const locale = parseShopLocale(value);
  if (!locale) return;
  const store = await cookies();
  store.set(SHOP_LOCALE_COOKIE, locale, {
    path: "/",
    maxAge: SHOP_LOCALE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });
}
