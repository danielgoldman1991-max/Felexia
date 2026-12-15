import { hasAuthSessionCookie } from "@/lib/newsletter/audience";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, "newsletter-audience", 60, 60);
  if (limited) return limited;
  return Response.json(
    { signedIn: hasAuthSessionCookie(request.headers.get("cookie")) },
    { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } },
  );
}
