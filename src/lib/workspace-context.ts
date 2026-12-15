import { createHmac, timingSafeEqual } from "node:crypto";
import { hmacSecretCandidates } from "@/lib/security/hmac-secret";

/**
 * Identity the proxy already resolved (session claims + active membership), handed
 * to the page through two request headers so the page does not repeat the lookups.
 *
 * Trust model:
 * - the proxy deletes both headers from every incoming request it handles, so a
 *   browser can never set them on a proxied route;
 * - the context is HMAC-signed with a key derived from a server-only secret, so
 *   a forged or tampered header on a route the proxy does not cover is rejected;
 * - it expires after 2 minutes;
 * - without the secret nothing is issued and the page keeps its full DB path.
 */
export const WORKSPACE_CONTEXT_HEADER = "x-felexia-ctx";
export const WORKSPACE_CONTEXT_SIG_HEADER = "x-felexia-ctx-sig";
export const WORKSPACE_CONTEXT_HEADERS = [WORKSPACE_CONTEXT_HEADER, WORKSPACE_CONTEXT_SIG_HEADER] as const;

const MAX_AGE_MS = 120_000;

export type WorkspaceContext = {
  v: 1;
  uid: string;
  email: string | null;
  orgId: string;
  orgName: string;
  orgSlug: string;
  role: string | null;
  product: unknown;
  shopAddon: boolean | null;
  iat: number;
};

function signingKeys(): Buffer[] {
  return hmacSecretCandidates().map((secret) => createHmac("sha256", secret).update("felexia-workspace-context-v1").digest());
}

function sign(payload: string, key: Buffer): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function issueWorkspaceContext(input: Omit<WorkspaceContext, "v" | "iat">, now = Date.now()): { payload: string; sig: string } | null {
  const key = signingKeys()[0];
  if (!key) return null;
  const payload = Buffer.from(JSON.stringify({ ...input, v: 1, iat: now } satisfies WorkspaceContext)).toString("base64url");
  return { payload, sig: sign(payload, key) };
}

export function readWorkspaceContext(payload: string | null | undefined, sig: string | null | undefined, now = Date.now()): WorkspaceContext | null {
  if (!payload || !sig) return null;
  const keys = signingKeys();
  if (keys.length === 0) return null;
  const given = Buffer.from(sig);
  const matches = keys.some((key) => {
    const expected = Buffer.from(sign(payload, key));
    return expected.length === given.length && timingSafeEqual(expected, given);
  });
  if (!matches) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as WorkspaceContext;
    if (parsed.v !== 1 || !parsed.uid || !parsed.orgId || typeof parsed.iat !== "number") return null;
    if (now - parsed.iat > MAX_AGE_MS || parsed.iat - now > 5_000) return null;
    return parsed;
  } catch {
    return null;
  }
}
