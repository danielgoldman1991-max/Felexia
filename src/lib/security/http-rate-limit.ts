import { getClientIp } from "@/lib/rate-limit";
import { consumeRateLimit, rateLimitIdentity, rateLimitMessage } from "@/lib/security/rate-limit-store";

export async function rateLimitResponse(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
): Promise<Response | null> {
  const decision = await consumeRateLimit(`${scope}:ip:${rateLimitIdentity(getClientIp(request))}`, limit, windowSeconds);
  if (decision.allowed) return null;
  return Response.json(
    { error: rateLimitMessage() },
    {
      status: 429,
      headers: {
        "Cache-Control": "no-store",
        "Retry-After": String(decision.retryAfter),
      },
    },
  );
}
