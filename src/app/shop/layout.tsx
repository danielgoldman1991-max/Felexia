import type { ReactNode } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ShopLocaleFrame } from "@/components/shop/shop-chrome";
import { getActiveWorkspace } from "@/lib/auth";
import { isShopEnabled, isShopPublic } from "@/lib/feature-flags/shop";
import { readShopLocale } from "@/lib/shop/locale-server";

export const dynamic = "force-dynamic";

export default async function ShopPlatformLayout({ children }: { children: ReactNode }) {
  if (!(isShopPublic() || process.env.SHOP_PRINT_FIXTURE === "1")) {
    let workspace: Awaited<ReturnType<typeof getActiveWorkspace>> = null;
    try {
      workspace = await getActiveWorkspace();
    } catch {
      notFound();
    }
    if (!isShopEnabled({ organizationId: workspace?.organization.id, userId: workspace?.userId })) notFound();
  }
  await connection();
  const locale = await readShopLocale();
  return <ShopLocaleFrame initialLocale={locale}>{children}</ShopLocaleFrame>;
}
