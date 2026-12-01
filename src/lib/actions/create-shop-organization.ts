"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Creates a Felexia Shop company. Does not start an Essentiel trial. */
export async function createShopOrganizationAction(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/shop/connexion");
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2) redirect("/shop/onboarding?error=name");
  const slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "boutique";
  const { data: orgId, error } = await supabase.rpc("create_organization_with_owner", {
    p_name: name,
    p_slug: slug,
    p_admin_name: (user.user_metadata?.full_name as string | undefined) ?? null,
  });
  if (error || !orgId) redirect("/shop/onboarding?error=create");
  const marked = await supabase.from("organizations").update({
    product: "shop",
    shop_addon: false,
    onboarding_completed: true,
    onboarding_completed_at: new Date().toISOString(),
  }).eq("id", orgId);
  if (marked.error && !/column|schema cache/i.test(marked.error.message)) {
    console.error("[shop] product flag", marked.error.message);
  }
  redirect("/shop/onboarding");
}
