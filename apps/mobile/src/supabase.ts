import { createClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const shopSupabaseUrl = url;
export const shopSupabase = url && key ? createClient(url, key) : null;
export const shopSupabaseConfigured = Boolean(shopSupabase);
