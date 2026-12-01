import { SaleDesk } from "@/components/shop/sale-desk";
import { ShopPresetPicker } from "@/components/shop/preset-picker";
import { MigrationBanner } from "@/components/shop/shop-screens";
import { checkoutShopTicket, closeShopTab, saveOpenTab, sendShopCourse } from "@/lib/shop/actions";
import { isShopOwnerRole, shopTillFeatures, type ShopLineDraft, type ShopTicketPayload } from "@shop/core";
import { loadShopScreen } from "@/lib/shop/queries";
import { createClient } from "@/lib/supabase/server";

export default async function ShopRegisterPage({ searchParams }: { searchParams: Promise<{ table?: string }> }) {
  const params = await searchParams;
  const data = await loadShopScreen();
  const supabase = await createClient();
  let table: { id: string; name: string } | null = null;
  let initialLines: ShopLineDraft[] = [];
  if (params.table) {
    const [{ data: row }, { data: tab }] = await Promise.all([
      supabase.from("shop_tables").select("id, name").eq("id", params.table).eq("organization_id", data.organizationId).maybeSingle(),
      supabase.from("shop_tabs").select("lines").eq("organization_id", data.organizationId).eq("table_id", params.table).eq("status", "open").maybeSingle(),
    ]);
    if (row) table = { id: row.id, name: row.name };
    initialLines = Array.isArray(tab?.lines) ? tab.lines.flatMap((line) => {
      if (!line || typeof line !== "object" || !("description" in line)) return [];
      const rowLine = line as Partial<ShopLineDraft>;
      if (!rowLine.description || !rowLine.key) return [];
      return [rowLine as ShopLineDraft];
    }) : [];
  }
  async function checkout(payload: ShopTicketPayload) {
    "use server";
    const result = await checkoutShopTicket(payload);
    if (result.ok && table && payload.status === "paid") {
      const closed = await closeShopTab(table.id);
      if (!closed.ok) return { ...result, warning: closed.error ?? "La table n'a pas été libérée." };
    }
    return result;
  }
  async function send(destination: "kitchen" | "bar", lines: ShopLineDraft[]) {
    "use server";
    if (!table) return { ok: false, error: "floor.empty" };
    const summary = lines.map((line) => ({ description: line.description, quantityMilli: line.quantityMilli }));
    await saveOpenTab(table.id, "", lines);
    return sendShopCourse(table.id, destination, "", summary);
  }
  return (
    <>
      <MigrationBanner missing={data.missing} />
      {isShopOwnerRole(data.role) && !data.businessType ? <ShopPresetPicker current={null} firstRun storedWidth={data.storedTicketWidth} pricesIncludeTax={data.pricesIncludeTax} rates={data.rates} /> : null}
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
        table={table}
        initialLines={initialLines}
        onSend={table ? send : undefined}
        onSaveTab={table ? async (name, parkedLines) => {
          "use server";
          return saveOpenTab(table.id, name, parkedLines);
        } : undefined}
        onCheckout={checkout}
        guide={{ hasProduct: data.products.length > 0, hasPreset: Boolean(data.businessType), hasStaff: data.staff.length > 0, hasSale: data.hasSale }}
        businessType={data.businessType}
        profile={data.profile}
        features={shopTillFeatures(data.profile)}
        hasManager={data.staff.some((person) => person.role === "manager")}
      />
    </>
  );
}
