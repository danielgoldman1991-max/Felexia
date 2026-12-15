import { after } from "next/server";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";
import { sendProQuoteAlert } from "@/lib/pro-quote/alert";
import { handleProQuote } from "@/lib/pro-quote/http";
import { saveProQuote } from "@/lib/pro-quote/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = await rateLimitResponse(request, "pro-quote", 5, 15 * 60);
  if (limited) return limited;
  return handleProQuote(request, saveProQuote, { notify: (lead) => sendProQuoteAlert(lead), schedule: (task) => after(task) });
}
