import type { ReactNode } from "react";
import { AppShellClient } from "@/components/layout/app-shell-client";
import { requireActiveWorkspace } from "@/lib/auth";
import { getOnboardingChecklist, isOnboardingChecklistComplete } from "@/lib/onboarding";
import { getUserOnboardingStatus } from "@/lib/saas";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isShopEnabled } from "@/lib/feature-flags/shop";
import { createClient } from "@/lib/supabase/server";
import { parseShopPresetProfile, shopTillFeatures } from "@shop/core";

async function shopMenuModules(enabled: boolean, organizationId: string): Promise<{ floor: boolean; kitchen: boolean }> {
  if (!enabled) return { floor: true, kitchen: true };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("shop_settings").select("preset_profile").eq("organization_id", organizationId).maybeSingle();
    if (error || !data) return { floor: true, kitchen: true };
    const till = shopTillFeatures(parseShopPresetProfile(data.preset_profile));
    return { floor: till.floor, kitchen: till.kitchen };
  } catch {
    return { floor: true, kitchen: true };
  }
}

export async function AppShell({ children }: { children: ReactNode }) {
  await getUserOnboardingStatus();
  const workspace = await requireActiveWorkspace();
  const fullAccess = await hasFullErpAccess(workspace.organization.id);
  let showWelcomeGuide = true;

  try {
    const checklist = await getOnboardingChecklist(workspace.organization.id);
    showWelcomeGuide = !isOnboardingChecklistComplete(checklist);
  } catch {
    showWelcomeGuide = true;
  }

  const shopEnabled = isShopEnabled({ organizationId: workspace.organization.id, userId: workspace.userId });
  const shopMenu = await shopMenuModules(shopEnabled, workspace.organization.id);

  return (
    <AppShellClient workspace={workspace} showWelcomeGuide={showWelcomeGuide} fullAccess={fullAccess} shopEnabled={shopEnabled} shopFloor={shopMenu.floor} shopKitchen={shopMenu.kitchen}>
      {children}
    </AppShellClient>
  );
}
