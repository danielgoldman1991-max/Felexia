import type { ReactNode } from "react";
import { ModulePage } from "@/components/erp/module-page";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { requireActiveWorkspace } from "@/lib/auth";
import { shopDeploymentId } from "@/lib/shop/deployment-id";
import { createClient } from "@/lib/supabase/server";
import { parseShopPresetProfile, type ShopPresetProfile } from "@shop/core";

async function loadShopProfile(organizationId: string): Promise<ShopPresetProfile | null> {
  try {
    const supabase = await createClient();
    const first = await supabase.from("shop_settings").select("preset_profile").eq("organization_id", organizationId).maybeSingle();
    if (first.error) return null;
    return parseShopPresetProfile(first.data?.preset_profile);
  } catch {
    return null;
  }
}

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const workspace = await requireActiveWorkspace();
  const profile = await loadShopProfile(workspace.organization.id);
  return (
    <ModulePage>
      <ShopChrome organization={workspace.organization.name} role={workspace.role} deploymentId={shopDeploymentId()} profile={profile}>
        {children}
      </ShopChrome>
    </ModulePage>
  );
}
