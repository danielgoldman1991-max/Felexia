"use client";

import { useState } from "react";
import Link from "next/link";
import { bestSellers, dailySales, formatCentimes, grossMargin, stockValue, t, whatsAppReminderUrl, type ReportTicket } from "@shop/core";
import type { DeskCustomer, DeskProduct, ShopRate, ShopScreenData } from "@/lib/shop/queries";
import { closeShopSession, collectShopCredit, createShopCustomer, createShopProduct, importShopProducts, receiveShopStock, saveShopSettings } from "@/lib/shop/actions";
import { useShopLocale } from "@/components/shop/shop-chrome";
import { isShopOwnerRole } from "@shop/core";

function Notice({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm" role="status">{text}</p>;
}

function Field({ label, name, defaultValue = "" }: { label: string; name: string; defaultValue?: string }) {
  return <label className="block text-sm">{label}<input name={name} defaultValue={defaultValue} className="mt-1 h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-3" /></label>;
}

export function MigrationBanner({ missing }: { missing: boolean }) {
  const locale = useShopLocale();
  if (!missing) return null;
  return <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm">{t(locale, "common.migration")}</p>;
}

export function ProductScreen({ data }: { data: ShopScreenData }) {
  const locale = useShopLocale();
  const [message, setMessage] = useState<string | null>(null);
  const owner = isShopOwnerRole(data.role);
  return (
    <div className="space-y-4">
      <MigrationBanner missing={data.missing} />
      {owner ? (
        <form className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-2" action={async (formData) => {
          formData.set("pricesIncludeTax", data.pricesIncludeTax ? "1" : "0");
          const result = await createShopProduct(formData);
          setMessage(result.ok ? t(locale, "product.save") : (result.error ?? ""));
        }}>
          <h2 className="sm:col-span-2 font-semibold">{t(locale, "product.new")}</h2>
          <Field label={t(locale, "product.name")} name="name" />
          <Field label={t(locale, "product.sku")} name="sku" />
          <Field label={t(locale, "product.barcode")} name="barcode" />
          <Field label={t(locale, "product.price")} name="price" />
          <Field label={t(locale, "product.cost")} name="cost" />
          <Field label={t(locale, "product.stock")} name="stock" defaultValue="0" />
          <Field label={t(locale, "product.min")} name="min" defaultValue="0" />
          <label className="text-sm">{t(locale, "product.tax")}<select name="tax" className="mt-1 h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2">{data.rates.map((rate) => <option key={rate.name} value={rate.rate}>{rate.name}</option>)}</select></label>
          <Field label={t(locale, "product.variant")} name="variant" />
          <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)] sm:col-span-2" type="submit">{t(locale, "product.save")}</button>
        </form>
      ) : null}
      {owner ? <label className="block text-sm">{t(locale, "product.import")}<input type="file" accept=".csv,text/csv" className="mt-1 block text-sm" onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const result = await importShopProducts(await file.text(), data.pricesIncludeTax);
        setMessage(result.ok ? `${result.count}` : (result.error ?? ""));
      }} /></label> : null}
      <Notice text={message} />
      <ProductTable products={data.products} />
    </div>
  );
}

export function ProductTable({ products }: { products: DeskProduct[] }) {
  const locale = useShopLocale();
  return (
    <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
      {products.map((product) => (
        <li key={product.key} className="flex items-center justify-between gap-3 px-3 py-3">
          <span><span className="block font-medium">{product.name}</span><span className="text-xs text-[var(--muted)]">{product.sku} {product.barcode}</span></span>
          <span className="text-end text-sm">{formatCentimes(product.priceCentimes, locale)}{product.low ? <span className="block text-xs text-[var(--danger)]">{t(locale, "product.low")}</span> : null}</span>
        </li>
      ))}
    </ul>
  );
}

export function StockScreen({ data }: { data: ShopScreenData }) {
  const locale = useShopLocale();
  const [message, setMessage] = useState<string | null>(null);
  const [productId, setProductId] = useState(data.products[0]?.productId ?? "");
  const value = stockValue(data.products.map((product) => ({ sku: product.sku, name: product.name, quantityMilli: product.stockMilli, costCentimes: product.costCentimes })));
  return (
    <div className="space-y-4">
      <MigrationBanner missing={data.missing} />
      <p className="text-lg font-semibold">{t(locale, "stock.value")} {formatCentimes(value, locale)}</p>
      {isShopOwnerRole(data.role) ? (
        <form className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const product = data.products.find((item) => item.productId === productId);
          const result = await receiveShopStock(productId, product?.variantId ?? null, String(form.get("qty") ?? ""));
          setMessage(result.ok ? t(locale, "stock.receive") : (result.error ?? ""));
        }}>
          <h2 className="font-semibold">{t(locale, "stock.receive")}</h2>
          <select className="h-11 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2" value={productId} onChange={(event) => setProductId(event.target.value)}>
            {data.products.map((product) => <option key={product.key} value={product.productId}>{product.name}</option>)}
          </select>
          <Field label={t(locale, "sale.qty")} name="qty" />
          <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "product.save")}</button>
        </form>
      ) : null}
      <Notice text={message} />
      <ProductTable products={data.products} />
    </div>
  );
}

export function CustomerScreen({ customers, missing }: { customers: DeskCustomer[]; missing: boolean }) {
  const locale = useShopLocale();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <MigrationBanner missing={missing} />
      <form className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-2" action={async (formData) => {
        const result = await createShopCustomer(formData);
        setMessage(result.ok ? t(locale, "customer.save") : (result.error ?? ""));
      }}>
        <Field label={t(locale, "customer.name")} name="name" />
        <Field label={t(locale, "customer.phone")} name="phone" />
        <Field label={t(locale, "customer.ice")} name="ice" />
        <Field label={t(locale, "customer.limit")} name="limit" defaultValue="0" />
        <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)] sm:col-span-2" type="submit">{t(locale, "customer.save")}</button>
      </form>
      <Notice text={message} />
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
        {customers.map((customer) => {
          const link = customer.phone ? whatsAppReminderUrl(customer.phone, `${customer.name} : ${formatCentimes(customer.balanceCentimes, locale)}`) : null;
          return (
            <li key={customer.id} className="space-y-2 px-3 py-3">
              <div className="flex items-center justify-between gap-3"><span className="font-medium">{customer.name}</span><span>{formatCentimes(customer.balanceCentimes, locale)}</span></div>
              <p className="text-xs text-[var(--muted)]">{customer.ice ? `ICE ${customer.ice}` : ""} {t(locale, "customer.limit")} {formatCentimes(customer.limitCentimes, locale)}</p>
              <div className="flex flex-wrap gap-2">
                {link ? <a className="rounded-full border border-[var(--border)] px-3 py-2 text-sm" href={link} target="_blank" rel="noreferrer">{t(locale, "customer.reminder")}</a> : null}
                <form className="flex gap-2" action={async (formData) => {
                  const result = await collectShopCredit(customer.id, String(formData.get("amount") ?? ""), String(formData.get("method") ?? "cash"));
                  setMessage(result.ok ? t(locale, "customer.collect") : (result.error ?? ""));
                }}>
                  <input name="amount" placeholder="0,00" className="h-10 w-24 rounded border border-[var(--border)] px-2" />
                  <select name="method" className="h-10 rounded border border-[var(--border)] px-2"><option value="cash">{t(locale, "sale.cash")}</option><option value="card">{t(locale, "sale.card")}</option><option value="transfer">{t(locale, "sale.transfer")}</option></select>
                  <button className="h-10 rounded bg-[var(--primary)] px-3 text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "customer.collect")}</button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReportScreen({ tickets, products, missing }: { tickets: ReportTicket[]; products: DeskProduct[]; missing: boolean }) {
  const locale = useShopLocale();
  const day = new Date().toISOString().slice(0, 10);
  const daily = dailySales(tickets, day);
  const best = bestSellers(tickets);
  const margin = grossMargin(tickets);
  const value = stockValue(products.map((product) => ({ sku: product.sku, name: product.name, quantityMilli: product.stockMilli, costCentimes: product.costCentimes })));
  return (
    <div className="space-y-4">
      <MigrationBanner missing={missing} />
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4"><h2 className="text-sm text-[var(--muted)]">{t(locale, "report.daily")}</h2><p className="text-2xl font-semibold">{formatCentimes(daily.netCentimes, locale)}</p><p className="text-xs">{t(locale, "report.sales")} {formatCentimes(daily.salesCentimes, locale)} · {t(locale, "report.returns")} {formatCentimes(daily.returnsCentimes, locale)}</p></article>
        <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4"><h2 className="text-sm text-[var(--muted)]">{t(locale, "report.margin")}</h2><p className="text-2xl font-semibold">{formatCentimes(margin.marginCentimes, locale)}</p></article>
        <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4"><h2 className="text-sm text-[var(--muted)]">{t(locale, "stock.value")}</h2><p className="text-2xl font-semibold">{formatCentimes(value, locale)}</p></article>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">{t(locale, "report.best")}</h2>
        <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
          {best.map((row) => <li key={row.description} className="flex justify-between px-3 py-2 text-sm"><span>{row.description}</span><span>{formatCentimes(row.totalCentimes, locale)}</span></li>)}
        </ul>
      </section>
    </div>
  );
}

export function CloseScreen({ missing }: { missing: boolean }) {
  const locale = useShopLocale();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="max-w-md space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" action={async (formData) => {
      const result = await closeShopSession(String(formData.get("counted") ?? ""), String(formData.get("notes") ?? ""));
      setMessage(result.ok ? `${t(locale, "close.difference")} ${formatCentimes(result.differenceCentimes ?? 0, locale)}` : (result.error ?? ""));
    }}>
      <MigrationBanner missing={missing} />
      <h2 className="font-semibold">{t(locale, "nav.close")}</h2>
      <Field label={t(locale, "close.counted")} name="counted" />
      <Field label={locale === "ar" ? "ملاحظة" : "Note"} name="notes" />
      <button className="h-11 w-full rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "close.submit")}</button>
      <Notice text={message} />
    </form>
  );
}

export function SettingsScreen({ data }: { data: ShopScreenData }) {
  const locale = useShopLocale();
  const [rates, setRates] = useState<ShopRate[]>(data.rates);
  const [width, setWidth] = useState<58 | 80>(data.width);
  const [include, setInclude] = useState(data.pricesIncludeTax);
  const [message, setMessage] = useState<string | null>(null);
  return (
    <form className="max-w-xl space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const result = await saveShopSettings(width, include, rates);
      setMessage(result.ok ? t(locale, "settings.save") : (result.error ?? ""));
    }}>
      <MigrationBanner missing={data.missing} />
      <label className="block text-sm">{t(locale, "settings.width")}<select className="mt-1 h-11 w-full rounded border border-[var(--border)] bg-[var(--card)] px-2" value={width} onChange={(event) => setWidth(event.target.value === "58" ? 58 : 80)}><option value={80}>80 mm</option><option value={58}>58 mm</option></select></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={include} onChange={(event) => setInclude(event.target.checked)} />{t(locale, "settings.include")}</label>
      <h2 className="font-semibold">{t(locale, "settings.tax")}</h2>
      {rates.map((rate, index) => (
        <div key={`${rate.name}-${index}`} className="flex gap-2">
          <input className="h-11 flex-1 rounded border border-[var(--border)] px-2" value={rate.name} onChange={(event) => setRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} />
          <input className="h-11 w-24 rounded border border-[var(--border)] px-2" value={String(rate.rate)} onChange={(event) => setRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rate: Number(event.target.value.replace(",", ".")) || 0 } : item))} />
        </div>
      ))}
      <button type="button" className="text-sm font-semibold text-[var(--primary)]" onClick={() => setRates([{ name: "20 %", rate: 20 }, { name: "10 %", rate: 10 }, { name: "Exonéré", rate: 0 }])}>{t(locale, "settings.addRates")}</button>
      <p className="text-xs leading-5 text-[var(--muted)]">{t(locale, "app.fiscal")}</p>
      <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "settings.save")}</button>
      <Notice text={message} />
    </form>
  );
}

export function TicketList({ tickets, missing, quotes = false }: { tickets: ReportTicket[]; missing: boolean; quotes?: boolean }) {
  const locale = useShopLocale();
  const rows = tickets.filter((ticket) => quotes ? ticket.kind === "quote" : ticket.kind !== "quote");
  return (
    <div className="space-y-3">
      <MigrationBanner missing={missing} />
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
        {rows.map((ticket) => (
          <li key={ticket.id} className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
            <span>{ticket.number ?? ticket.status}<span className="block text-xs text-[var(--muted)]">{ticket.at.slice(0, 16).replace("T", " ")}</span></span>
            <span className="text-end">{formatCentimes(ticket.totalCentimes, locale)}{ticket.status === "paid" ? <Link className="block text-[var(--primary)]" href={`/boutique/impression/${ticket.id}/${ticket.totalCentimes < 0 ? "ticket" : "facture"}`}>{t(locale, "sale.print")}</Link> : null}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
