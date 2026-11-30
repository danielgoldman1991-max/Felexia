import "server-only";
import { hasServiceRoleKey } from "@/lib/env";
import { getClientIp } from "@/lib/rate-limit";
import { hashIp } from "@/lib/newsletter/store";
import { createClient as createServiceClient } from "@/lib/supabase/service";
import type { ProQuoteLead } from "@/lib/pro-quote/validate";

export async function saveProQuote(lead: ProQuoteLead, request: Request): Promise<void> {
  if (!hasServiceRoleKey()) {
    const error = new Error("SUPABASE_SERVICE_ROLE_KEY is missing.");
    (error as { code?: string }).code = "CONFIG";
    throw error;
  }
  const userAgent = request.headers.get("user-agent")?.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 300) || null;
  const { error } = await createServiceClient().from("pro_quote_requests").insert({
    full_name: lead.fullName,
    company: lead.company,
    phone: lead.phone,
    email: lead.email,
    team_size: lead.teamSize,
    needs: lead.needs,
    source: "pro-page",
    ip_hash: hashIp(getClientIp(request)),
    user_agent: userAgent,
  });
  if (error) throw error;
}
