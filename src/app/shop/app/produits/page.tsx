import { ShopListEmpty } from "@/components/shop/shop-screens";
import { shopFixtureUnsigned } from "@/lib/shop/standalone-preview";
import BoutiqueProducts from "@/app/boutique/(app)/produits/page";

export default async function Page() {
  if (await shopFixtureUnsigned()) return <ShopListEmpty label="list.emptyProducts" />;
  return <BoutiqueProducts />;
}
