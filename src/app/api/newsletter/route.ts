import { handleNewsletterSignup } from "@/lib/newsletter/http";
import { saveNewsletter } from "@/lib/newsletter/store";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "newsletter", 5, 15 * 60);
  if (limited) return limited;
  return handleNewsletterSignup(request, saveNewsletter);
}
