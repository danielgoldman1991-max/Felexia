import { shopDeploymentId } from "@/lib/shop/deployment-id";

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { id: shopDeploymentId() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
