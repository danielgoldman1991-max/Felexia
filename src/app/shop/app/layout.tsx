import type { ReactNode } from "react";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { requireActiveWorkspace } from "@/lib/auth";
import { shopDeploymentId } from "@/lib/shop/deployment-id";
import { createClient } from "@/lib/supabase/server";
import { parseShopPresetProfile } from "@shop/core";

export const dynamic = "force-dynamic";

export default async function StandaloneShopLayout({ children }: { children: ReactNode }) {
  if (process.env.SHOP_PRINT_FIXTURE === "1") {
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const workspace = await requireActiveWorkspace();
        const settings = await supabase.from("shop_settings").select("preset_profile").eq("organization_id", workspace.organization.id).maybeSingle();
        const profile = settings.error ? null : parseShopPresetProfile(settings.data?.preset_profile);
        return (
          <div className="bg-[var(--background)] px-4 py-4">
            <ShopChrome organization={workspace.organization.name} role={workspace.role} deploymentId={shopDeploymentId()} profile={profile} standalone>
              {children}
            </ShopChrome>
          </div>
        );
      }
    } catch {
      // Local preview has no Supabase session. The sample register still renders.
    }
    return <div className="bg-[var(--background)] px-4 py-4"><ShopChrome organization="Maison Atlas" role="owner" standalone preview>{children}</ShopChrome></div>;
  }
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const settings = await supabase.from("shop_settings").select("preset_profile").eq("organization_id", workspace.organization.id).maybeSingle();
  const profile = settings.error ? null : parseShopPresetProfile(settings.data?.preset_profile);
  return (
    <div className="bg-[var(--background)] px-4 py-4">
      <ShopChrome organization={workspace.organization.name} role={workspace.role} deploymentId={shopDeploymentId()} profile={profile} standalone>
        {children}
      </ShopChrome>
    </div>
  );
}
