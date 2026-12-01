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
  await expect(page.getByText("B: TVA 10 %")).toBeVisible();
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

test("la caisse filtre par catégorie et tient dans l'écran", async ({ page }) => {
  const sizes = [
    { width: 360, height: 740, columns: 2 },
    { width: 480, height: 800, columns: 3 },
    { width: 1024, height: 768, columns: 4 },
    { width: 1280, height: 800, columns: 5 },
  ];
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.goto("/boutique/apercu");
    const metrics = await page.evaluate(() => {
      const grid = document.querySelector(".shop-tiles");
      const tile = document.querySelector(".shop-tile");
      const columns = grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length : 0;
      const small = [...document.querySelectorAll("button, a, input, select")].filter((node) => {
        const box = node.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && box.height < 44;
      }).map((node) => `${node.tagName} ${node.textContent?.trim().slice(0, 40)} ${Math.round(node.getBoundingClientRect().width)}x${Math.round(node.getBoundingClientRect().height)}`);
      return {
        columns,
        tileHeight: tile ? Math.round(tile.getBoundingClientRect().height) : 0,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        small,
      };
    });
    expect(metrics.overflow, `${size.width} déborde`).toBe(false);
    expect(metrics.columns, `${size.width} colonnes`).toBe(size.columns);
    expect(metrics.small, `${size.width} cibles`).toEqual([]);
    if (size.width === 360) expect(metrics.tileHeight, "tuile compacte").toBeLessThan(220);
  }
  await page.setViewportSize({ width: 360, height: 740 });
  await page.locator("[data-category='Eau & boissons']").click();
  await expect(page.locator("[data-category='Eau & boissons']")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Eau minérale" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Café grain" })).toHaveCount(0);
  await page.locator("[data-category='']").click();
  await expect(page.getByRole("button", { name: "Café grain" })).toBeVisible();
  await page.getByRole("button", { name: "Eau minérale" }).click();
  await page.getByRole("button", { name: /Ticket/ }).click();
  const drawerOverflow = await page.locator("aside").evaluate((node) => node.scrollWidth > node.clientWidth + 1);
  expect(drawerOverflow).toBe(false);
  await page.getByRole("button", { name: /Encaisser/ }).click();
  await expect(page.getByRole("button", { name: /^Encaisser$/ })).toBeInViewport();
});

test("un ticket 58 mm a sa page et sa largeur", async ({ page }) => {
  await page.goto("/boutique/impression/fixture/ticket?width=58");
  await expect(page.locator("[data-ticket-width='58']")).toBeVisible();
  const html = await page.content();
  expect(html).toContain("@page shopTicket58 { size: 58mm 1000mm; margin: 0; }");
  const box = await page.locator("[data-ticket-width='58']").boundingBox();
  expect(box?.width ?? 0).toBeGreaterThan(180);
  expect(box?.width ?? 0).toBeLessThan(260);
});

test("le panier garde sa largeur à côté de la barre latérale", async ({ page }) => {
  for (const width of [1024, 1280, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/boutique/apercu");
    await page.getByRole("button", { name: "Eau minérale" }).click();
    await page.evaluate(() => {
      const root = document.querySelector(".shop-root");
      if (root instanceof HTMLElement) {
        root.style.boxSizing = "border-box";
        root.style.width = "100%";
        root.style.paddingLeft = "272px";
      }
    });
    const cart = page.locator("aside.shop-cart");
    await expect(cart).toBeVisible();
    const box = await cart.boundingBox();
    expect(box?.width ?? 0, `${width} panier`).toBeGreaterThanOrEqual(340);
    expect(box?.width ?? 0, `${width} panier`).toBeLessThanOrEqual(400);
    expect((box?.x ?? 0) + (box?.width ?? 0), `${width} panier visible`).toBeLessThanOrEqual(width + 1);
    await cart.locator("summary").click();
    const fields = cart.locator("summary + div input");
    await expect(fields).toHaveCount(3);
    const tops = await fields.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    expect(new Set(tops).size, `${width} options empilées`).toBe(3);
    await cart.getByRole("button", { name: /Encaisser/ }).click();
    const credit = page.getByRole("button", { name: "Crédit Kridi" });
    await credit.scrollIntoViewIfNeeded();
    const metrics = await credit.evaluate((node) => {
      const pay = node.parentElement;
      const cartNode = node.closest("aside");
      const box = node.getBoundingClientRect();
      return {
        button: Math.round(box.width),
        pay: pay ? Math.round(pay.getBoundingClientRect().width) : 0,
        cart: cartNode ? Math.round(cartNode.getBoundingClientRect().width) : 0,
        cartClient: cartNode instanceof HTMLElement ? cartNode.clientWidth : 0,
      };
    });
    expect(metrics, `${width} crédit large`).toMatchObject({ button: expect.any(Number) });
    expect(metrics.button, `${width} crédit ${JSON.stringify(metrics)}`).toBeGreaterThan(120);
    await credit.evaluate((node) => node.scrollIntoView({ block: "center", inline: "nearest" }));
    await page.screenshot({ path: `test-results/shop-cart-${width}.png`, fullPage: false });
  }
});

test("une tuile dont le seuil dépasse le stock affiche Stock bas", async ({ page }) => {
  await page.goto("/boutique/apercu");
  const badge = page.locator("[data-stock-badge='low']");
  await expect(badge).toBeVisible();
  await expect(badge).toHaveText("Stock bas");
});
