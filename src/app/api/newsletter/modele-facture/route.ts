import { handleInvoiceTemplateLead } from "@/lib/newsletter/http";
import { saveInvoiceTemplateLead } from "@/lib/newsletter/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handleInvoiceTemplateLead(request, saveInvoiceTemplateLead);
}
