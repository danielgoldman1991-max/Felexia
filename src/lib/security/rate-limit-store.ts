import { createHash } from "node:crypto";
import { isRateLimited } from "@/lib/rate-limit";

export type RateLimitDecision = { allowed: boolean; retryAfter: number };

const RATE_LIMIT_MESSAGE = "Trop de tentatives. Réessayez dans quelques instants.";

let postgresWarningLogged = false;

export function rateLimitIdentity(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

export function rateLimitMessage(): string {
  return RATE_LIMIT_MESSAGE;
}

function memoryDecision(bucket: string, limit: number, windowSeconds: number): RateLimitDecision {
  const decision = isRateLimited(bucket, limit, windowSeconds * 1000);
  const retryAfter = Math.max(1, Math.ceil((decision.resetAt - Date.now()) / 1000));
  return { allowed: decision.allowed, retryAfter };
}

/**
 * Postgres fixed window when the service role and the migration are available.
 * Otherwise the in-memory window is used so a missing table does not block
 * sign-in. Exceeding the limit is a denial either way.
 */
export async function consumeRateLimit(bucket: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return memoryDecision(bucket, limit, windowSeconds);
  }
  try {
    const { createClient } = await import("@/lib/supabase/service");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("consume_rate_limit", {
      p_bucket: bucket,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    const row = data as { allowed?: boolean; retry_after?: number } | null;
    if (error || !row || typeof row.allowed !== "boolean") {
      if (!postgresWarningLogged) {
        postgresWarningLogged = true;
        console.warn("[rate-limit] postgres counter unavailable; using the in-memory window", { code: error?.code ?? "empty" });
      }
      return memoryDecision(bucket, limit, windowSeconds);
    }
    return { allowed: row.allowed, retryAfter: Math.max(1, Number(row.retry_after) || 1) };
  } catch {
    if (!postgresWarningLogged) {
      postgresWarningLogged = true;
      console.warn("[rate-limit] postgres counter unavailable; using the in-memory window");
    }
    return memoryDecision(bucket, limit, windowSeconds);
  }
}
