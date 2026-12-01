import type { ReactNode } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ShopLocaleFrame } from "@/components/shop/shop-chrome";
import { getActiveWorkspace } from "@/lib/auth";
import { readShopDatabaseAccess, shopAccessDecision } from "@/lib/feature-flags/shop";
import { readShopLocale } from "@/lib/shop/locale-server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ShopPlatformLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-felexia-path") ?? "/shop";
  let workspace: Awaited<ReturnType<typeof getActiveWorkspace>> = null;
  try {
    workspace = await getActiveWorkspace();
  } catch {
    workspace = null;
  }
  let database = { enabled: false, publicEnabled: false };
  try {
    database = await readShopDatabaseAccess(await createClient());
  } catch {
    database = { enabled: false, publicEnabled: false };
  }
  const decision = shopAccessDecision({
    pathname,
    organizationId: workspace?.organization.id ?? null,
    userId: workspace?.userId ?? null,
    databaseEnabled: Boolean(workspace) && database.enabled,
    publicEnabled: database.publicEnabled,
  });
  if (decision !== "allow") notFound();
  await connection();
  const locale = await readShopLocale();
  return <ShopLocaleFrame initialLocale={locale}>{children}</ShopLocaleFrame>;
}
