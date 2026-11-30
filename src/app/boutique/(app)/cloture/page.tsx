import { CloseScreen } from "@/components/shop/shop-screens";
import { loadShopScreen } from "@/lib/shop/queries";

export default async function Page() {
  const data = await loadShopScreen();
  return <CloseScreen missing={data.missing} session={data.session} />;
}
