import { TicketList } from "@/components/shop/shop-screens";
import { shopFixtureUnsigned } from "@/lib/shop/standalone-preview";
import type { ReportTicket } from "@shop/core";
import BoutiqueTickets from "@/app/boutique/(app)/tickets/page";

const previewTicket: ReportTicket = {
  id: "sale-preview",
  number: "CS-1",
  at: "2026-12-01T12:00:00.000Z",
  status: "paid",
  kind: "sale",
  totalCentimes: 500,
  taxCentimes: 45,
  sessionId: null,
  lines: [{ description: "Eau", quantityMilli: 1000, totalCentimes: 500, costCentimes: 0, direction: "out", productId: "eau", taxRate: 10, discountRate: 0, unit: "pièce", trackStock: false, unitPriceCentimes: 500 }],
  payments: [{ method: "card", amountCentimes: 500 }],
};

export default async function Page() {
  if (await shopFixtureUnsigned()) return <TicketList tickets={[previewTicket]} missing={false} preview />;
  return <BoutiqueTickets />;
}
