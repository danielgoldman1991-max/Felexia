/** Server-rendered print CSS for a thermal ticket. The unnamed @page rule is repeated with !important so the global A4 page does not win. */
export function shopTicketPageStyle(widthMm: 58 | 80): string {
  const size = `${widthMm}mm auto`;
  return [
    `@page { size: ${size}; margin: 0; }`,
    `@page { size: ${size} !important; margin: 0 !important; }`,
    `@media print { html, body { width: ${widthMm}mm !important; max-width: ${widthMm}mm !important; margin: 0 !important; padding: 0 !important; } .shop-print { width: ${widthMm}mm !important; max-width: ${widthMm}mm !important; position: static !important; } }`,
  ].join(" ");
}
