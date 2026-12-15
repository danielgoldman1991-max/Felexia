import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublicEnv } from "@/lib/env";
import { rateLimitResponse } from "@/lib/security/http-rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const limited = await rateLimitResponse(request, "health", 120, 60);
  if (limited) return limited;
  let databaseReady = false;
  try {
    const { supabaseUrl, supabaseAnonKey } = requireSupabasePublicEnv();
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error } = await supabase
      .from("subscription_plans")
      .select("id")
      .limit(1)
      .abortSignal(AbortSignal.timeout(5000));
    databaseReady = !error;
    if (error) console.error("[HEALTH] database probe failed", { code: error.code });
  } catch {
    console.error("[HEALTH] database probe unavailable");
  }
  return Response.json(
    {
      status: databaseReady ? "ok" : "unavailable",
      app: "Felexia",
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
      checks: { database: databaseReady ? "ok" : "unavailable" },
    },
    {
      status: databaseReady ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
