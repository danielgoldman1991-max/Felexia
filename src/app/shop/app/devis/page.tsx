import { ShopListEmpty } from "@/components/shop/shop-screens";
import { shopFixtureUnsigned } from "@/lib/shop/standalone-preview";
import BoutiqueQuotes from "@/app/boutique/(app)/devis/page";

export default async function Page() {
  if (await shopFixtureUnsigned()) return <ShopListEmpty label="list.emptyQuotes" />;
  return <BoutiqueQuotes />;
}
