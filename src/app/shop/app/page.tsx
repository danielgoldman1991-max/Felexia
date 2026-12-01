import { ShopPreview } from "@/app/boutique/apercu/preview";
import BoutiqueRegister from "@/app/boutique/(app)/page";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StandaloneRegisterPage(props: { searchParams: Promise<{ table?: string }> }) {
  if (process.env.SHOP_PRINT_FIXTURE === "1") {
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) return <BoutiqueRegister {...props} />;
    } catch {
      return <ShopPreview locale="fr" view="caisse" embedded />;
    }
    return <ShopPreview locale="fr" view="caisse" embedded />;
  }
  return <BoutiqueRegister {...props} />;
}
