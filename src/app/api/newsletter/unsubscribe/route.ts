import { handleUnsubscribe } from "@/lib/newsletter/http";
import { unsubscribeNewsletter } from "@/lib/newsletter/store";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "newsletter-unsubscribe", 10, 15 * 60);
  if (limited) return limited;
  return handleUnsubscribe(request, unsubscribeNewsletter);
}
