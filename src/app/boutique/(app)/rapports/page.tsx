import { ReportScreen } from "@/components/shop/shop-screens";
import { loadShopActivity } from "@/lib/shop/queries";

export default async function Page() {
  const { screen, tickets } = await loadShopActivity();
  return <ReportScreen tickets={tickets} products={screen.products} missing={screen.missing} />;
}
