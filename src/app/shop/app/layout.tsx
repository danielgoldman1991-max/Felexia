import type { ReactNode } from "react";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { ShopFailure } from "@/components/shop/shop-failure";
import { requireActiveWorkspace } from "@/lib/auth";
import { shopDeploymentId } from "@/lib/shop/deployment-id";
import { createClient } from "@/lib/supabase/server";
import { parseShopPresetProfile } from "@shop/core";
import { readShopLocale } from "@/lib/shop/locale-server";

export const dynamic = "force-dynamic";

export default async function StandaloneShopLayout({ children }: { children: ReactNode }) {
  if (process.env.SHOP_PRINT_FIXTURE === "1") {
    let signedIn = false;
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      signedIn = Boolean(user);
    } catch {
      signedIn = false;
    }
    if (!signedIn) {
      const locale = await readShopLocale();
      return <div className="bg-[var(--background)] px-4 py-4"><ShopChrome organization="Maison Atlas" role="owner" initialLocale={locale} standalone preview>{children}</ShopChrome></div>;
    }
  }
  let workspace: Awaited<ReturnType<typeof requireActiveWorkspace>>;
  try {
    workspace = await requireActiveWorkspace();
  } catch (error) {
    const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest?: string }).digest) : "";
    if (digest.includes("NEXT_REDIRECT")) throw error;
    return <ShopFailure />;
  }
  const supabase = await createClient();
  const settings = await supabase.from("shop_settings").select("preset_profile").eq("organization_id", workspace.organization.id).maybeSingle();
  const profile = settings.error ? null : parseShopPresetProfile(settings.data?.preset_profile);
  const locale = await readShopLocale();
  return (
    <div className="bg-[var(--background)] px-4 py-4">
      <ShopChrome organization={workspace.organization.name} role={workspace.role} deploymentId={shopDeploymentId()} profile={profile} initialLocale={locale} standalone>
        {children}
      </ShopChrome>
    </div>
  );
}
