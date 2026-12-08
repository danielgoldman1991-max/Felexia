"use client";

import { useState } from "react";
import { t } from "@shop/core";
import { unlockShopTill } from "@/lib/shop/actions";
import { useShopLocale } from "@/components/shop/shop-chrome";
import { useShopStaffSession } from "@/components/shop/staff-session";

/** The same lock screen as the till. A staff PIN opens it again. */
export function ShopTillLock() {
  const locale = useShopLocale();
  const { setSession } = useShopStaffSession();
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border)] p-3" onSubmit={async (event) => {
      event.preventDefault();
      const result = await unlockShopTill(pin);
      if (!result.ok || !result.name || !result.role) {
        const key = result.error ?? "";
        const lockedMinutes = key.startsWith("lock.locked") ? key.split(":")[1] ?? "15" : "";
        setMessage(key.startsWith("lock.") ? `${t(locale, key.split(":")[0] as "lock.invalid")}${lockedMinutes ? ` ${lockedMinutes} min` : ""}` : key);
        return;
      }
      setSession({ name: result.name, role: result.role });
      setPin("");
      setMessage(null);
    }}>
      <p className="font-semibold">{message || t(locale, "lock.title")}</p>
      <input id="shop-till-lock-pin" name="pin" inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value)} placeholder={t(locale, "lock.pin")} aria-label={t(locale, "lock.pin")} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" />
      <button type="submit" className="min-h-12 rounded bg-[#2454d8] px-4 text-sm font-semibold text-white">{t(locale, "lock.open")}</button>
    </form>
  );
}
