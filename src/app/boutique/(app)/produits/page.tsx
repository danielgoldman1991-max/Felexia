import { ProductScreen } from "@/components/shop/shop-screens";
import { loadShopScreen } from "@/lib/shop/queries";

export default async function Page() {
  return <ProductScreen data={await loadShopScreen()} />;
}
