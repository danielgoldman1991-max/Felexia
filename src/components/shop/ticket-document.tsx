"use client";

import { useEffect } from "react";
import { amountInWords, formatCentimes, paymentLabel, t, vatSlices, type ShopDocumentModel, type ShopLocale } from "@shop/core";

export function TicketDocument({ document, locale, paper, autoPrint = false }: { document: ShopDocumentModel; locale: ShopLocale; paper: "thermal" | "a4"; autoPrint?: boolean }) {
  const title = document.kind === "invoice" ? "doc.invoice" : document.kind === "quote" ? "doc.quote" : document.kind === "credit" ? "doc.credit" : "doc.ticket";
  const widthMm = document.widthMm === 58 ? 58 : 80;
  const width = paper === "thermal" ? `${widthMm}mm` : "210mm";
  const taxes = vatSlices(document.lines, document.pricesIncludeTax !== false);
  useEffect(() => {
    if (!autoPrint) return;
    const timer = window.setTimeout(() => window.print(), 300);
    return () => window.clearTimeout(timer);
  }, [autoPrint]);
  return (
    <article dir={locale === "ar" ? "rtl" : "ltr"} lang={locale === "ar" ? "ar" : "fr"} className="shop-print mx-auto bg-white p-4 text-black" style={{ width, maxWidth: "100%" }}>
      <style>{`@page { size: ${paper === "thermal" ? `${widthMm}mm auto` : "A4"}; margin: ${paper === "thermal" ? "0" : "12mm"}; } @media print { body * { visibility: hidden !important; } .shop-print, .shop-print * { visibility: visible !important; } .shop-print { position: static; left: auto; top: auto; width: ${paper === "thermal" ? `${widthMm}mm` : "210mm"}; max-width: ${paper === "thermal" ? `${widthMm}mm` : "210mm"}; margin: 0; } .no-print { display: none !important; } html, body { width: ${paper === "thermal" ? `${widthMm}mm` : "auto"} !important; max-width: ${paper === "thermal" ? `${widthMm}mm` : "none"} !important; margin: 0 !important; background: white; } }`}</style>
      <header className="text-center">
        <p className="text-xs uppercase tracking-wide">{t(locale, title)}</p>
        <h1 className="text-lg font-semibold">{document.seller.name}</h1>
        <p className="text-sm">{document.number}{document.invoiceNumber ? ` · ${document.invoiceNumber}` : ""}</p>
        <p className="text-xs">{document.at}</p>
      </header>
      <p className="mt-3 text-xs">{[document.seller.address, document.seller.ice && `ICE ${document.seller.ice}`, document.seller.ifNumber && `IF ${document.seller.ifNumber}`, document.seller.rc && `RC ${document.seller.rc}`, document.seller.tp && `TP ${document.seller.tp}`].filter(Boolean).join(" · ")}</p>
      {document.cashierName ? <p className="text-xs">{t(locale, "doc.cashier")} {document.cashierName}</p> : null}
      {document.customer ? <p className="text-xs">{t(locale, "doc.buyer")} {document.customer.name}{document.customer.ice ? ` · ICE ${document.customer.ice}` : ""}</p> : null}
      <table className="mt-3 w-full text-xs">
        <tbody>
          {document.lines.map((line) => (
            <tr key={line.key} className="border-t border-neutral-300">
              <td className="py-1">{line.direction === "in" ? "− " : ""}{line.description}</td>
              <td className="py-1 text-end">{(line.quantityMilli / 1000).toLocaleString("fr-MA")} × {formatCentimes(line.unitPriceCentimes, locale)}</td>
              <td className="py-1 text-end">{line.taxRate === 0 ? t(locale, "doc.exempt") : `${line.taxRate} %`}</td>
              <td className="py-1 text-end">{formatCentimes(line.totalCentimes, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-sm">{t(locale, "sale.subtotal")} {formatCentimes(document.subtotalCentimes, locale)}</p>
      <p className="text-xs font-semibold">{t(locale, "doc.vat")}</p>
      <ul className="text-xs">
        {taxes.map((slice) => <li key={slice.rate}>{slice.rate === 0 ? t(locale, "doc.exempt") : `${slice.rate} %`} · HT {formatCentimes(slice.htCentimes, locale)} · TVA {formatCentimes(slice.taxCentimes, locale)}</li>)}
      </ul>
      <p className="text-sm">{t(locale, "sale.tax")} {formatCentimes(document.taxCentimes, locale)}</p>
      <p className="text-base font-semibold">{t(locale, "sale.total")} {formatCentimes(document.totalCentimes, locale)}</p>
      <ul className="mt-2 text-xs">
        {document.payments.map((payment, index) => <li key={`${payment.method}-${index}`}>{paymentLabel(locale, payment.method)} · {formatCentimes(payment.amountCentimes, locale)}</li>)}
      </ul>
      {document.changeCentimes > 0 ? <p className="text-xs">{t(locale, "sale.change")} {formatCentimes(document.changeCentimes, locale)}</p> : null}
      <p className="mt-3 text-xs" dir="ltr" lang="fr">{t("fr", "doc.words")} : {amountInWords(document.totalCentimes, "fr")}</p>
      <p className="text-xs" dir="rtl" lang="ar">{t("ar", "doc.words")} : {amountInWords(document.totalCentimes, "ar")}</p>
      <p className="mt-3 text-[10px] leading-4">{t(locale, "app.fiscal")}</p>
      <p className="mt-2 text-center text-sm">{t(locale, "doc.thanks")}</p>
      <button type="button" className="no-print mt-4 h-11 rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" onClick={() => window.print()}>{t(locale, "common.print")}</button>
    </article>
  );
}
