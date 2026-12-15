import { handleInvoiceTemplateLead } from "@/lib/newsletter/http";
import { saveInvoiceTemplateLead } from "@/lib/newsletter/store";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "invoice-template", 5, 15 * 60);
  if (limited) return limited;
  return handleInvoiceTemplateLead(request, saveInvoiceTemplateLead);
}
