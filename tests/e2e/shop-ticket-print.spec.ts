import { expect, test } from "@playwright/test";

function pdfPageWidthMm(pdf: Buffer): number {
  const source = pdf.toString("latin1");
  const box = source.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/);
  expect(box, "MediaBox").not.toBeNull();
  const points = Number(box?.[1]);
  return (points * 25.4) / 72;
}

test("le ticket thermique sort sur une page de 80 mm", async ({ page }) => {
  await page.goto("/boutique/impression/fixture/ticket");
  await expect(page.locator("[data-ticket-width='80']")).toBeVisible();
  const html = await page.content();
  expect(html).toContain("@page { size: 80mm auto; margin: 0; }");
  expect(html).toContain("@page shopTicket80 { size: 80mm 1000mm; margin: 0; }");
  const pageName = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("page").trim());
  expect(pageName).toBe("shopTicket80");
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const widthMm = pdfPageWidthMm(pdf);
  console.log(`SHOP_TICKET_PDF_WIDTH_MM ${widthMm.toFixed(2)}`);
  expect(widthMm).toBeGreaterThan(78);
  expect(widthMm).toBeLessThan(82);
});

test("une tuile dont le seuil dépasse le stock affiche Stock bas", async ({ page }) => {
  await page.goto("/boutique/apercu");
  const badge = page.locator("[data-stock-badge='low']");
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText("Stock bas");
});
