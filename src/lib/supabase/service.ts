import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";
import { trackWorkspaceMutations } from "@/lib/workspace-memo";

export function createClient() {
  const env = getEnv();

  if (!env.supabaseServiceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is missing. Add it to .env.local for local development and to Vercel Environment Variables for production.",
    );
  }

  return trackWorkspaceMutations(createSupabaseClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }));
}
