/** ESC/POS bytes for 58 mm (32 columns) and 80 mm (48 columns) printers. Accents are folded because most Bluetooth printers expect a Latin code page. */

function fold(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7e]/g, " ");
}

function line(text: string, width: number, align: "left" | "center" | "right" = "left"): string {
  const value = fold(text).slice(0, width);
  const gap = Math.max(0, width - value.length);
  if (align === "center") return `${" ".repeat(Math.floor(gap / 2))}${value}${" ".repeat(gap - Math.floor(gap / 2))}`;
  if (align === "right") return `${" ".repeat(gap)}${value}`;
  return `${value}${" ".repeat(gap)}`;
}

export function encodeEscPosTicket(input: {
  widthMm: 58 | 80;
  title: string;
  lines: string[];
}): Uint8Array {
  const columns = input.widthMm === 58 ? 32 : 48;
  const body = [line(input.title, columns, "center"), line("-".repeat(columns), columns), ...input.lines.map((row) => line(row, columns)), "", "", ""];
  const bytes: number[] = [0x1b, 0x40, 0x1b, 0x61, 0x00];
  for (const row of body) {
    for (const char of row) bytes.push(char.charCodeAt(0));
    bytes.push(0x0a);
  }
  bytes.push(0x1d, 0x56, 0x00);
  return Uint8Array.from(bytes);
}
