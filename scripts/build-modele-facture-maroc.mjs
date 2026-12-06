/**
 * Rebuilds the public invoice template (Excel + blank PDF).
 * Example names and numbers are fictional.
 * Run: node scripts/build-modele-facture-maroc.mjs
 */
import { crc32, inflateSync, deflateSync } from "node:zlib";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "modeles");
const logoPath = path.join(root, "public", "brand", "felexiaerp-logo-horizontal.png");
const BLUE = "2454D8";
const INK = "14213D";

const SELLER = {
  name: "Atelier Nour Démo SARL",
  address: "12, rue des Oliviers, exemple, 20000 Casablanca",
  ice: "001234567000084",
  iff: "12345678",
  rc: "123456 Casablanca",
};
const CLIENT = {
  name: "Client Atlas Exemple SARL",
  address: "8, boulevard des Modèles, exemple, 10000 Rabat",
  ice: "009876543000015",
};

/** Cube only, from the existing horizontal logo. The wordmark stays out of the file. */
function pictogramPng(buffer) {
  const x0 = 91;
  const y0 = 51;
  const x1 = 249;
  const y1 = 231;
  let pos = 8;
  const parts = [];
  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos);
    const type = buffer.subarray(pos + 4, pos + 8).toString();
    parts.push({ type, data: buffer.subarray(pos + 8, pos + 8 + length) });
    pos += 12 + length;
    if (type === "IEND") break;
  }
  const width = parts[0].data.readUInt32BE(0);
  const height = parts[0].data.readUInt32BE(4);
  const inflated = inflateSync(Buffer.concat(parts.filter((part) => part.type === "IDAT").map((part) => part.data)));
  const rows = [];
  let previous = Buffer.alloc(width * 4);
  let offset = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[offset];
    offset += 1;
    const row = Buffer.from(inflated.subarray(offset, offset + width * 4));
    offset += width * 4;
    if (filter === 1 || filter === 3 || filter === 4) {
      for (let index = 0; index < row.length; index += 1) {
        const left = index >= 4 ? row[index - 4] : 0;
        const up = previous[index];
        const upLeft = index >= 4 ? previous[index - 4] : 0;
        let add = 0;
        if (filter === 1) add = left;
        else if (filter === 3) add = Math.floor((left + up) / 2);
        else {
          const estimate = left + up - upLeft;
          const pa = Math.abs(estimate - left);
          const pb = Math.abs(estimate - up);
          const pc = Math.abs(estimate - upLeft);
          add = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        }
        row[index] = (row[index] + add) & 255;
      }
    } else if (filter === 2) {
      for (let index = 0; index < row.length; index += 1) row[index] = (row[index] + previous[index]) & 255;
    } else if (filter !== 0) {
      throw new Error("Logo PNG filter is not supported.");
    }
    rows.push(row);
    previous = row;
  }
  const cropWidth = x1 - x0 + 1;
  const cropHeight = y1 - y0 + 1;
  const raw = Buffer.alloc((cropWidth * 4 + 1) * cropHeight);
  for (let y = 0; y < cropHeight; y += 1) {
    const start = y * (cropWidth * 4 + 1);
    raw[start] = 0;
    rows[y0 + y].copy(raw, start + 1, x0 * 4, (x1 + 1) * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cropWidth, 0);
  ihdr.writeUInt32BE(cropHeight, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([length, body, checksum]);
  };
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function xml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function colName(index) {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    const remainder = (n - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

function cell(column, row, spec) {
  const ref = `${colName(column)}${row}`;
  const style = spec.style ? ` s="${spec.style}"` : "";
  if (spec.formula) {
    const cached = spec.value === undefined || spec.value === "" ? "" : `<v>${spec.value}</v>`;
    return `<c r="${ref}"${style}><f>${xml(spec.formula)}</f>${cached}</c>`;
  }
  if (spec.number !== undefined) return `<c r="${ref}"${style}><v>${spec.number}</v></c>`;
  return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${xml(spec.text ?? "")}</t></is></c>`;
}

function zipStore(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content);
    const nameBytes = Buffer.from(name);
    const checksum = crc32(data) >>> 0;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

function workbook() {
  const logo = pictogramPng(readFileSync(logoPath));
  const rows = [];
  const push = (row, height, cells) => {
    rows.push(`<row r="${row}"${height ? ` ht="${height}" customHeight="1"` : ""}>${cells.join("")}</row>`);
  };
  push(1, 36, [cell(0, 1, { text: "Felexia — Modèle de facture Maroc", style: 1 })]);
  push(2, 22, [cell(0, 2, { text: "EXEMPLE FICTIF — remplacez ces données avant toute utilisation.", style: 3 })]);
  push(4, 0, [cell(0, 4, { text: "Vendeur", style: 4 })]);
  push(5, 0, [cell(0, 5, { text: "Raison sociale", style: 4 }), cell(1, 5, { text: SELLER.name })]);
  push(6, 0, [cell(0, 6, { text: "Adresse", style: 4 }), cell(1, 6, { text: SELLER.address })]);
  push(7, 0, [cell(0, 7, { text: "ICE (15 chiffres)", style: 4 }), cell(1, 7, { text: SELLER.ice })]);
  push(8, 0, [cell(0, 8, { text: "IF", style: 4 }), cell(1, 8, { text: SELLER.iff })]);
  push(9, 0, [cell(0, 9, { text: "RC", style: 4 }), cell(1, 9, { text: SELLER.rc })]);
  push(11, 0, [cell(0, 11, { text: "Client", style: 4 })]);
  push(12, 0, [cell(0, 12, { text: "Raison sociale", style: 4 }), cell(1, 12, { text: CLIENT.name })]);
  push(13, 0, [cell(0, 13, { text: "Adresse", style: 4 }), cell(1, 13, { text: CLIENT.address })]);
  push(14, 0, [cell(0, 14, { text: "ICE (15 chiffres)", style: 4 }), cell(1, 14, { text: CLIENT.ice })]);
  push(16, 0, [cell(0, 16, { text: "Facture", style: 4 })]);
  push(17, 0, [cell(0, 17, { text: "Numéro", style: 4 }), cell(1, 17, { text: "FAC-EXEMPLE-0001" })]);
  push(18, 0, [cell(0, 18, { text: "Date", style: 4 }), cell(1, 18, { text: "01/12/2026" })]);
  push(19, 0, [cell(0, 19, { text: "Mode de paiement", style: 4 }), cell(1, 19, { text: "Virement" })]);
  push(20, 0, [cell(0, 20, { text: "Échéance", style: 4 }), cell(1, 20, { text: "31/12/2026" })]);
  const headers = ["Désignation", "Quantité", "Prix unitaire HT", "Taux TVA", "Montant HT", "Montant TVA", "Montant TTC"];
  push(22, 22, headers.map((label, index) => cell(index, 22, { text: label, style: 2 })));
  const line = (row, label, qty, price, rate, ht, vat, ttc) => push(row, 20, [
    cell(0, row, { text: label, style: 5 }),
    cell(1, row, { number: qty, style: 6 }),
    cell(2, row, { number: price, style: 7 }),
    cell(3, row, { number: rate, style: 8 }),
    cell(4, row, { formula: `B${row}*C${row}`, value: ht, style: 7 }),
    cell(5, row, { formula: `E${row}*D${row}`, value: vat, style: 7 }),
    cell(6, row, { formula: `E${row}+F${row}`, value: ttc, style: 7 }),
  ]);
  line(23, "Conseil (exemple fictif)", 2, 1500, 0.2, 3000, 600, 3600);
  line(24, "Article démonstration (exemple fictif)", 1, 800, 0.2, 800, 160, 960);
  for (const row of [25, 26, 27]) {
    push(row, 20, [
      cell(0, row, { text: "", style: 5 }),
      cell(1, row, { text: "", style: 6 }),
      cell(2, row, { text: "", style: 7 }),
      cell(3, row, { text: "", style: 8 }),
      cell(4, row, { formula: `IF(OR(B${row}="",C${row}=""),"",B${row}*C${row})`, style: 7 }),
      cell(5, row, { formula: `IF(OR(E${row}="",D${row}=""),"",E${row}*D${row})`, style: 7 }),
      cell(6, row, { formula: `IF(E${row}="","",E${row}+IF(F${row}="",0,F${row}))`, style: 7 }),
    ]);
  }
  push(29, 20, [cell(0, 29, { text: "Total HT", style: 4 }), cell(4, 29, { formula: "SUM(E23:E27)", value: 3800, style: 9 })]);
  push(30, 20, [cell(0, 30, { text: "Total TVA", style: 4 }), cell(5, 30, { formula: "SUM(F23:F27)", value: 760, style: 9 })]);
  push(31, 22, [cell(0, 31, { text: "Total TTC", style: 4 }), cell(6, 31, { formula: "SUM(G23:G27)", value: 4560, style: 9 })]);
  push(33, 32, [cell(0, 33, { text: "Formules : montant HT = quantité × prix unitaire HT ; montant TVA = montant HT × taux ; montant TTC = HT + TVA. Une ligne vide reste vide. Identifiants fictifs.", style: 3 })]);

  const width = logo.readUInt32BE(16);
  const height = logo.readUInt32BE(20);
  const cx = 420000;
  const cy = Math.round(cx * height / width);
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <dimension ref="A1:G33"/>
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>
    <col min="1" max="1" width="36" customWidth="1"/>
    <col min="2" max="2" width="46" customWidth="1"/>
    <col min="3" max="3" width="20" customWidth="1"/>
    <col min="4" max="4" width="14" customWidth="1"/>
    <col min="5" max="7" width="18" customWidth="1"/>
  </cols>
  <sheetData>${rows.join("")}</sheetData>
  <mergeCells count="3">
    <mergeCell ref="A1:E1"/>
    <mergeCell ref="A2:G2"/>
    <mergeCell ref="A33:G33"/>
  </mergeCells>
  <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.5" header="0.2" footer="0.2"/>
  <pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/>
  <drawing r:id="rId1"/>
</worksheet>`;
  const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>0</xdr:col><xdr:colOff>80000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>70000</xdr:rowOff></xdr:from>
    <xdr:ext cx="${cx}" cy="${cy}"/>
    <xdr:pic>
      <xdr:nvPicPr><xdr:cNvPr id="1" name="Pictogramme Felexia"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
      <xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
      <xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>
</xdr:wsDr>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF${INK}"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="18"/><color rgb="FF${BLUE}"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><color rgb="FF${INK}"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF${BLUE}"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8EFFF"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFD5DEEA"/></left><right style="thin"><color rgb="FFD5DEEA"/></right><top style="thin"><color rgb="FFD5DEEA"/></top><bottom style="thin"><color rgb="FFD5DEEA"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="10">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="5"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="10" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
    <xf numFmtId="164" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  return zipStore({
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr/><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="Facture" sheetId="1" r:id="rId1"/></sheets><calcPr calcMode="auto" fullCalcOnLoad="1"/></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": styles,
    "xl/worksheets/sheet1.xml": sheet,
    "xl/worksheets/_rels/sheet1.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`,
    "xl/drawings/drawing1.xml": drawing,
    "xl/drawings/_rels/drawing1.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/logo.png"/></Relationships>`,
    "xl/media/logo.png": logo,
  });
}

function pdfBuffer() {
  const doc = new PDFDocument({
    size: "A4",
    margin: 32,
    compress: false,
    info: {
      Title: "Modèle de facture Maroc - exemple fictif",
      Author: "Felexia",
      Subject: "Modèle vierge à imprimer",
      Creator: "Felexia",
    },
  });
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });
  const pageWidth = doc.page.width;
  const left = 32;
  const right = pageWidth - 32;
  const width = right - left;
  doc.rect(0, 0, pageWidth, 8).fill(`#${BLUE}`);
  const mark = pictogramPng(readFileSync(logoPath));
  doc.image(mark, left, 22, { height: 44 });
  doc.fillColor(`#${INK}`).font("Helvetica-Bold").fontSize(16).text("Felexia", left + 48, 34, { lineBreak: false });
  doc.fillColor(`#${BLUE}`).font("Helvetica-Bold").fontSize(22).text("FACTURE", 200, 28, { width: width - 180, align: "right" });
  doc.fillColor("#52627A").font("Helvetica").fontSize(11).text("Modèle vierge à imprimer", 200, 54, { width: width - 180, align: "right" });
  doc.roundedRect(left, 84, width, 36, 6).fill("#E8EFFF");
  doc.fillColor(`#${INK}`).font("Helvetica-Bold").fontSize(9).text("EXEMPLE FICTIF", left + 12, 90, { width: width - 24 });
  doc.font("Helvetica").fontSize(9).fillColor("#24344C").text("Les noms et numéros imprimés sur ce modèle sont inventés. Écrivez les vôtres sur les lignes.", left + 12, 102, { width: width - 24 });

  function box(x, y, boxWidth, title) {
    doc.roundedRect(x, y, boxWidth, 168, 6).lineWidth(1).strokeColor("#D5DEEA").stroke();
    doc.rect(x, y, boxWidth, 22).fill(`#${BLUE}`);
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(10).text(title, x + 10, y + 6, { width: boxWidth - 20 });
  }
  function lines(x, y, boxWidth, labels) {
    let cursor = y + 32;
    for (const label of labels) {
      doc.fillColor("#52627A").font("Helvetica").fontSize(8).text(label, x + 10, cursor, { width: boxWidth - 20 });
      doc.moveTo(x + 10, cursor + 22).lineTo(x + boxWidth - 10, cursor + 22).strokeColor("#C5D2EA").lineWidth(0.6).stroke();
      cursor += 26;
    }
  }
  const gap = 12;
  const col = (width - gap) / 2;
  box(left, 132, col, "VENDEUR");
  box(left + col + gap, 132, col, "CLIENT");
  lines(left, 132, col, ["Raison sociale", "Adresse", "ICE (15 chiffres)", "IF", "RC"]);
  lines(left + col + gap, 132, col, ["Raison sociale", "Adresse", "ICE (15 chiffres)", "", ""]);

  let y = 312;
  const metas = ["Numéro", "Date", "Mode de paiement", "Échéance"];
  const metaWidth = (width - gap * 3) / 4;
  metas.forEach((label, index) => {
    const x = left + index * (metaWidth + gap);
    doc.fillColor("#52627A").font("Helvetica").fontSize(8).text(label, x, y, { width: metaWidth });
    doc.roundedRect(x, y + 12, metaWidth, 22, 4).strokeColor("#C5D2EA").lineWidth(0.8).stroke();
  });

  y = 360;
  const columns = [
    ["Désignation", 168],
    ["Qté", 42],
    ["Prix HT", 64],
    ["Taux TVA", 58],
    ["Montant HT", 68],
    ["Montant TVA", 68],
    ["Montant TTC", width - (168 + 42 + 64 + 58 + 68 + 68)],
  ];
  doc.rect(left, y, width, 22).fill(`#${BLUE}`);
  let x = left;
  doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(8);
  for (const [label, size] of columns) {
    doc.text(label, x + 4, y + 7, { width: size - 8, align: label === "Désignation" ? "left" : "right" });
    x += size;
  }
  y += 22;
  for (let row = 0; row < 6; row += 1) {
    doc.rect(left, y, width, 24).strokeColor("#E1E8F2").lineWidth(0.6).stroke();
    let cursor = left;
    for (const [, size] of columns) {
      if (cursor > left) doc.moveTo(cursor, y).lineTo(cursor, y + 24).strokeColor("#E1E8F2").stroke();
      cursor += size;
    }
    y += 24;
  }
  y += 10;
  const totals = ["Total HT", "Total TVA", "Total TTC"];
  totals.forEach((label, index) => {
    const rowY = y + index * 22;
    doc.fillColor(`#${INK}`).font(index === 2 ? "Helvetica-Bold" : "Helvetica").fontSize(10).text(label, right - 220, rowY, { width: 90 });
    doc.moveTo(right - 120, rowY + 14).lineTo(right, rowY + 14).strokeColor("#C5D2EA").stroke();
  });
  y += 78;
  doc.fillColor("#52627A").font("Helvetica").fontSize(8).text(
    "Montant HT = quantité × prix unitaire HT. Montant TVA = montant HT × taux. Montant TTC = HT + TVA. Le classeur Excel joint contient ces formules.",
    left, y, { width },
  );
  y = doc.y + 12;
  doc.roundedRect(left, y, width, 52, 6).fill("#F7F9FE");
  doc.fillColor(`#${BLUE}`).font("Helvetica-Bold").fontSize(8).text("Repère fictif, à ne pas reprendre", left + 10, y + 8, { width: width - 20 });
  doc.fillColor("#24344C").font("Helvetica").fontSize(8).text(
    `${SELLER.name} · ICE ${SELLER.ice} · IF ${SELLER.iff} · RC ${SELLER.rc}. Client : ${CLIENT.name} · ICE ${CLIENT.ice}. Facture FAC-EXEMPLE-0001 du 01/12/2026. Virement, échéance 31/12/2026.`,
    left + 10, y + 22, { width: width - 20 },
  );
  doc.fillColor("#52627A").font("Helvetica").fontSize(8).text("Felexia · modèle d'exemple · à compléter par vos soins", left, 800, { width, align: "center" });
  doc.end();
  return done;
}

mkdirSync(outDir, { recursive: true });
const xlsx = workbook();
writeFileSync(path.join(outDir, "modele-facture-maroc.xlsx"), xlsx);
const pdf = await pdfBuffer();
writeFileSync(path.join(outDir, "modele-facture-maroc.pdf"), pdf);
console.log(JSON.stringify({ xlsx: xlsx.length, pdf: pdf.length }));
