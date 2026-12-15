import { createClient } from "@/lib/supabase/server";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";
import { isOnboardingEventStep, onboardingStepNeedsCompany } from "@/lib/onboarding-events";

export const dynamic = "force-dynamic";

function done() {
  // Always the same empty answer: the browser never needs to know whether the event was kept.
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

/**
 * Records one onboarding step for the signed-in user (identifiers + step name only).
 * Silent by design: a missing table (migration not applied yet), a duplicate or any error is ignored.
 */
export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "onboarding-event", 30, 60);
  if (limited) return limited;
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) return done();

    const text = await request.text();
    if (text.length > 200) return done();
    let step: unknown;
    try { step = (JSON.parse(text) as { step?: unknown })?.step; } catch { return done(); }
    if (!isOnboardingEventStep(step)) return done();

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return done();

    let organizationId: string | null = null;
    if (onboardingStepNeedsCompany(step)) {
      // Same company choice as getActiveWorkspace (first active membership).
      const { data: membership } = await supabase
        .from("organization_members")
        .select("organization_id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      organizationId = membership?.organization_id ?? null;
      if (!organizationId) return done();
    }

    // user_id is filled by the database (auth.uid()); duplicates hit the unique index and are ignored.
    await supabase.from("onboarding_events").insert({ organization_id: organizationId, step });
  } catch {
    // Ignored on purpose.
  }
  return done();
}
