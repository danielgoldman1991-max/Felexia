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

export const PRODUCT_CSV_TEMPLATE = "nom;sku;code-barres;prix;prix achat;tva;unité;stock;seuil\nCafé grain;CAF-1;6111234567890;90;60;20;kg;5;1\n";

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
