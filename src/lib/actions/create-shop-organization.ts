"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isShopPublic, readShopDatabaseAccess } from "@/lib/feature-flags/shop";

/** Creates a Felexia Shop company. Does not start an Essentiel trial. */
export async function createShopOrganizationAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/shop/connexion");
  const database = await readShopDatabaseAccess(supabase);
  if (!isShopPublic() && !database.publicEnabled && process.env.SHOP_PRINT_FIXTURE !== "1") redirect("/shop/onboarding?error=closed");
  const existing = await supabase.from("organization_members").select("organization_id").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
  if (existing.data?.organization_id) {
    const organization = await supabase.from("organizations").select("product").eq("id", existing.data.organization_id).maybeSingle();
    redirect(organization.data?.product === "shop" ? "/shop/app" : "/dashboard");
  }
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) redirect("/shop/onboarding?error=name");
  const slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "boutique";
  const adminName = (user.user_metadata?.full_name as string | undefined) ?? null;
  const created = await supabase.rpc("create_shop_organization", { p_name: name, p_slug: slug, p_admin_name: adminName });
  const missingRpc = Boolean(created.error && /schema cache|could not find the function|create_shop_organization/i.test(created.error.message));
  const { data: orgId, error } = missingRpc
    ? await supabase.rpc("create_organization_with_owner", { p_name: name, p_slug: slug, p_admin_name: adminName })
    : created;
  if (error || !orgId) redirect("/shop/onboarding?error=create");
  if (missingRpc) {
    const marked = await supabase.from("organizations").update({
      product: "shop",
      shop_addon: false,
      onboarding_completed: true,
      onboarding_completed_at: new Date().toISOString(),
    }).eq("id", orgId);
    if (marked.error && !/column|schema cache/i.test(marked.error.message)) {
      console.error("[shop] product flag", marked.error.message);
    }
  }
  redirect("/shop/onboarding");
}
