import { shopPresetById, shopStarterImageUrl } from "./presets";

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
  packQty: string;
  packPrice: string;
  packBarcode: string | null;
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
  prixdevente: "salePrice",
  prixttc: "salePrice",
  pricettc: "salePrice",
  price: "salePrice",
  saleprice: "salePrice",
  salepricettc: "salePrice",
  prixachat: "purchasePrice",
  purchaseprice: "purchasePrice",
  tva: "taxRate",
  tax: "taxRate",
  taux: "taxRate",
  tauxtva: "taxRate",
  tvarate: "taxRate",
  taxrate: "taxRate",
  vat: "taxRate",
  vatrate: "taxRate",
  unite: "unit",
  unit: "unit",
  stock: "stock",
  quantite: "stock",
  qte: "stock",
  qty: "stock",
  seuil: "minStock",
  minstock: "minStock",
  categorie: "category",
  category: "category",
  packqty: "packQty",
  qtepack: "packQty",
  colis: "packQty",
  packprice: "packPrice",
  prixpack: "packPrice",
  prixcolis: "packPrice",
  packbarcode: "packBarcode",
  codepack: "packBarcode",
};

export function normalizeShopUnit(value: string): string {
  const folded = foldHeader(value);
  if (["kg", "kilo", "kilos", "kilogramme", "kilogrammes"].includes(folded)) return "kg";
  if (["g", "gr", "gramme", "grammes"].includes(folded)) return "g";
  if (["l", "lt", "litre", "litres", "liter"].includes(folded)) return "L";
  return "pièce";
}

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
      salePrice: "",
      purchasePrice: "0",
      taxRate: "",
      unit: "pièce",
      stock: "",
      minStock: "0",
      category: "",
      packQty: "",
      packPrice: "",
      packBarcode: null,
    };
    columns.forEach((column, cellIndex) => {
      if (!column) return;
      const value = cells[cellIndex] ?? "";
      if (column === "sku" || column === "barcode" || column === "packBarcode") row[column] = value || null;
      else if (column === "unit") row.unit = normalizeShopUnit(value);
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

export const PRODUCT_CSV_TEMPLATE = "nom;catégorie;prix_ttc;tva;unité;code-barres;qté pack;prix pack;code pack;stock\nŒuf;Épicerie;1,50;0;pièce;6110000000017;30;42;6110000003018;120\nOlives noires;Épicerie;45;20;kg;;;;;8\n";

export type ScaleBarcode = { plu: string; grams: number | null; priceCentimes: number | null };

/** EAN-13 prefixed with 2. 22 embeds a price in centimes; any other 2 embeds a weight in grams. */
export function decodeScaleBarcode(code: string): ScaleBarcode | null {
  const digits = normalizeScannerCode(code).replace(/\D/g, "");
  if (digits.length !== 13 || !digits.startsWith("2")) return null;
  const plu = digits.slice(2, 7);
  const payload = Number(digits.slice(7, 12));
  if (!plu || !Number.isFinite(payload) || payload < 0) return null;
  if (digits.startsWith("22")) return { plu, grams: null, priceCentimes: payload };
  return { plu, grams: payload, priceCentimes: null };
}

export function productMatchesScalePlu(barcode: string | null | undefined, plu: string): boolean {
  const stored = normalizeScannerCode(barcode ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (!stored || !plu) return false;
  return stored === plu || stored.startsWith(`21${plu}`) || stored.startsWith(`22${plu}`);
}

/** A ceiling of 0 allows no credit. Any addition above the ceiling is refused. */
export function creditExceedsLimit(limitCentimes: number, balanceCentimes: number, addedCentimes: number): boolean {
  return addedCentimes > 0 && balanceCentimes + addedCentimes > Math.max(0, limitCentimes);
}

/** Credit that a positive sale will post: an explicit credit payment plus any unpaid remainder. A return posts none. */
export function creditToPostCentimes(totalCentimes: number, payments: { method: string; amountCentimes: number }[]): number {
  if (!Number.isFinite(totalCentimes) || totalCentimes <= 0) return 0;
  const amounts = payments.map((payment) => Math.max(0, Math.round(payment.amountCentimes)));
  const explicit = payments.reduce((sum, payment, index) => sum + (payment.method === "credit" ? amounts[index] ?? 0 : 0), 0);
  const paid = amounts.reduce((sum, amount) => sum + amount, 0);
  return explicit + Math.max(0, Math.round(totalCentimes) - paid);
}

/** An empty code is a missing confirmation, including when the server answers SHOP_CREDIT_LIMIT or SHOP_PIN_INVALID. */
export function managerPromptForError(code: string, sentPin: boolean): "confirm" | "invalid" | "locked" | "limit" | null {
  if (code === "lock.locked" || code.startsWith("lock.locked")) return "locked";
  if (code === "lock.manager" || code === "lock.required") return "confirm";
  if (!sentPin && (code === "sale.limit" || code.startsWith("lock.invalid"))) return "confirm";
  if (code.startsWith("lock.invalid")) return "invalid";
  if (code === "sale.limit") return "limit";
  return null;
}

export type ImportTally = { created: number; updated: number; skipped: number; errors: { line: number; message: string }[] };

/** Slices of a file, including a short last batch. 21 rows of 20 become 0–20 then 20–21. */
export function importBatchSpans(total: number, size: number): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = [];
  const step = Math.max(1, size);
  for (let start = 0; start < total; start += step) spans.push({ start, end: Math.min(start + step, total) });
  return spans;
}

export function combineImportResults(batches: ImportTally[]): ImportTally {
  return batches.reduce<ImportTally>((sum, batch) => ({
    created: sum.created + batch.created,
    updated: sum.updated + batch.updated,
    skipped: sum.skipped + batch.skipped,
    errors: [...sum.errors, ...batch.errors],
  }), { created: 0, updated: 0, skipped: 0, errors: [] });
}

export function importSummaryLine(tally: ImportTally, labels: { created: string; updated: string; skipped: string }): string {
  return `${tally.created} ${labels.created} · ${tally.updated} ${labels.updated} · ${tally.skipped} ${labels.skipped}`;
}

export function vatLetter(rate: number): string {
  if (rate === 20) return "A";
  if (rate === 10) return "B";
  if (rate === 14) return "C";
  if (rate === 7) return "D";
  if (rate === 0) return "E";
  return String(rate);
}

export function vatLegend(rates: number[]): string {
  return [...new Set(rates)].sort((left, right) => right - left).map((rate) => {
    const letter = vatLetter(rate);
    return rate === 0 ? `${letter}: Exonéré` : `${letter}: TVA ${rate} %`;
  }).join(" · ");
}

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
  const resolved = shopPresetById(businessType);
  const preferred = [
    ...(resolved?.categories.map((category) => category.name) ?? []),
    ...(PRESET_CATEGORY_ORDER[resolved?.id ?? businessType ?? ""] ?? []),
  ];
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
  return Boolean(match && match[1].toLowerCase() === organizationId.toLowerCase());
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

/** Build a public Storage URL for a shop photo. A stored URL is used only when it belongs to this project and this bucket. Starter art is a same-origin path. */
export function shopProductImageUrl(input: {
  supabaseUrl: string;
  organizationId?: string | null;
  productId?: string | null;
  path?: string | null;
  storedUrl?: string | null;
}): string | null {
  const starter = shopStarterImageUrl(input.path) ?? shopStarterImageUrl(input.storedUrl);
  if (starter) return starter;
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

export function shopErrorKey(message: string): "close.noSession" | "sale.limit" | "sale.stock" | "sale.needCustomer" | "sale.short" | "sale.over" | "common.migration" | "lock.locked" | "lock.title" | "lock.manager" | "lock.invalid" | "receipt.done" | "receipt.parent" | "receipt.line" | "receipt.amount" | "receipt.tender" | null {
  if (message.includes("SHOP_TILL_LOCKED")) return "lock.title";
  if (message.includes("SHOP_PIN_LOCKED")) return "lock.locked";
  if (message.includes("SHOP_MANAGER_REQUIRED") || message.includes("SHOP_MANAGER_PIN")) return "lock.manager";
  if (message.includes("SHOP_PIN_INVALID")) return "lock.invalid";
  if (message.includes("SHOP_SESSION")) return "close.noSession";
  if (message.includes("SHOP_CREDIT_LIMIT")) return "sale.limit";
  if (message.includes("SHOP_STOCK_SHORT")) return "sale.stock";
  if (message.includes("SHOP_CREDIT_CUSTOMER")) return "sale.needCustomer";
  if (message.includes("SHOP_PAYMENT_SHORT")) return "sale.short";
  if (message.includes("SHOP_PAYMENT_OVER") || message.includes("SHOP_CREDIT_OVER")) return "sale.over";
  if (message.includes("SHOP_ALREADY_REFUNDED")) return "receipt.done";
  if (message.includes("SHOP_PARENT")) return "receipt.parent";
  if (message.includes("SHOP_REFUND_LINE")) return "receipt.line";
  if (message.includes("SHOP_REFUND_AMOUNT")) return "receipt.amount";
  if (message.includes("SHOP_REFUND_TENDER")) return "receipt.tender";
  if (/schema cache|PGRST205|could not find the function/i.test(message)) return "common.migration";
  return null;
}
