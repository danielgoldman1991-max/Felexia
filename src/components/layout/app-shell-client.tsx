"use client";

import type { ReactNode } from "react";
import { Suspense, useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { ActiveWorkspace } from "@/lib/auth";
import { isReadOnlyRole } from "@/lib/auth/roles";
import { isOperatorRole } from "@/lib/auth/operator-access";
import Link from "next/link";
import { canWriteWorkspaceSubscription } from "@/lib/subscriptions/subscription-access";
import { getTrialBanner } from "@/lib/subscriptions/trial-banner";
import { GUARANTEE_SHORT } from "@/lib/subscriptions/guarantee";
import { Toaster } from "sonner";
import { useDesktopNavigation } from "@/components/layout/navigation-viewport";

export function AppShellClient({
  children,
  workspace,
  showWelcomeGuide,
  fullAccess = false,
  shopEnabled = false,
  shopFloor = true,
  shopKitchen = true,
}: {
  children: ReactNode;
  workspace: ActiveWorkspace;
  showWelcomeGuide: boolean;
  fullAccess?: boolean;
  shopEnabled?: boolean;
  shopFloor?: boolean;
  shopKitchen?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktop = useDesktopNavigation();
  const roleReadOnly = isReadOnlyRole(workspace.role);
  const subscriptionReadOnly = !canWriteWorkspaceSubscription(workspace.subscription);
  const readOnly = roleReadOnly || subscriptionReadOnly;
  const operator = isOperatorRole(workspace.role);
  const trialBanner = !readOnly && !operator ? getTrialBanner(workspace.subscription) : null;

  return (
    <div className="felexia-app min-h-screen max-w-full overflow-x-clip bg-[var(--background)] text-[var(--foreground)]">
      <Toaster position="top-right" richColors />
      <Suspense fallback={null}><Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        workspace={workspace}
        showWelcomeGuide={!readOnly && !operator && showWelcomeGuide}
        fullAccess={fullAccess}
        desktop={desktop}
        shopEnabled={shopEnabled}
        shopFloor={shopFloor}
        shopKitchen={shopKitchen}
      /></Suspense>

      <div inert={mobileOpen && !desktop} className="app-main-workspace min-h-screen min-w-0 max-w-full overflow-x-clip transition-[padding] duration-300 lg:pl-[272px]">
        <Suspense fallback={<div className="app-topbar-fallback" aria-hidden="true" />}><Topbar onOpenMenu={() => setMobileOpen(true)} mobileOpen={mobileOpen && !desktop} fullAccess={fullAccess && !operator} navigationFullAccess={fullAccess} readOnly={readOnly} operator={operator} enabledModules={workspace.enabledModules} showWelcomeGuide={!readOnly && !operator && showWelcomeGuide} shopEnabled={shopEnabled} shopFloor={shopFloor} shopKitchen={shopKitchen} /></Suspense>
        <main className="app-content mx-auto min-w-0 w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="page-shell">
            {readOnly ? (
              <p role="status" className="mb-5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-4 py-3 text-sm leading-6 text-[var(--muted)]">
                <strong className="font-semibold text-[var(--foreground)]">{roleReadOnly ? "Accès en lecture seule." : "Accès en consultation."}</strong>{" "}
                {roleReadOnly
                  ? "Vous pouvez consulter les données de votre entreprise. Pour les modifier, contactez votre administrateur."
                  : "Votre essai ou abonnement doit être renouvelé pour enregistrer des opérations. Vos documents et exports restent accessibles."}
                {subscriptionReadOnly && !roleReadOnly && !operator ? (
                  <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Link className="inline-flex items-center rounded-lg bg-[var(--primary)] px-4 py-2 font-semibold text-white no-underline hover:opacity-90" href="/parametres/abonnement">Activer mon abonnement</Link>
                    <span>{GUARANTEE_SHORT}. Vos données sont conservées.</span>
                  </span>
                ) : null}
              </p>
            ) : null}
            {trialBanner ? (
              <p role="status" data-trial-banner={trialBanner.urgent ? "urgent" : "info"} className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm leading-6 ${trialBanner.urgent ? "border-[var(--primary)] bg-[var(--card)]" : "border-[var(--border)] bg-[var(--card)]"} text-[var(--muted)]`}>
                <span suppressHydrationWarning>
                  <strong className="font-semibold text-[var(--foreground)]">{trialBanner.label}</strong>{" "}
                  Activez votre abonnement pour continuer sans interruption. {GUARANTEE_SHORT}.
                </span>
                <Link className="font-semibold text-[var(--primary)] underline underline-offset-4" href="/parametres/abonnement">Choisir mon abonnement</Link>
              </p>
            ) : null}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
