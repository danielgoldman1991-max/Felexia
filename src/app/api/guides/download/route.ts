import { downloadSecrets } from "@/lib/guides/download-token";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";
import { handleGuideDownload } from "@/lib/guides/download-http";
import { readGuidePdf } from "@/lib/guides/files";
import { grantIsActive } from "@/lib/newsletter/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, "guides-download", 30, 15 * 60);
  if (limited) return limited;
  return handleGuideDownload(request, {
    secret: downloadSecrets(),
    grantActive: grantIsActive,
    readFile: readGuidePdf,
  });
}
