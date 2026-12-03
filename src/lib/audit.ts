import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";

type AuditOptions = {
  /** Known actor (the workspace user): skips the session lookup. */
  actorId?: string | null;
};

async function insertAudit(
  organizationId: string,
  action: string,
  entityType: string | undefined,
  entityId: string | undefined,
  metadata: Record<string, unknown> | undefined,
  options: AuditOptions,
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  let actorId = options.actorId;
  if (actorId === undefined) {
    // Local JWT check: no Auth server round trip for an identity the request already proved.
    const { data } = await supabase.auth.getClaims();
    actorId = typeof data?.claims?.sub === "string" ? data.claims.sub : undefined;
  }
  await supabase.from("audit_logs").insert({
    organization_id: organizationId,
    actor_id: actorId ?? undefined,
    table_name: entityType ?? "settings",
    record_id: entityId,
    action,
    changes: metadata ? JSON.parse(JSON.stringify(metadata)) : null,
  });
}

/** Awaited audit write. Failures never block the main flow. */
export async function logAudit(
  organizationId: string,
  action: string,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, unknown>,
  options: AuditOptions = {},
) {
  try {
    const supabase = await createClient();
    await insertAudit(organizationId, action, entityType, entityId, metadata, options, supabase);
  } catch {
    // Silently fail - audit should never block the main flow
  }
}

/**
 * Same entry, written after the response is sent (Next `after()`).
 *
 * Use it only for events whose audit line is informational (a draft or a new
 * client). Financial status changes keep `logAudit` awaited: `after()` runs on the
 * platform's waitUntil, so a function that is killed right after the response
 * could drop the line. The Supabase client (and so the cookies) is created before
 * the response, and outside a Next request the write simply runs inline.
 */
export async function logAuditAfterResponse(
  organizationId: string,
  action: string,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, unknown>,
  options: AuditOptions = {},
) {
  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
  } catch {
    return;
  }
  const write = async () => {
    try {
      await insertAudit(organizationId, action, entityType, entityId, metadata, options, supabase);
    } catch {
      // Silently fail - audit should never block the main flow
    }
  };
  try {
    after(write);
  } catch {
    await write();
  }
}
