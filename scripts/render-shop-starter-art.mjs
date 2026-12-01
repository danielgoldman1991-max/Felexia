import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = "public/shop/starters";

function titleOf(file) {
  const raw = readFileSync(file, "utf8");
  const titled = raw.match(/<title>([^<]*)<\/title>/);
  return titled?.[1] ?? file.split("/").pop().replace(/\.svg$/, "");
}

function kindOf(slug) {
  const name = slug.toLowerCase();
  if (/cafe|coffee|express|cappuccino|allonge/.test(name)) return "cup";
  if (/the|tea/.test(name)) return "tea";
  if (/savon|soap/.test(name)) return "soap";
  if (/riz|rice/.test(name)) return "rice";
  if (/olive/.test(name)) return "olives";
  if (/huile|oil/.test(name)) return "oil";
  if (/eau|water|minerale/.test(name)) return "water";
  if (/oeuf|egg/.test(name)) return "eggs";
  if (/tomate/.test(name)) return "tomato";
  if (/sucre|farine|pain|baguette|msemen|croissant|chocolat/.test(name)) return "sack";
  if (/jus|soda|biere|vin|cocktail|mocktail/.test(name)) return "glass";
  if (/tajine|couscous|sandwich|salade|frites|harira|dessert|dejeuner|gateau/.test(name)) return "plate";
  if (/chambre|lit/.test(name)) return "bed";
  if (/robe|jean|chemise|jupe|shirt|t-shirt|baskets|sandales/.test(name)) return "shirt";
  if (/parfum|creme|shampoing|deodorant|rouge|toilette/.test(name)) return "bottle";
  if (/phone|smartphone|chargeur|coque|cable|ecouteur|verre|powerbank|recharge/.test(name)) return "phone";
  if (/marteau|vis|tournevis|serrure|ampoule|cadenas|peinture/.test(name)) return "tool";
  return "box";
}

function palette(kind) {
  const hues = {
    cup: 28, tea: 152, soap: 198, rice: 42, olives: 128, oil: 46, water: 204,
    eggs: 40, tomato: 8, sack: 36, glass: 200, plate: 16, bed: 220, shirt: 250,
    bottle: 300, phone: 222, tool: 24, box: 210,
  };
  const hue = hues[kind] ?? 210;
  return { bg: `hsl(${hue} 46% 93%)`, ink: `hsl(${hue} 42% 24%)`, fill: `hsl(${hue} 68% 46%)` };
}

function drawing(kind, fill, ink) {
  if (kind === "cup") return `<ellipse cx="150" cy="150" rx="46" ry="14" fill="${ink}" opacity="0.15"/><path d="M108 86h84v52a42 42 0 0 1-84 0z" fill="${fill}"/><path d="M192 98h22a18 18 0 0 1 0 36h-18" fill="none" stroke="${ink}" stroke-width="8"/><path d="M124 74c8-16 28-16 36 0" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>`;
  if (kind === "tea") return `<path d="M118 92h70l8 62H110z" fill="${fill}"/><path d="M188 104h24a16 16 0 0 1 0 32h-20" fill="none" stroke="${ink}" stroke-width="8"/><path d="M132 78c6-14 22-14 28 0M150 78c6-14 22-14 28 0" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`;
  if (kind === "soap") return `<rect x="96" y="92" width="128" height="72" rx="18" fill="${fill}"/><rect x="108" y="80" width="104" height="28" rx="12" fill="${ink}" opacity="0.25"/><path d="M120 128h80" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.7"/>`;
  if (kind === "rice") return `<path d="M108 150c0 28 24 46 52 46s52-18 52-46l-16-54H124z" fill="${fill}"/><ellipse cx="160" cy="96" rx="52" ry="16" fill="${ink}" opacity="0.25"/><circle cx="140" cy="132" r="4" fill="#fff"/><circle cx="160" cy="146" r="4" fill="#fff"/><circle cx="178" cy="128" r="4" fill="#fff"/>`;
  if (kind === "olives") return `<ellipse cx="128" cy="128" rx="28" ry="38" fill="${fill}" transform="rotate(-20 128 128)"/><ellipse cx="176" cy="120" rx="26" ry="36" fill="${ink}"/><ellipse cx="156" cy="156" rx="24" ry="32" fill="${fill}" opacity="0.8" transform="rotate(18 156 156)"/>`;
  if (kind === "oil") return `<path d="M138 70h44l10 18v88a22 22 0 0 1-22 22h-20a22 22 0 0 1-22-22V88z" fill="${fill}"/><rect x="146" y="54" width="28" height="20" rx="4" fill="${ink}"/>`;
  if (kind === "water") return `<path d="M160 52c28 36 48 58 48 84a48 48 0 0 1-96 0c0-26 20-48 48-84z" fill="${fill}"/>`;
  if (kind === "eggs") return `<ellipse cx="128" cy="132" rx="28" ry="38" fill="#fff7e8" stroke="${ink}" stroke-width="6"/><ellipse cx="184" cy="140" rx="26" ry="34" fill="#fff" stroke="${fill}" stroke-width="6"/>`;
  if (kind === "tomato") return `<circle cx="160" cy="132" r="48" fill="${fill}"/><path d="M160 84c10 14 22 16 34 10-16-4-24-14-34-10z" fill="#2f7d32"/>`;
  if (kind === "sack") return `<path d="M112 88h96l16 88H96z" fill="${fill}"/><path d="M136 88c0-20 48-20 48 0" fill="none" stroke="${ink}" stroke-width="8"/><path d="M132 128h56M132 148h56" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;
  if (kind === "glass") return `<path d="M118 70h84l-12 78a30 30 0 0 1-60 0z" fill="${fill}" opacity="0.9"/><path d="M128 70h64" stroke="${ink}" stroke-width="8" stroke-linecap="round"/>`;
  if (kind === "plate") return `<ellipse cx="160" cy="146" rx="78" ry="28" fill="${ink}" opacity="0.2"/><ellipse cx="160" cy="136" rx="70" ry="24" fill="#fff"/><ellipse cx="160" cy="132" rx="42" ry="16" fill="${fill}"/>`;
  if (kind === "bed") return `<path d="M78 150h164v28H78z" fill="${fill}"/><rect x="86" y="112" width="148" height="40" rx="12" fill="${ink}" opacity="0.35"/><rect x="96" y="96" width="48" height="28" rx="8" fill="#fff"/>`;
  if (kind === "shirt") return `<path d="M160 78l34-16 28 28-22 16v70H120V106l-22-16 28-28z" fill="${fill}"/>`;
  if (kind === "bottle") return `<rect x="142" y="58" width="36" height="22" rx="6" fill="${ink}"/><path d="M132 80h56v86a20 20 0 0 1-20 20h-16a20 20 0 0 1-20-20z" fill="${fill}"/>`;
  if (kind === "phone") return `<rect x="122" y="58" width="76" height="128" rx="16" fill="${ink}"/><rect x="132" y="72" width="56" height="92" rx="8" fill="${fill}"/>`;
  if (kind === "tool") return `<rect x="148" y="108" width="24" height="78" rx="6" fill="${ink}"/><path d="M118 70h84l-12 42H130z" fill="${fill}"/>`;
  return `<rect x="104" y="78" width="112" height="96" rx="18" fill="${fill}"/><path d="M104 102h112" stroke="${ink}" stroke-width="8"/>`;
}

const productFiles = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((entry) => readdirSync(join(root, entry.name)).filter((name) => name.endsWith(".svg")).map((name) => join(root, entry.name, name)));

for (const file of productFiles) {
  const slug = file.split("/").pop().replace(/\.svg$/, "");
  const title = titleOf(file).replace(/&/g, "&amp;");
  const colors = palette(kindOf(slug));
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" role="img">
  <title>${title}</title>
  <rect width="320" height="240" rx="28" fill="${colors.bg}"/>
  ${drawing(kindOf(slug), colors.fill, colors.ink)}
  <text x="160" y="214" text-anchor="middle" font-family="Nunito, Segoe UI, sans-serif" font-size="18" font-weight="700" fill="${colors.ink}">${title}</text>
</svg>
`;
  writeFileSync(file, body);
}
console.log(JSON.stringify({ files: productFiles.length }));
