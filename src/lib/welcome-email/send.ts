import { planPreviewEmail } from "@/lib/security/preview-environment";
import { buildWelcomeEmail } from "@/lib/welcome-email/template";

/**
 * Welcome e-mail, sent once per new real account, right after the company is created (end of onboarding).
 *
 * Inactive until both variables exist (no default values on purpose):
 *   RESEND_API_KEY        Resend API key (already used by the PRO quote alert)
 *   WELCOME_EMAIL_FROM    verified sender, e.g. "Felexia <bienvenue@felexia.pro>"
 * Optional: WELCOME_EMAIL_REPLY_TO (a mailbox the team reads), WELCOME_EMAIL_DISABLED=1 (kill switch).
 *
 * Idempotent: the row in public.welcome_emails (primary key = user id) is claimed BEFORE sending, and the
 * provider call carries an Idempotency-Key, so a retry, a double click or a second company never sends twice.
 * Never retroactive: accounts older than MAX_ACCOUNT_AGE_DAYS are ignored, and nothing is inserted for existing users.
 * Never blocks onboarding: every failure is logged without personal data and swallowed.
 */
export const MAX_ACCOUNT_AGE_DAYS = 3;

export type WelcomeUser = {
  id: string;
  email?: string | null;
  created_at?: string | null;
  app_metadata?: Record<string, unknown> | null;
};

export type WelcomeResult = "sent" | "not_configured" | "not_new_account" | "no_email" | "already_handled" | "unavailable" | "failed";

type ClaimClient = {
  from(table: "welcome_emails"): {
    insert(row: Record<string, unknown>): PromiseLike<{ error: { code?: string; message?: string } | null }>;
    update(values: Record<string, unknown>): { eq(column: string, value: string): PromiseLike<{ error: { code?: string; message?: string } | null }> };
  };
};

export type WelcomeDeps = {
  env?: Record<string, string | undefined>;
  fetcher?: typeof fetch;
  client: ClaimClient;
  now?: Date;
  appUrl: string;
};

export function readWelcomeConfig(env: Record<string, string | undefined> = process.env): { apiKey: string; from: string; replyTo?: string } | null {
  if (env.WELCOME_EMAIL_DISABLED?.trim() === "1") return null;
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.WELCOME_EMAIL_FROM?.trim();
  if (!apiKey || !from) return null;
  const replyTo = env.WELCOME_EMAIL_REPLY_TO?.trim();
  return { apiKey, from, ...(replyTo ? { replyTo } : {}) };
}

export function isNewAccount(createdAt: string | null | undefined, now: Date): boolean {
  const created = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(created)) return false;
  const age = now.getTime() - created;
  return age >= -5 * 60_000 && age <= MAX_ACCOUNT_AGE_DAYS * 86_400_000;
}

export async function sendWelcomeEmail(
  input: { user: WelcomeUser; organizationId: string; organizationName?: string | null; firstName?: string | null },
  deps: WelcomeDeps,
): Promise<WelcomeResult> {
  const { user } = input;
  const now = deps.now ?? new Date();
  const config = readWelcomeConfig(deps.env);
  if (!config) return "not_configured";
  const email = user.email?.trim();
  if (!email) return "no_email";
  if (!isNewAccount(user.created_at, now)) return "not_new_account";
  const delivery = planPreviewEmail([email], deps.env);
  if (!delivery.deliver) {
    console.warn("[WELCOME] preview email suppressed");
    return "not_configured";
  }

  // Claim first: only the request that inserts the row may send.
  const claim = await deps.client.from("welcome_emails").insert({ user_id: user.id, organization_id: input.organizationId, status: "claimed" });
  if (claim.error) {
    if (claim.error.code === "23505") return "already_handled";
    console.warn("[WELCOME] claim unavailable", { code: claim.error.code });
    return "unavailable";
  }

  const mark = (status: "sent" | "failed") =>
    deps.client.from("welcome_emails").update({ status, ...(status === "sent" ? { sent_at: now.toISOString() } : {}) }).eq("user_id", user.id);
  try {
    const provider = String(user.app_metadata?.provider ?? "");
    const message = buildWelcomeEmail({
      appUrl: deps.appUrl,
      email,
      firstName: input.firstName,
      organizationName: input.organizationName,
      usesGoogle: provider === "google",
    });
    const response = await (deps.fetcher ?? fetch)("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}`, "Idempotency-Key": `welcome-${user.id}` },
      body: JSON.stringify({ from: config.from, to: delivery.to, subject: message.subject, html: message.html, text: message.text, ...(config.replyTo ? { reply_to: config.replyTo } : {}) }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`welcome_http_${response.status}`);
    await mark("sent");
    return "sent";
  } catch (error) {
    console.warn("[WELCOME] send failed", { reason: error instanceof Error ? error.message : "unknown" });
    try { await mark("failed"); } catch { /* the claim already prevents a second send */ }
    return "failed";
  }
}
