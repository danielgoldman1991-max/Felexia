import { handleGuideRedeem } from "@/lib/newsletter/http";
import { redeemGuideAccess } from "@/lib/newsletter/store";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "guides-access", 10, 15 * 60);
  if (limited) return limited;
  return handleGuideRedeem(request, redeemGuideAccess);
}
