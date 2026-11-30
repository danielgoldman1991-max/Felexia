import { CustomerScreen } from "@/components/shop/shop-screens";
import { loadShopScreen } from "@/lib/shop/queries";

export default async function Page() {
  const data = await loadShopScreen();
  return <CustomerScreen customers={data.customers} missing={data.missing} />;
}
