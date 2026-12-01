import { ShopPreview } from "@/app/boutique/apercu/preview";
import { readShopLocale } from "@/lib/shop/locale-server";
import BoutiqueRegister from "@/app/boutique/(app)/page";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StandaloneRegisterPage(props: { searchParams: Promise<{ table?: string }> }) {
  if (process.env.SHOP_PRINT_FIXTURE === "1") {
    let signedIn = false;
    try {
      const supabase = await createClient();
      const { data: { user } } = await supabase.auth.getUser();
      signedIn = Boolean(user);
    } catch {
      signedIn = false;
    }
    if (!signedIn) return <ShopPreview locale={await readShopLocale()} view="caisse" embedded />;
  }
  return <BoutiqueRegister {...props} />;
}
