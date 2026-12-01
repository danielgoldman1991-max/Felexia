import { redirect } from "next/navigation";
import { ShopPresetPicker } from "@/components/shop/preset-picker";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { ShopOnboardingForm } from "@/components/shop/shop-screens";
import { createClient } from "@/lib/supabase/server";
import { readShopLocale } from "@/lib/shop/locale-server";

export const dynamic = "force-dynamic";

export default async function ShopOnboardingPage() {
  let user: { id: string } | null = null;
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;
  try {
    supabase = await createClient();
    user = (await supabase.auth.getUser()).data.user;
  } catch (error) {
    const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest?: string }).digest) : "";
    if (digest.includes("NEXT_REDIRECT")) throw error;
  }
  if (!user && process.env.SHOP_PRINT_FIXTURE !== "1") redirect("/shop/connexion");
  const membership = user && supabase
    ? await supabase.from("organization_members").select("organization_id").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle()
    : { data: null };
  const organizationId = membership.data?.organization_id ?? null;
  let businessType: string | null = null;
  if (organizationId && supabase) {
    const organization = await supabase.from("organizations").select("product").eq("id", organizationId).maybeSingle();
    const missingProduct = Boolean(organization.error && /column|schema cache/i.test(organization.error.message));
    if (missingProduct || organization.data?.product !== "shop") redirect("/dashboard");
    const settings = await supabase.from("shop_settings").select("business_type").eq("organization_id", organizationId).maybeSingle();
    businessType = settings.data?.business_type ?? null;
    if (businessType) redirect("/shop/app");
  }
  return (
    <ShopChrome organization="Felexia Shop" role="owner" initialLocale={await readShopLocale()} standalone>
      {organizationId ? (
        <ShopPresetPicker current={null} firstRun storedWidth={null} pricesIncludeTax rates={[{ name: "TVA 20 %", rate: 20 }, { name: "TVA 10 %", rate: 10 }, { name: "Exonéré", rate: 0 }]} />
      ) : (
        <ShopOnboardingForm />
      )}
    </ShopChrome>
  );
}
