import { clientAddress } from "@/lib/security/client-address";

export type LoginEventName = "sign_in" | "sign_in_failed" | "sign_out" | "password_reset";

/** Best-effort journal. A missing table or service key never blocks authentication. */
export async function recordLoginEvent(input: {
  event: LoginEventName;
  userId?: string | null;
  organizationId?: string | null;
}): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  try {
    const { ip, userAgent } = await clientAddress();
    const { createClient } = await import("@/lib/supabase/service");
    const supabase = createClient();
    const { error } = await supabase.rpc("record_auth_login_event", {
      p_user_id: input.userId || null,
      p_organization_id: input.organizationId || null,
      p_event: input.event,
      p_ip: ip,
      p_user_agent: userAgent,
    });
    if (error) console.warn("[auth] login journal skipped", { code: error.code, event: input.event });
  } catch {
    console.warn("[auth] login journal skipped", { event: input.event });
  }
}
