import { TicketList } from "@/components/shop/shop-screens";
import { loadShopActivity } from "@/lib/shop/queries";

export default async function Page() {
  const { screen, tickets } = await loadShopActivity();
  return <TicketList tickets={tickets} missing={screen.missing} quotes />;
}
