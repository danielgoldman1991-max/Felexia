import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { SHOP_PRESETS, type ShopPresetArt, type ShopPresetId } from "../packages/shop-core/src/presets";

const PALETTE: Record<ShopPresetId, { bg: string; ink: string; accent: string; paper: string }> = {
  grocery: { bg: "#F6E7C1", ink: "#5C3B16", accent: "#E09F3E", paper: "#FFF8EA" },
  superette: { bg: "#D9EFE4", ink: "#1C4A38", accent: "#2F9E6B", paper: "#F3FBF7" },
  cafe: { bg: "#F3D7C4", ink: "#5A2E1B", accent: "#8C4A2F", paper: "#FFF6F0" },
  restaurant: { bg: "#F8D6D0", ink: "#6B2B2B", accent: "#C4523A", paper: "#FFF5F3" },
  bar: { bg: "#D9E2F2", ink: "#1E2A44", accent: "#3D5A80", paper: "#F4F7FC" },
  hotel: { bg: "#E4DDF6", ink: "#33265C", accent: "#6D5BD0", paper: "#F7F4FF" },
  bakery: { bg: "#F8E2C4", ink: "#6A3E12", accent: "#D4894C", paper: "#FFF8EE" },
  clothing: { bg: "#F7D6E6", ink: "#5C2344", accent: "#C73E78", paper: "#FFF4F8" },
  cosmetics: { bg: "#F6D5EA", ink: "#5A2450", accent: "#C45C9A", paper: "#FFF5FA" },
  hardware: { bg: "#E5E1D6", ink: "#3E3A32", accent: "#8A8172", paper: "#F7F5F0" },
  phone: { bg: "#D5E6F8", ink: "#16324F", accent: "#2B6CB0", paper: "#F3F8FD" },
  parapharmacy: { bg: "#D9F0E8", ink: "#1B4D42", accent: "#2A9D8F", paper: "#F3FBF8" },
  other: { bg: "#E4E7EE", ink: "#2C3340", accent: "#4C5A73", paper: "#F6F7FA" },
};

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function glyph(art: ShopPresetArt, accent: string, ink: string): string {
  switch (art) {
    case "bag":
      return `<path d="M118 92h84l10 78H108z" fill="${accent}"/><path d="M138 92c0-18 44-18 44 0" fill="none" stroke="${ink}" stroke-width="6"/>`;
    case "bottle":
      return `<rect x="142" y="58" width="36" height="22" rx="6" fill="${ink}"/><rect x="132" y="80" width="56" height="92" rx="16" fill="${accent}"/>`;
    case "box":
      return `<path d="M90 100l70-28 70 28-70 28z" fill="${accent}"/><path d="M90 100v58l70 28V128z" fill="${ink}" opacity="0.35"/><path d="M230 100v58l-70 28V128z" fill="${ink}" opacity="0.2"/>`;
    case "bread":
      return `<ellipse cx="160" cy="124" rx="78" ry="40" fill="${accent}"/><path d="M100 116c20-28 100-28 120 0" fill="none" stroke="${ink}" stroke-width="5"/>`;
    case "bed":
      return `<rect x="86" y="112" width="148" height="46" rx="12" fill="${accent}"/><rect x="96" y="86" width="46" height="28" rx="8" fill="${ink}" opacity="0.35"/><path d="M86 158v18M234 158v18" stroke="${ink}" stroke-width="6"/>`;
    case "cup":
      return `<path d="M112 84h80l-8 70H120z" fill="${accent}"/><path d="M192 100h22a18 18 0 010 36h-18" fill="none" stroke="${ink}" stroke-width="6"/><path d="M128 72c8 10 24 10 32 0" fill="none" stroke="${ink}" stroke-width="4"/>`;
    case "glass":
      return `<path d="M118 70h84l-14 78H132z" fill="${accent}" opacity="0.9"/><path d="M150 148h20v22h-20z" fill="${ink}"/><path d="M132 170h56" stroke="${ink}" stroke-width="6"/>`;
    case "jar":
      return `<rect x="128" y="64" width="64" height="18" rx="4" fill="${ink}"/><rect x="118" y="82" width="84" height="78" rx="18" fill="${accent}"/>`;
    case "leaf":
      return `<path d="M160 176c-48-18-70-70-58-104 40 8 90 48 58 104z" fill="${accent}"/><path d="M160 176c8-40 8-78 0-104" fill="none" stroke="${ink}" stroke-width="4"/>`;
    case "phone":
      return `<rect x="124" y="58" width="72" height="124" rx="14" fill="${ink}"/><rect x="132" y="70" width="56" height="90" rx="6" fill="${accent}"/>`;
    case "plate":
      return `<ellipse cx="160" cy="124" rx="78" ry="36" fill="${accent}"/><ellipse cx="160" cy="124" rx="46" ry="20" fill="${ink}" opacity="0.25"/>`;
    case "shirt":
      return `<path d="M118 78l42-16 42 16 22 28-24 12v70H120V118L96 106z" fill="${accent}"/>`;
    case "shoe":
      return `<path d="M92 140c28-28 70-28 96-8 18 12 40 8 48 18v22H92z" fill="${accent}"/><path d="M92 164h144" stroke="${ink}" stroke-width="6"/>`;
    case "tool":
      return `<rect x="148" y="70" width="24" height="100" rx="6" fill="${ink}"/><circle cx="160" cy="78" r="28" fill="${accent}"/>`;
    default:
      return "";
  }
}

function card(title: string, art: ShopPresetArt, palette: { bg: string; ink: string; accent: string; paper: string }, subtitle: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" role="img">
  <title>${escapeXml(title)}</title>
  <rect width="320" height="240" rx="28" fill="${palette.bg}"/>
  <rect x="36" y="28" width="248" height="184" rx="24" fill="${palette.paper}"/>
  ${glyph(art, palette.accent, palette.ink)}
  <text x="160" y="206" text-anchor="middle" font-family="Nunito, Segoe UI, sans-serif" font-size="16" font-weight="700" fill="${palette.ink}">${escapeXml(subtitle)}</text>
</svg>
`;
}

const root = new URL("../public/shop/starters/", import.meta.url);
for (const preset of SHOP_PRESETS) {
  const palette = PALETTE[preset.id];
  const coverPath = new URL(`${preset.id}.svg`, root);
  mkdirSync(dirname(coverPath.pathname), { recursive: true });
  writeFileSync(coverPath, card(preset.labelFr, preset.art, palette, preset.labelFr));
  for (const item of preset.samples) {
    const file = new URL(item.image.replace(/^\/shop\/starters\//, ""), root);
    mkdirSync(dirname(file.pathname), { recursive: true });
    writeFileSync(file, card(item.name, item.art, palette, item.name));
  }
}
console.log(`wrote starter art for ${SHOP_PRESETS.length} presets`);
