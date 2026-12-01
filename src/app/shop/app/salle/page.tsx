import { ShopListEmpty } from "@/components/shop/shop-screens";
import { shopFixtureUnsigned } from "@/lib/shop/standalone-preview";
import BoutiqueFloor from "@/app/boutique/(app)/salle/page";

export default async function Page() {
  if (await shopFixtureUnsigned()) return <ShopListEmpty label="list.emptyFloor" />;
  return <BoutiqueFloor />;
}
