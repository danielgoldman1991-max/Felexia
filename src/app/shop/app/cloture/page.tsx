import { ShopListEmpty } from "@/components/shop/shop-screens";
import { shopFixtureUnsigned } from "@/lib/shop/standalone-preview";
import BoutiqueClose from "@/app/boutique/(app)/cloture/page";

export default async function Page() {
  if (await shopFixtureUnsigned()) return <ShopListEmpty label="list.emptyClose" />;
  return <BoutiqueClose />;
}
