/** In-store EAN-13 (prefix 20) with the standard checksum. */
export function suggestEan13(seed: string): string {
  const hash = [...seed].reduce((sum, char) => (sum * 33 + char.charCodeAt(0)) % 1_000_000_000, 7);
  const body = `20${String(hash).padStart(10, "0")}`.slice(0, 12);
  let total = 0;
  for (let index = 0; index < 12; index += 1) total += Number(body[index]) * (index % 2 === 0 ? 1 : 3);
  return `${body}${(10 - (total % 10)) % 10}`;
}
