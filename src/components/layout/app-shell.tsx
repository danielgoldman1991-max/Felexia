import type { ReactNode } from "react";
import { AppShellClient } from "@/components/layout/app-shell-client";
import { redirectShopOnlyCompany, requireActiveWorkspace } from "@/lib/auth";
import { getEssentialChecklist, getOnboardingChecklist, isOnboardingChecklistComplete } from "@/lib/onboarding";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isShopEnabled, isShopErpModuleEnabled } from "@/lib/feature-flags/shop";
import { createClient } from "@/lib/supabase/server";
import { parseShopPresetProfile, shopTillFeatures } from "@shop/core";

async function shopProductFlags(organizationId: string): Promise<{ product?: string | null; shopAddon?: boolean | null }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("organizations").select("product, shop_addon").eq("id", organizationId).maybeSingle();
    if (error || !data) return {};
    return { product: data.product, shopAddon: data.shop_addon };
  } catch {
    return {};
  }
}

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
  const workspace = await requireActiveWorkspace();
  await redirectShopOnlyCompany(workspace.organization.id, {
    product: workspace.organization.product,
    shopAddon: workspace.organization.shopAddon,
  });
  const fullAccess = await hasFullErpAccess(workspace.organization.id);
  let showWelcomeGuide = true;

  try {
    const checklist = await getOnboardingChecklist(workspace.organization.id);
    showWelcomeGuide = !isOnboardingChecklistComplete(checklist);
  } catch {
    showWelcomeGuide = true;
  }

  // ESSENTIEL: keep « Premiers pas » pinned in the menu until the 3 getting-started steps are done.
  let firstStepsPending = false;
  if (!fullAccess) {
    try {
      firstStepsPending = !(await getEssentialChecklist(workspace.organization.id)).isCompleted;
    } catch {
      firstStepsPending = false;
    }
  }

  const gate = isShopEnabled({ organizationId: workspace.organization.id, userId: workspace.userId });
  const shopEnabled = isShopErpModuleEnabled({ gate, ...(await shopProductFlags(workspace.organization.id)) });
  const shopMenu = await shopMenuModules(shopEnabled, workspace.organization.id);

  return (
    <AppShellClient workspace={workspace} showWelcomeGuide={showWelcomeGuide} fullAccess={fullAccess} shopEnabled={shopEnabled} shopFloor={shopMenu.floor} shopKitchen={shopMenu.kitchen} firstStepsPending={firstStepsPending}>
      {children}
    </AppShellClient>
  );
}
