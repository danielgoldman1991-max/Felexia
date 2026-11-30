/** Chrome's print engine ignores `size: 80mm auto` and falls back to A4 or Letter. A named page with an explicit height is what it actually applies. */
export function shopTicketPageName(widthMm: 58 | 80): "shopTicket80" | "shopTicket58" {
  return widthMm === 58 ? "shopTicket58" : "shopTicket80";
}

export function shopTicketPageStyle(widthMm: 58 | 80): string {
  const size = `${widthMm}mm 1000mm`;
  const name = shopTicketPageName(widthMm);
  return [
    `@page { size: ${widthMm}mm auto; margin: 0; }`,
    `@page { size: ${size}; margin: 0; }`,
    `@page ${name} { size: ${size}; margin: 0; }`,
    `html, body { page: ${name}; }`,
    `@media print { html, body { width: ${widthMm}mm !important; max-width: ${widthMm}mm !important; margin: 0 !important; padding: 0 !important; } .shop-print { position: static !important; width: 100% !important; max-width: 100% !important; } }`,
  ].join(" ");
}

export function shopTicketPrintBoot(widthMm: 58 | 80): string {
  const name = shopTicketPageName(widthMm);
  return `document.documentElement.dataset.shopTicket=${JSON.stringify(String(widthMm))};document.documentElement.style.setProperty("page",${JSON.stringify(name)});`;
}
