import { handleProQuote } from "@/lib/pro-quote/http";
import { saveProQuote } from "@/lib/pro-quote/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return handleProQuote(request, saveProQuote);
}
