"use client";

import { useMemo, useState } from "react";
import { formatCentimes, priceTicket, t, whatsAppReminderUrl, type ShopCheckoutResult, type ShopDocumentModel, type ShopLineDraft, type ShopLocale, type ShopTicketPayload } from "@shop/core";
import { SaleDesk } from "@/components/shop/sale-desk";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { TicketDocument } from "@/components/shop/ticket-document";
import type { DeskCustomer, DeskProduct } from "@/lib/shop/queries";

const seller = { name: "Maison Atlas", ice: "001234567000084", ifNumber: "12345678", rc: "12345", tp: "45678901", address: "12 rue des Orangers, Casablanca" };

const products: DeskProduct[] = [
  { key: "cafe", productId: "cafe", variantId: null, name: "Café grain", sku: "CAF-1", barcode: "6111234567890", unit: "kg", priceCentimes: 9000, costCentimes: 6000, taxRate: 20, imageUrl: "/shop/starters/grocery/cafe.svg", trackStock: true, stockMilli: 2000, minStockMilli: 1000, low: false, category: "Boissons chaudes", categoryId: "hot" },
  { key: "huile", productId: "huile", variantId: "huile-1l", name: "Huile d'argan · 1 L", sku: "ARG-1", barcode: "6111234567891", unit: "l", priceCentimes: 15000, costCentimes: 9000, taxRate: 20, imageUrl: null, trackStock: true, stockMilli: 800, minStockMilli: 1000, low: true, category: "Épicerie", categoryId: "grocery" },
  { key: "eau", productId: "eau", variantId: null, name: "Eau minérale", sku: "EAU", barcode: "6111234567892", unit: "pièce", priceCentimes: 500, costCentimes: 250, taxRate: 10, imageUrl: null, trackStock: true, stockMilli: 24000, minStockMilli: 3000, low: false, category: "Eau & boissons", categoryId: "water" },
  { key: "savon", productId: "savon", variantId: null, name: "Savon", sku: "SAV", barcode: "6111234567893", unit: "pièce", priceCentimes: 1200, costCentimes: 400, taxRate: 0, imageUrl: null, trackStock: false, stockMilli: 0, minStockMilli: 0, low: false, category: "Hygiène", categoryId: "soap" },
];

const customers: DeskCustomer[] = [
  { id: "amina", name: "Amina Benali", phone: "0612345678", ice: "002345678000012", limitCentimes: 50000, balanceCentimes: 18000 },
];

const sampleLines: ShopLineDraft[] = [
  { key: "l1", productId: "cafe", variantId: null, description: "Café grain", sku: "CAF-1", barcode: null, unit: "kg", quantityMilli: 1000, unitPriceCentimes: 9000, discountRate: 0, taxRate: 20, direction: "out", trackStock: true },
  { key: "l2", productId: "eau", variantId: null, description: "Eau minérale", sku: "EAU", barcode: null, unit: "pièce", quantityMilli: 2000, unitPriceCentimes: 500, discountRate: 0, taxRate: 10, direction: "out", trackStock: true },
];

export function ShopPreview({ locale, view, embedded = false }: { locale: ShopLocale; view: string; embedded?: boolean }) {
  const [documents, setDocuments] = useState<ShopDocumentModel[]>([]);
  const sample = useMemo(() => priceTicket(sampleLines, { pricesIncludeTax: true }), []);
  const sampleDocument: ShopDocumentModel = {
    kind: "invoice",
    number: "CS-2611-00042",
    invoiceNumber: "FS-2611-00042",
    at: "30/11/2026 15:10",
    widthMm: 80,
    seller,
    customer: { name: customers[0].name, ice: customers[0].ice },
    lines: sample.lines,
    subtotalCentimes: sample.subtotalCentimes,
    taxCentimes: sample.taxCentimes,
    totalCentimes: sample.totalCentimes,
    payments: [{ method: "cash", amountCentimes: sample.totalCentimes }],
    changeCentimes: 0,
  };
  async function onCheckout(payload: ShopTicketPayload): Promise<ShopCheckoutResult> {
    const priced = priceTicket(payload.lines, { pricesIncludeTax: payload.pricesIncludeTax, ticketDiscountRate: payload.ticketDiscountRate, ticketDiscountCentimes: payload.ticketDiscountCentimes });
    const number = payload.status === "quoted" ? "DS-2611-00003" : priced.totalCentimes < 0 ? "AS-2611-00002" : "CS-2611-00043";
    setDocuments((current) => [...current, {
      kind: payload.issueInvoice ? "invoice" : payload.status === "quoted" ? "quote" : priced.totalCentimes < 0 ? "credit" : "ticket",
      number, invoiceNumber: payload.issueInvoice ? "FS-2611-00043" : null, at: "30/11/2026", widthMm: 80, seller,
      customer: customers.find((item) => item.id === payload.customerId) ? { name: customers[0].name, ice: customers[0].ice } : null,
      lines: priced.lines, subtotalCentimes: priced.subtotalCentimes, taxCentimes: priced.taxCentimes, totalCentimes: priced.totalCentimes,
      payments: payload.payments, changeCentimes: 0,
    }]);
    return { ok: true, number, invoiceNumber: payload.issueInvoice ? "FS-2611-00043" : null, changeCentimes: 0, totalCentimes: priced.totalCentimes };
  }
  const reminder = whatsAppReminderUrl(customers[0].phone ?? "", `${customers[0].name} : ${formatCentimes(customers[0].balanceCentimes, locale)}`);
  const body = (
    <>
        {view === "facture" ? <TicketDocument document={sampleDocument} locale={locale} paper="a4" /> : null}
        {view === "clients" ? (
          <section className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="text-xl font-semibold">{customers[0].name}</h2>
            <p className="mt-2">{t(locale, "customer.balance")} {formatCentimes(customers[0].balanceCentimes, locale)}</p>
            <p className="text-sm text-[var(--muted)]">ICE {customers[0].ice} · {t(locale, "customer.limit")} {formatCentimes(customers[0].limitCentimes, locale)}</p>
            {reminder ? <a className="mt-3 inline-flex h-11 items-center rounded-[var(--radius-md)] border border-[var(--border)] px-4" href={reminder}>{t(locale, "customer.reminder")}</a> : null}
          </section>
        ) : null}
        {view === "cloture" ? (
          <section className="max-w-md space-y-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4">
            <h2 className="text-xl font-semibold">{t(locale, "nav.close")}</h2>
            <p>{t(locale, "close.opening")} {formatCentimes(20000, locale)}</p>
            <p>{t(locale, "close.expected")} {formatCentimes(sample.totalCentimes + 20000, locale)}</p>
            <p>{t(locale, "close.counted")} {formatCentimes(sample.totalCentimes + 20000, locale)}</p>
            <p>{t(locale, "close.difference")} {formatCentimes(0, locale)}</p>
          </section>
        ) : null}
        {view === "caisse" || view === "" ? <SaleDesk organizationId="preview" products={products} customers={customers} seller={seller} pricesIncludeTax width={80} onCheckout={onCheckout} preview businessType="cafe" /> : null}
        {documents[0] && view === "caisse" ? null : null}
    </>
  );
  if (embedded) return body;
  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-6 text-[var(--foreground)]">
      <ShopChrome organization={seller.name} role="owner" initialLocale={locale} preview>
        {body}
      </ShopChrome>
    </main>
  );
}
