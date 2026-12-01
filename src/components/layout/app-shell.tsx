import type { ReactNode } from "react";
import { AppShellClient } from "@/components/layout/app-shell-client";
import { requireActiveWorkspace } from "@/lib/auth";
import { getOnboardingChecklist, isOnboardingChecklistComplete } from "@/lib/onboarding";
import { getUserOnboardingStatus } from "@/lib/saas";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isShopEnabled } from "@/lib/feature-flags/shop";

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

  return (
    <AppShellClient workspace={workspace} showWelcomeGuide={showWelcomeGuide} fullAccess={fullAccess} shopEnabled={shopEnabled}>
      {children}
    </AppShellClient>
  );
}
