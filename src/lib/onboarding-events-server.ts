import { createClient } from "@/lib/supabase/server";
import { isOnboardingEventStep, onboardingStepNeedsCompany, type OnboardingEventStep } from "@/lib/onboarding-events";

/**
 * Records one onboarding step from a server render (identifiers + step name only).
 * Silent by design: a missing table, a duplicate or any error is ignored.
 * Awaited so the row is written before the serverless function ends.
 */
export async function recordOnboardingEventServer(step: OnboardingEventStep, organizationId?: string | null): Promise<void> {
  try {
    if (!isOnboardingEventStep(step)) return;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    let orgId: string | null = organizationId ?? null;
    if (onboardingStepNeedsCompany(step)) {
      if (!orgId) {
        const { data: membership } = await supabase
          .from("organization_members")
          .select("organization_id")
          .eq("user_id", user.id)
          .eq("status", "active")
          .limit(1)
          .maybeSingle();
        orgId = membership?.organization_id ?? null;
      }
      if (!orgId) return;
    } else {
      orgId = null;
    }

    await supabase.from("onboarding_events").insert({ organization_id: orgId, step });
  } catch {
    // Measurement must never disturb the user.
  }
}
