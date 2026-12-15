import { NextRequest, NextResponse } from "next/server";
import { handleStripeWebhook } from "@/lib/stripe-webhook";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export async function POST(req: NextRequest) {
  const limited = await rateLimitResponse(req, "stripe-webhook", 120, 60);
  if (limited) return limited;
  try {
    const signature = req.headers.get("stripe-signature");
    if (!signature) {
      return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
    }

    const body = await req.text();
    const result = await handleStripeWebhook(body, signature);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message = (err as Error).message;
    const status = message.includes("signature") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
