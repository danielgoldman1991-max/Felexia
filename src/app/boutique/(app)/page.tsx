import { SaleDesk } from "@/components/shop/sale-desk";
import { MigrationBanner } from "@/components/shop/shop-screens";
import { checkoutShopTicket } from "@/lib/shop/actions";
import { isShopOwnerRole } from "@shop/core";
import { loadShopScreen } from "@/lib/shop/queries";

export default async function ShopRegisterPage() {
  const data = await loadShopScreen();
  return (
    <>
      <MigrationBanner missing={data.missing} />
      <SaleDesk
        organizationId={data.organizationId}
        products={data.products}
        customers={data.customers}
        seller={data.seller}
        pricesIncludeTax={data.pricesIncludeTax}
        width={data.width}
        rates={data.rates}
        session={data.session}
        settingsHref={isShopOwnerRole(data.role) ? "/boutique/parametres" : null}
        onCheckout={checkoutShopTicket}
      />
    </>
  );
}
