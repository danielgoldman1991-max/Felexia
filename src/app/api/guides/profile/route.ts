import { handleGuideProfile } from "@/lib/newsletter/http";
import { saveGuideProfile } from "@/lib/newsletter/store";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "guides-profile", 10, 15 * 60);
  if (limited) return limited;
  return handleGuideProfile(request, saveGuideProfile);
}
