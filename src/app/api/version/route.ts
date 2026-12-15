import { shopDeploymentId } from "@/lib/shop/deployment-id";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, "version", 60, 60);
  if (limited) return limited;
  return Response.json(
    { id: shopDeploymentId() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
