import { createClient } from "@/lib/supabase/server";

/** Local shop harness without a signed-in company. Real sessions keep the live pages. */
export async function shopFixtureUnsigned(): Promise<boolean> {
  if (process.env.SHOP_PRINT_FIXTURE !== "1") return false;
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    return !user;
  } catch {
    return true;
  }
}
