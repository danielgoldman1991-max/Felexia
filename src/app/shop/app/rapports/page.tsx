import { ShopListEmpty } from "@/components/shop/shop-screens";
import { shopFixtureUnsigned } from "@/lib/shop/standalone-preview";
import BoutiqueReports from "@/app/boutique/(app)/rapports/page";

export default async function Page() {
  if (await shopFixtureUnsigned()) return <ShopListEmpty label="list.emptyReports" />;
  return <BoutiqueReports />;
}
