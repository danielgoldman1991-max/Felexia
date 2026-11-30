export type CsvProductRow = {
  sku: string | null;
  name: string;
  barcode: string | null;
  salePrice: string;
  purchasePrice: string;
  taxRate: string;
  unit: string;
  stock: string;
  minStock: string;
  category: string;
};

function foldHeader(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function splitRow(line: string, separator: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else quoted = !quoted;
    } else if (char === separator && !quoted) {
      cells.push(current.trim());
      current = "";
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

const HEADER: Record<string, keyof CsvProductRow> = {
  sku: "sku",
  code: "sku",
  reference: "sku",
  nom: "name",
  name: "name",
  designation: "name",
  barcode: "barcode",
  codebarre: "barcode",
  codebarres: "barcode",
  ean: "barcode",
  prix: "salePrice",
  prixvente: "salePrice",
  saleprice: "salePrice",
  prixachat: "purchasePrice",
  purchaseprice: "purchasePrice",
  tva: "taxRate",
  tax: "taxRate",
  taux: "taxRate",
  unite: "unit",
  unit: "unit",
  stock: "stock",
  seuil: "minStock",
  minstock: "minStock",
  categorie: "category",
  category: "category",
};

export function parseProductCsv(text: string): { rows: CsvProductRow[]; errors: string[] } {
  const source = text.replace(/^\uFEFF/, "").trim();
  if (!source) return { rows: [], errors: ["Fichier vide."] };
  const lines = source.split(/\r?\n/).filter((line) => line.trim());
  const separator = lines[0].includes(";") ? ";" : ",";
  const columns = splitRow(lines[0], separator).map((cell) => HEADER[foldHeader(cell)] ?? null);
  if (!columns.includes("name")) return { rows: [], errors: ["La colonne nom est obligatoire."] };
  const rows: CsvProductRow[] = [];
  const errors: string[] = [];
  for (let index = 1; index < lines.length; index += 1) {
    const cells = splitRow(lines[index], separator);
    const row: CsvProductRow = {
      sku: null,
      name: "",
      barcode: null,
      salePrice: "0",
      purchasePrice: "0",
      taxRate: "",
      unit: "pièce",
      stock: "0",
      minStock: "0",
      category: "",
    };
    columns.forEach((column, cellIndex) => {
      if (!column) return;
      const value = cells[cellIndex] ?? "";
      if (column === "sku" || column === "barcode") row[column] = value || null;
      else row[column] = value;
    });
    if (!row.name) {
      errors.push(`Ligne ${index + 1} : nom manquant.`);
      continue;
    }
    rows.push(row);
  }
  return { rows, errors };
}

export const PRODUCT_CSV_TEMPLATE = "nom;sku;code-barres;prix;prix achat;tva;unité;stock;seuil;catégorie\nCafé grain;CAF-1;6111234567890;90;60;20;kg;5;1;Boissons chaudes\n";

export function shopCategoryKey(value: string | null | undefined): string {
  return (value ?? "").normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("fr");
}

const CAFE_FIRST = ["Boissons chaudes", "Cafés", "Café", "Eau & boissons", "Boissons froides", "Softs", "Viennoiseries"];

const PRESET_CATEGORY_ORDER: Record<string, string[]> = {
  grocery: ["Épicerie", "Boissons", "Hygiène"],
  clothing: ["Homme", "Femme", "Enfant"],
  cafe: CAFE_FIRST,
  restaurant: [...CAFE_FIRST, "Entrées", "Plats", "Desserts"],
  bar: ["Softs", "Alcools", "Cocktails", ...CAFE_FIRST],
  snack: ["Sandwichs", "Accompagnements", "Boissons", ...CAFE_FIRST],
  hotel: ["Chambres", "Restauration", "Minibar", "Services", ...CAFE_FIRST],
};

export function sortShopCategories(names: string[], businessType: string | null | undefined): string[] {
  const preferred = PRESET_CATEGORY_ORDER[businessType ?? ""] ?? [];
  const rank = (name: string) => {
    const index = preferred.findIndex((item) => shopCategoryKey(item) === shopCategoryKey(name));
    return index === -1 ? preferred.length + 1 : index;
  };
  return [...names].sort((left, right) => rank(left) - rank(right) || left.localeCompare(right, "fr", { sensitivity: "base" }));
}

export function kitchenLineLabel(line: unknown): string {
  if (typeof line === "string") {
    const text = line.trim();
    return text.toLocaleLowerCase("fr") === "article" ? "" : text;
  }
  if (!line || typeof line !== "object") return "";
  const row = line as Record<string, unknown>;
  for (const key of ["description", "name", "label", "productName", "product"]) {
    const value = row[key];
    if (typeof value === "string" && value.trim() && value.trim().toLocaleLowerCase("fr") !== "article") return value.trim();
  }
  return "";
}

export function kitchenLineQuantity(line: unknown): number | null {
  if (!line || typeof line !== "object") return null;
  const row = line as Record<string, unknown>;
  const milli = row.quantityMilli ?? row.quantity_milli;
  if (typeof milli === "number" && Number.isFinite(milli) && milli > 0) return milli / 1000;
  const quantity = row.quantity ?? row.qty;
  if (typeof quantity === "number" && Number.isFinite(quantity) && quantity > 0) return quantity;
  return null;
}

export function filterShopTiles<T extends { name: string; sku: string | null; barcode: string | null; category: string | null }>(
  products: T[],
  category: string,
  query: string,
): T[] {
  const selected = shopCategoryKey(category);
  const needle = query.trim().toLocaleLowerCase("fr");
  return products.filter((product) => {
    if (selected && shopCategoryKey(product.category) !== selected) return false;
    if (!needle) return true;
    return [product.name, product.sku, product.barcode].some((value) => value?.toLocaleLowerCase("fr").includes(needle));
  });
}

export function normalizeScannerCode(input: string): string {
  return input.replace(/[\r\n\t]/g, "").trim();
}

/** EAN-13 and UPC-A often differ only by a leading zero. */
export function barcodesMatch(stored: string | null | undefined, scanned: string): boolean {
  const left = normalizeScannerCode(stored ?? "").toLowerCase();
  const right = normalizeScannerCode(scanned).toLowerCase();
  if (!left || !right) return false;
  if (left === right) return true;
  return left.replace(/^0+/, "") === right.replace(/^0+/, "");
}

export type OfflineSale = { clientKey: string; payload: unknown; createdAt: string };

export function mergeOfflineQueue(queue: OfflineSale[], next: OfflineSale): OfflineSale[] {
  return [...queue.filter((item) => item.clientKey !== next.clientKey), next];
}

export function dropOfflineSale(queue: OfflineSale[], clientKey: string): OfflineSale[] {
  return queue.filter((item) => item.clientKey !== clientKey);
}

/** Recover a product VAT rate from its stored prices when no tax row is linked. A missing link must not become the first configured rate. */
export function inferProductTaxRate(ht: number, ttc: number, candidates: number[]): number {
  const options = candidates.filter((rate) => Number.isFinite(rate) && rate >= 0 && rate <= 100);
  if (!(ht > 0) || !(ttc >= ht)) return options.includes(0) ? 0 : 0;
  const raw = ((ttc - ht) / ht) * 100;
  if (!Number.isFinite(raw) || raw < 0.05) return options.includes(0) ? 0 : 0;
  if (options.length === 0) return Math.round(raw * 100) / 100;
  let best = options[0] ?? 0;
  let distance = Math.abs(best - raw);
  for (const rate of options) {
    const gap = Math.abs(rate - raw);
    if (gap < distance) {
      best = rate;
      distance = gap;
    }
  }
  return distance <= 0.75 ? best : Math.round(raw * 100) / 100;
}

export function productInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const source = parts.length > 1 ? parts.slice(0, 2) : parts;
  const letters = source.map((part) => part[0] ?? "").join("");
  return letters.toLocaleUpperCase("fr-MA") || "?";
}

export function productTileHue(name: string): number {
  return [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
}

const SHOP_IMAGE_PATH = /^organizations\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|jpeg|png|webp)$/i;

export function isShopProductImagePath(organizationId: string, path: string): boolean {
  const match = SHOP_IMAGE_PATH.exec(path);
  return Boolean(match && match[1] === organizationId);
}

export const SHOP_PRODUCT_IMAGE_BUCKET = "shop-product-images";

function storageOrigin(supabaseUrl: string): string | null {
  try {
    const url = new URL(supabaseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function shopImageObjectPath(path: string, organizationId?: string | null, productId?: string | null): string | null {
  const clean = path.split("?")[0]?.split("#")[0] ?? "";
  const match = SHOP_IMAGE_PATH.exec(clean);
  if (!match) return null;
  if (organizationId && match[1].toLowerCase() !== organizationId.toLowerCase()) return null;
  if (productId && match[2].toLowerCase() !== productId.toLowerCase()) return null;
  return `organizations/${match[1]}/${match[2]}.${match[3].toLowerCase()}`;
}

/** Build a public Storage URL for a shop photo. A stored URL is used only when it belongs to this project and this bucket. */
export function shopProductImageUrl(input: {
  supabaseUrl: string;
  organizationId?: string | null;
  productId?: string | null;
  path?: string | null;
  storedUrl?: string | null;
}): string | null {
  const origin = storageOrigin(input.supabaseUrl);
  if (!origin) return null;
  const prefix = `${origin}/storage/v1/object/public/${SHOP_PRODUCT_IMAGE_BUCKET}/`;
  let objectPath = input.path ? shopImageObjectPath(input.path, input.organizationId, input.productId) : null;
  if (!objectPath && input.storedUrl?.startsWith(prefix)) {
    let remainder = input.storedUrl.slice(prefix.length);
    try { remainder = decodeURIComponent(remainder); } catch { return null; }
    objectPath = shopImageObjectPath(remainder, input.organizationId, input.productId);
  }
  return objectPath ? `${prefix}${objectPath}` : null;
}

export function shopErrorKey(message: string): "close.noSession" | "sale.limit" | "sale.stock" | "sale.needCustomer" | "sale.short" | "sale.over" | "common.migration" | "lock.locked" | "lock.manager" | "lock.invalid" | null {
  if (message.includes("SHOP_PIN_LOCKED")) return "lock.locked";
  if (message.includes("SHOP_MANAGER_PIN")) return "lock.manager";
  if (message.includes("SHOP_PIN_INVALID")) return "lock.invalid";
  if (message.includes("SHOP_SESSION")) return "close.noSession";
  if (message.includes("SHOP_CREDIT_LIMIT")) return "sale.limit";
  if (message.includes("SHOP_STOCK_SHORT")) return "sale.stock";
  if (message.includes("SHOP_CREDIT_CUSTOMER")) return "sale.needCustomer";
  if (message.includes("SHOP_PAYMENT_SHORT")) return "sale.short";
  if (message.includes("SHOP_PAYMENT_OVER") || message.includes("SHOP_CREDIT_OVER")) return "sale.over";
  if (/schema cache|PGRST205|could not find the function/i.test(message)) return "common.migration";
  return null;
}
