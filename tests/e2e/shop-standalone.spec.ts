import { expect, test, type Page } from "@playwright/test";

const LEAKS = ["/dashboard", "/login", "/pricing", "/essentiel", "/pro", "/parametres/abonnement", "/parametres/modules", "/onboarding/entreprise", "/boutique"];

function watch(page: Page) {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.status() < 400 || url.hostname !== "127.0.0.1") return;
    if (url.pathname.startsWith("/shop") || url.pathname.startsWith("/_next") || url.pathname === "/manifest.webmanifest" || url.pathname === "/sw.js") {
      failed.push(`${response.status()} ${url.pathname}`);
    }
  });
  return { errors, failed };
}

function assertClean(bag: { errors: string[]; failed: string[] }) {
  const noise = /favicon|Download the React DevTools|Failed to load resource/i;
  const errors = bag.errors.filter((text) => !noise.test(text));
  expect(errors, errors.join("\n")).toEqual([]);
  expect(bag.failed, bag.failed.join("\n")).toEqual([]);
}

async function assertShopOnly(page: Page) {
  const hrefs = await page.locator("a[href]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href") ?? ""));
  for (const href of hrefs) {
    const path = href.split("?")[0] ?? href;
    for (const leak of LEAKS) {
      expect(path === leak || path.startsWith(`${leak}/`), href).toBeFalsy();
    }
  }
  const text = await page.locator("body").innerText();
  expect(text).not.toContain("Essentiel");
  expect(text).not.toContain("Felexia Pro");
  expect(text).not.toContain("Tableau de bord");
}

test("la vitrine Shop n'envoie pas vers l'ERP", async ({ page }) => {
  const bag = watch(page);
  const response = await page.goto("/shop");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "La caisse de votre commerce, dans la poche." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Connexion" })).toHaveAttribute("href", "/shop/connexion");
  await expect(page.getByRole("link", { name: "Créer une boutique" })).toHaveAttribute("href", "/shop/inscription");
  await assertShopOnly(page);
  assertClean(bag);
});

test("la connexion Shop reste dans la caisse", async ({ page }) => {
  const bag = watch(page);
  const response = await page.goto("/shop/connexion");
  expect(response?.status()).toBe(200);
  await expect(page.locator("input[name='next']")).toHaveValue("/shop/app");
  await expect(page.getByRole("link", { name: "Mot de passe oublié ?" })).toHaveAttribute("href", "/shop/mot-de-passe-oublie");
  await page.goto("/shop/app");
  await expect(page).toHaveURL(/\/shop\/app$/);
  await expect(page.getByRole("banner").getByText("Maison Atlas")).toBeVisible();
  await assertShopOnly(page);
  assertClean(bag);
});

test("le menu de la caisse ne propose que Shop", async ({ page }) => {
  const bag = watch(page);
  await page.goto("/shop/app");
  await page.getByRole("button", { name: "Felexia Shop" }).click();
  const menu = page.getByRole("navigation", { name: "Felexia Shop" });
  await expect(menu.getByRole("link", { name: "Caisse" })).toHaveAttribute("href", "/shop/app");
  await expect(menu.getByRole("link", { name: "Abonnement" })).toHaveAttribute("href", "/shop/app/abonnement");
  await expect(menu.getByRole("link")).toHaveCount(10);
  await assertShopOnly(page);
  const empty: Record<string, string> = {
    "/shop/app/produits": "Aucun article pour le moment.",
    "/shop/app/stock": "Aucun article pour le moment.",
    "/shop/app/clients": "Aucun client pour le moment.",
    "/shop/app/rapports": "Aucune vente à afficher.",
    "/shop/app/parametres": "Aucun membre du personnel pour le moment.",
  };
  for (const path of ["/shop/app/tickets", "/shop/app/produits", "/shop/app/stock", "/shop/app/clients", "/shop/app/rapports", "/shop/app/parametres", "/shop/app/abonnement"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await assertShopOnly(page);
    if (empty[path]) await expect(page.getByText(empty[path])).toBeVisible();
  }
  assertClean(bag);
});

test("une vente de caisse se confirme sans erreur", async ({ page }) => {
  const bag = watch(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/shop/app");
  await page.getByRole("button", { name: /Eau minérale/ }).click();
  await page.getByRole("button", { name: /^Encaisser/ }).click();
  await page.getByRole("button", { name: "Montant exact" }).click();
  await page.locator(".shop-sheet").getByRole("button", { name: "Encaisser" }).click();
  await expect(page.getByText("Monnaie à rendre")).toBeVisible();
  await assertShopOnly(page);
  assertClean(bag);
});

test("aucune page shop ne propose un lien hors de la caisse", async ({ page }) => {
  const pages = ["/shop/app", "/shop/app/tickets", "/shop/app/produits", "/shop/app/stock", "/shop/app/clients", "/shop/app/rapports", "/shop/app/parametres", "/shop/app/abonnement", "/shop/app/salle", "/shop/app/cuisine", "/shop/app/devis", "/shop/app/cloture"];
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    const hrefs = await page.locator("a[href]").evaluateAll((nodes) => nodes.map((node) => node.getAttribute("href") ?? ""));
    for (const href of hrefs) {
      if (/^(https?:|mailto:|tel:|data:|#)/.test(href)) continue;
      expect(href.startsWith("/shop"), `${path} -> ${href}`).toBeTruthy();
    }
  }
});

async function assertNamedFields(page: Page, path: string) {
  const missing = await page.locator("input, select, textarea").evaluateAll((nodes) => nodes.flatMap((node) => {
    const id = node.getAttribute("id") ?? "";
    const name = node.getAttribute("name") ?? "";
    if (name.startsWith("$ACTION")) return [];
    return id && name ? [] : [`${node.tagName.toLowerCase()} id=${id || "∅"} name=${name || "∅"}`];
  }));
  expect(missing, `${path}\n${missing.join("\n")}`).toEqual([]);
  const bare = await page.locator("input, select, textarea").evaluateAll((nodes) => nodes.flatMap((node) => {
    const name = node.getAttribute("name") ?? "";
    if (name.startsWith("$ACTION")) return [];
    return node.getAttribute("autocomplete") ? [] : [`${node.tagName.toLowerCase()}#${node.id || name || "?"}`];
  }));
  expect(bare, `${path} autocomplete\n${bare.join("\n")}`).toEqual([]);
  const ids = await page.locator("input[id], select[id], textarea[id]").evaluateAll((nodes) => nodes.map((node) => node.id));
  const duplicated = ids.filter((id, index) => ids.indexOf(id) !== index);
  expect(duplicated, path).toEqual([]);
}

test("chaque champ Shop a un identifiant", async ({ page }) => {
  const pages = ["/shop/connexion", "/shop/inscription", "/shop/mot-de-passe-oublie", "/shop/onboarding", "/shop/app", "/shop/app/tickets", "/shop/app/produits", "/shop/app/stock", "/shop/app/clients", "/shop/app/rapports", "/shop/app/parametres", "/shop/app/abonnement", "/shop/app/salle", "/shop/app/cuisine", "/shop/app/devis", "/shop/app/cloture"];
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await assertNamedFields(page, path);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/shop/app");
  const cafe = page.locator("img[alt='Café grain']");
  await expect(cafe).toBeVisible();
  await expect(cafe).toHaveAttribute("loading", "eager");
  await expect(cafe).toHaveAttribute("fetchpriority", "high");
  await expect(page.locator("link[rel='preload'][as='image'][href='/shop/starters/grocery/cafe.svg']")).toHaveCount(1);
  await page.getByRole("button", { name: "Nom, code ou code-barres" }).click();
  await expect(page.locator("#shop-sale-search")).toBeVisible();
  await page.getByRole("button", { name: /Eau minérale/ }).click();
  await page.getByRole("button", { name: /^Encaisser/ }).click();
  await page.getByRole("button", { name: "Montant exact" }).click();
  await expect(page.locator("#shop-pay-amount-0")).toBeVisible();
  await page.getByRole("button", { name: "Paiement fractionné" }).click();
  await page.locator(".shop-sheet").getByRole("button", { name: "Carte" }).click();
  await expect(page.locator("#shop-pay-amount-1")).toBeVisible();
  await assertNamedFields(page, "/shop/app paiement");
});

test("la langue choisie survit au rechargement", async ({ page }) => {
  const shell = "[data-shop-locale]";
  await page.context().addCookies([{ name: "felexia-shop-test-session", value: "1", url: "http://127.0.0.1:3199/" }]);
  const first = await page.goto("/shop/app");
  expect(await first?.text()).toContain('data-shop-locale="fr"');
  expect(first?.headers()["cache-control"] ?? "").toContain("no-store");
  expect(first?.headers()["cache-control"] ?? "").not.toContain("public");
  await expect(page.locator(shell)).toHaveAttribute("dir", "ltr");
  await page.getByRole("button", { name: "ع", exact: true }).click();
  await expect(page.locator(shell)).toHaveAttribute("dir", "rtl");
  const stored = await page.context().cookies();
  const localeCookie = stored.find((cookie) => cookie.name === "felexia-shop-locale" && cookie.path === "/");
  expect(localeCookie?.value).toBe("ar");
  expect(stored.some((cookie) => cookie.name === "felexia-shop-locale" && cookie.path === "/shop")).toBeFalsy();
  const arabic = await page.reload();
  expect((await arabic?.request().allHeaders())?.cookie ?? "").toContain("felexia-shop-locale=ar");
  expect(await arabic?.text()).toContain('data-shop-locale="ar"');
  expect(await arabic?.text()).toContain('dir="rtl"');
  await expect(page.locator(".shop-root")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("button", { name: "ع", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("فيليكسيا شوب").first()).toBeVisible();
  for (const path of ["/shop/connexion", "/shop/inscription", "/shop/onboarding"]) {
    const response = await page.goto(path);
    expect((await response?.request().allHeaders())?.cookie ?? "", path).toContain("felexia-shop-locale=ar");
    expect(await response?.text(), path).toContain('data-shop-locale="ar"');
    await expect(page.locator(shell)).toHaveAttribute("dir", "rtl");
  }
  await page.goto("/shop/app");
  await page.getByRole("button", { name: "FR", exact: true }).click();
  const french = await page.reload();
  expect((await french?.request().allHeaders())?.cookie ?? "").toContain("felexia-shop-locale=fr");
  expect(await french?.text()).toContain('data-shop-locale="fr"');
  expect(await french?.text()).toContain('dir="ltr"');
  await expect(page.locator(".shop-root")).toHaveAttribute("dir", "ltr");
  await expect(page.locator(".shop-root")).toHaveAttribute("lang", "fr");
  await expect(page.getByRole("button", { name: "FR", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("les modificateurs d'exemple passent en arabe", async ({ page }) => {
  await page.goto("/shop/app");
  await page.getByRole("button", { name: "ع", exact: true }).click();
  await expect(page.getByRole("button", { name: "بدون سكر" })).toBeVisible();
  await expect(page.getByRole("button", { name: "كبير +2" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Carte" })).toHaveCount(0);
});

test("un remboursement refusé ne s'affiche qu'une fois", async ({ page }) => {
  const bag = watch(page);
  await page.goto("/shop/app/tickets");
  await expect(page.getByText("CS-1")).toBeVisible();
  await page.getByRole("button", { name: "Rembourser" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Rembourser" }).click();
  const refusal = page.getByText("Le gérant doit confirmer cette opération.");
  await expect(refusal).toHaveCount(1);
  await expect(page.getByRole("dialog")).toBeVisible();
  await assertShopOnly(page);
  assertClean(bag);
});
