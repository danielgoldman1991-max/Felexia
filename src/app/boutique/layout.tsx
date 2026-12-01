import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { getActiveWorkspace } from "@/lib/auth";
import { isShopEnabled, isShopPublic } from "@/lib/feature-flags/shop";

export const dynamic = "force-dynamic";

export default async function ShopVisibilityLayout({ children }: { children: ReactNode }) {
  if (isShopPublic() || process.env.SHOP_PRINT_FIXTURE === "1") return children;

  let workspace: Awaited<ReturnType<typeof getActiveWorkspace>> = null;
  try {
    workspace = await getActiveWorkspace();
  } catch (error) {
    console.error("[shop] visibility check failed", error instanceof Error ? error.message : "unknown");
    notFound();
  }

  if (!isShopEnabled({ organizationId: workspace?.organization.id, userId: workspace?.userId })) {
    if (workspace) redirect("/dashboard");
    notFound();
  }

  return children;
}
