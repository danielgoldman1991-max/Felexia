const DEFAULT_PRODUCTION_SUPABASE_URL = "https://ljpeidkggogwafyvqcrz.supabase.co";

export function isPreviewDeployment(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}

function normalizeUrl(value: string): string {
  return value.trim().replace(/\/+$/, "").toLowerCase();
}

let previewDatabaseWarned = false;

/** Logs once when a preview deployment points at the production Supabase project. */
export function warnIfPreviewUsesProductionSupabase(env: Record<string, string | undefined> = process.env): void {
  if (previewDatabaseWarned || !isPreviewDeployment(env)) return;
  const current = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const production = env.FELEXIA_PRODUCTION_SUPABASE_URL?.trim() || DEFAULT_PRODUCTION_SUPABASE_URL;
  if (!current || normalizeUrl(current) !== normalizeUrl(production)) return;
  previewDatabaseWarned = true;
  console.warn(
    "[preview] NEXT_PUBLIC_SUPABASE_URL is the production Supabase project. Preview should use a separate staging project and test keys.",
  );
}

export function assertPreviewStripeSecret(
  secret: string,
  env: Record<string, string | undefined> = process.env,
): void {
  if (!isPreviewDeployment(env)) return;
  const key = secret.trim();
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) {
    throw new Error(
      "Preview deployments must use a Stripe test secret key (sk_test_). A live key (sk_live_) is refused. Set STRIPE_SECRET_KEY on the Vercel Preview environment to a test key.",
    );
  }
}

export type PreviewEmailPlan = {
  deliver: boolean;
  to: string[];
  reason: "production" | "preview-allowed" | "preview-allowlist" | "preview-suppressed";
};

/**
 * Preview does not send Resend mail to the original recipients unless
 * RESEND_ALLOW_PREVIEW=1. An allowlist replaces the recipients. Otherwise
 * the send is suppressed.
 */
export function planPreviewEmail(
  recipients: string[],
  env: Record<string, string | undefined> = process.env,
): PreviewEmailPlan {
  if (!isPreviewDeployment(env)) return { deliver: true, to: recipients, reason: "production" };
  if (env.RESEND_ALLOW_PREVIEW === "1") return { deliver: true, to: recipients, reason: "preview-allowed" };
  const allowlist = (env.RESEND_PREVIEW_ALLOWLIST ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (allowlist.length > 0) return { deliver: true, to: allowlist, reason: "preview-allowlist" };
  return { deliver: false, to: [], reason: "preview-suppressed" };
}
