import { after } from "next/server";
import { sendProQuoteAlert } from "@/lib/pro-quote/alert";
import { handleProQuote } from "@/lib/pro-quote/http";
import { saveProQuote } from "@/lib/pro-quote/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handleProQuote(request, saveProQuote, { notify: (lead) => sendProQuoteAlert(lead), schedule: (task) => after(task) });
}
