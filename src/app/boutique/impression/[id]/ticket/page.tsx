import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { TicketDocument } from "@/components/shop/ticket-document";
import { createClient } from "@/lib/supabase/server";
import { requireActiveWorkspace } from "@/lib/auth";
import { formatShopDateTime, madToCentimes, type ShopDocumentModel, type ShopLocale } from "@shop/core";
import { shopTicketPageStyle, shopTicketPrintBoot } from "@/lib/shop/ticket-print";
import "@/styles/shop-ticket-print.css";

function TicketPrintFrame({ widthMm, children }: { widthMm: 58 | 80; children: ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: shopTicketPrintBoot(widthMm) }} />
      <style>{shopTicketPageStyle(widthMm)}</style>
      {children}
    </>
  );
}

function fixtureTicket(): ShopDocumentModel {
  return {
    kind: "ticket",
    number: "CS-FIXTURE",
    invoiceNumber: null,
    at: "30/11/2026 20:00",
    widthMm: 80,
    seller: { name: "Café Fixture", ice: "001234567000084", ifNumber: "12345678", rc: null, tp: null, address: "Casablanca" },
    cashierName: "Karim",
    pricesIncludeTax: true,
    customer: null,
    lines: [{ key: "cafe", productId: null, variantId: null, description: "Café", sku: null, barcode: null, unit: null, quantityMilli: 1000, unitPriceCentimes: 1500, discountRate: 0, taxRate: 10, direction: "out", trackStock: false, totalCentimes: 1500 }],
    subtotalCentimes: 1364,
    taxCentimes: 136,
    totalCentimes: 1500,
    payments: [{ method: "cash", amountCentimes: 2000 }],
    changeCentimes: 500,
  };
}

export async function ShopPrint({ id, locale, paper, autoPrint = false }: { id: string; locale: ShopLocale; paper: "thermal" | "a4"; autoPrint?: boolean }) {
  const workspace = await requireActiveWorkspace();
  const supabase = await createClient();
  const { data: ticket } = await supabase.from("shop_tickets").select("id, number, invoice_number, created_at, created_by, kind, total_ttc, tax_total, subtotal_ht, change_amount, prices_include_tax, ticket_width_mm, seller_name, seller_ice, seller_if, seller_rc, seller_tp, seller_address, customer_name, customer_ice, cashier_name").eq("id", id).eq("organization_id", workspace.organization.id).maybeSingle();
  if (!ticket) notFound();
  let cashierName: string | null = typeof ticket.cashier_name === "string" ? ticket.cashier_name : null;
  if (!cashierName && ticket.created_by) {
    const { data: profile } = await supabase.from("profiles").select("full_name, first_name, last_name").eq("id", ticket.created_by).maybeSingle();
    cashierName = profile?.full_name?.trim() || [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() || null;
  }
  const [{ data: lines }, { data: payments }] = await Promise.all([
    supabase.from("shop_ticket_lines").select("id, description, quantity, unit_price, tax_rate, total_ttc, direction").eq("ticket_id", id).order("line_order"),
    supabase.from("shop_payments").select("method, amount").eq("ticket_id", id),
  ]);
  const model: ShopDocumentModel = {
    kind: ticket.invoice_number ? "invoice" : Number(ticket.total_ttc) < 0 ? "credit" : ticket.kind === "quote" ? "quote" : "ticket",
    number: ticket.number ?? "—",
    invoiceNumber: ticket.invoice_number,
    at: formatShopDateTime(ticket.created_at, locale),
    widthMm: ticket.ticket_width_mm === 58 ? 58 : 80,
    seller: { name: ticket.seller_name ?? workspace.organization.name, ice: ticket.seller_ice, ifNumber: ticket.seller_if, rc: ticket.seller_rc, tp: ticket.seller_tp, address: ticket.seller_address },
    cashierName,
    pricesIncludeTax: ticket.prices_include_tax !== false,
    customer: ticket.customer_name ? { name: ticket.customer_name, ice: ticket.customer_ice } : null,
    lines: (lines ?? []).map((line) => ({
      key: line.id,
      productId: null,
      variantId: null,
      description: line.description,
      sku: null,
      barcode: null,
      unit: null,
      quantityMilli: Math.round(Number(line.quantity) * 1000),
      unitPriceCentimes: madToCentimes(line.unit_price),
      discountRate: 0,
      taxRate: Number(line.tax_rate),
      direction: line.direction,
      trackStock: false,
      totalCentimes: madToCentimes(line.total_ttc),
    })),
    subtotalCentimes: madToCentimes(ticket.subtotal_ht),
    taxCentimes: madToCentimes(ticket.tax_total),
    totalCentimes: madToCentimes(ticket.total_ttc),
    payments: (payments ?? []).map((payment) => ({ method: payment.method, amountCentimes: madToCentimes(payment.amount) })),
    changeCentimes: madToCentimes(ticket.change_amount),
  };
  const widthMm = model.widthMm === 58 ? 58 : 80;
  const document = <div className="flex min-h-screen justify-center bg-neutral-200 px-4 py-8 print:block print:bg-white print:p-0"><TicketDocument document={model} locale={locale} paper={paper} autoPrint={autoPrint} /></div>;
  return paper === "thermal" ? <TicketPrintFrame widthMm={widthMm}>{document}</TicketPrintFrame> : document;
}

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string; auto?: string; width?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const locale = query.lang === "ar" ? "ar" : "fr";
  if (id === "fixture" && process.env.SHOP_PRINT_FIXTURE === "1") {
    const widthMm: 58 | 80 = query.width === "58" ? 58 : 80;
    const ticket = { ...fixtureTicket(), widthMm };
    return (
      <TicketPrintFrame widthMm={widthMm}>
        <div className="flex min-h-screen justify-center bg-neutral-200 px-4 py-8 print:block print:bg-white print:p-0">
          <TicketDocument document={ticket} locale={locale} paper="thermal" autoPrint={query.auto === "1"} />
        </div>
      </TicketPrintFrame>
    );
  }
  return ShopPrint({ id, locale, paper: "thermal", autoPrint: query.auto === "1" });
}
