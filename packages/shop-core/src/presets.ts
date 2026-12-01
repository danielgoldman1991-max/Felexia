/** Business-type presets for Felexia Shop. Data only: the database apply lives in migration 170. */

export const SHOP_VAT_CODES = ["VAT_0", "VAT_7", "VAT_10", "VAT_14", "VAT_20", "VAT_EXEMPT"] as const;
export type ShopVatCode = (typeof SHOP_VAT_CODES)[number];

export const SHOP_UNITS = ["pièce", "kg", "g", "L"] as const;
export type ShopUnit = (typeof SHOP_UNITS)[number];

export const SHOP_PAYMENTS = ["cash", "card", "transfer", "cheque", "credit"] as const;
export type ShopPaymentMethod = (typeof SHOP_PAYMENTS)[number];

export const SHOP_MODULES = ["tables", "kitchen", "rooms", "credit", "weight", "packs", "variants", "serial", "expiry", "barcode", "tips"] as const;
export type ShopModule = (typeof SHOP_MODULES)[number];

export const SHOP_PRESET_IDS = [
  "grocery",
  "superette",
  "cafe",
  "restaurant",
  "bar",
  "hotel",
  "bakery",
  "clothing",
  "cosmetics",
  "hardware",
  "phone",
  "parapharmacy",
  "other",
] as const;
export type ShopPresetId = (typeof SHOP_PRESET_IDS)[number];

export type ShopPresetArt = "bag" | "bottle" | "box" | "bread" | "bed" | "cup" | "glass" | "jar" | "leaf" | "phone" | "plate" | "shirt" | "shoe" | "tool";

export type ShopPresetCategory = {
  name: string;
  icon: string;
  vat: ShopVatCode;
  unit: ShopUnit;
};

export type ShopPresetSample = {
  name: string;
  category: string;
  /** Indicative TTC price in MAD. Editable after insert. */
  price: number;
  vat: ShopVatCode;
  unit: ShopUnit;
  image: string;
  art: ShopPresetArt;
  weight: boolean;
  variant: string | null;
};

export type ShopPresetTable = { zone: "salle" | "terrasse" | "lounge"; name: string };

export type ShopPresetFields = {
  barcode: boolean;
  weight: boolean;
  pack: boolean;
  variant: boolean;
  serial: boolean;
  expiry: boolean;
  wholesale: boolean;
};

export type ShopPreset = {
  id: ShopPresetId;
  labelFr: string;
  labelAr: string;
  image: string;
  art: ShopPresetArt;
  modules: ShopModule[];
  fields: ShopPresetFields;
  payments: ShopPaymentMethod[];
  ticketWidth: 58 | 80;
  tips: boolean;
  defaultUnit: ShopUnit;
  defaultVat: ShopVatCode;
  categories: ShopPresetCategory[];
  tables: ShopPresetTable[];
  samples: ShopPresetSample[];
};

export type ShopPresetProfile = {
  id: ShopPresetId;
  modules: ShopModule[];
  payments: ShopPaymentMethod[];
  ticketWidth: 58 | 80;
  tips: boolean;
  fields: ShopPresetFields;
  defaultUnit: ShopUnit;
  defaultVat: ShopVatCode;
  categories: { name: string; icon: string }[];
};

const INDICATIVE = "Prix indicatif, à modifier.";

export const SHOP_SAMPLE_NOTE = INDICATIVE;

function fieldsFor(modules: readonly ShopModule[]): ShopPresetFields {
  const on = (module: ShopModule) => modules.includes(module);
  return {
    barcode: on("barcode"),
    weight: on("weight"),
    pack: on("packs"),
    variant: on("variants"),
    serial: on("serial"),
    expiry: on("expiry"),
    wholesale: on("packs"),
  };
}

function seats(zones: ShopPresetTable["zone"][], prefix: (zone: ShopPresetTable["zone"], index: number) => string): ShopPresetTable[] {
  const tables: ShopPresetTable[] = [];
  for (const zone of zones) {
    for (const index of [1, 2, 3, 4]) tables.push({ zone, name: prefix(zone, index) });
  }
  return tables;
}

const FLOOR = seats(["salle", "terrasse", "lounge"], (zone, index) => `${zone} ${index}`);
const ROOMS = seats(["salle"], (_zone, index) => `Chambre ${index}`);

function sample(
  preset: ShopPresetId,
  name: string,
  category: string,
  price: number,
  vat: ShopVatCode,
  unit: ShopUnit,
  art: ShopPresetArt,
  extra: { weight?: boolean; variant?: string } = {},
): ShopPresetSample {
  return {
    name,
    category,
    price,
    vat,
    unit,
    image: `/shop/starters/${preset}/${shopStarterSlug(name)}.svg`,
    art,
    weight: extra.weight ?? (unit === "kg" || unit === "g"),
    variant: extra.variant ?? null,
  };
}

function preset(input: Omit<ShopPreset, "image" | "fields" | "samples"> & { samples: Omit<ShopPresetSample, "image">[] }): ShopPreset {
  const samples = input.samples.map((item) => ({ ...item, image: `/shop/starters/${input.id}/${shopStarterSlug(item.name)}.svg` }));
  return {
    ...input,
    image: `/shop/starters/${input.id}.svg`,
    fields: fieldsFor(input.modules),
    samples,
  };
}

export function shopStarterSlug(name: string): string {
  const slug = name.replace(/œ/gi, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug.slice(0, 48) || "article";
}

const groceryCategories: ShopPresetCategory[] = [
  { name: "Épicerie", icon: "🛒", vat: "VAT_0", unit: "pièce" },
  { name: "Frais", icon: "🥬", vat: "VAT_0", unit: "kg" },
  { name: "Boissons", icon: "🥤", vat: "VAT_20", unit: "pièce" },
  { name: "Hygiène", icon: "🧼", vat: "VAT_20", unit: "pièce" },
];

const superetteCategories: ShopPresetCategory[] = [
  { name: "Épicerie", icon: "🛒", vat: "VAT_0", unit: "pièce" },
  { name: "Frais", icon: "🥛", vat: "VAT_0", unit: "pièce" },
  { name: "Boissons", icon: "🥤", vat: "VAT_20", unit: "pièce" },
  { name: "Snacking", icon: "🍪", vat: "VAT_20", unit: "pièce" },
  { name: "Hygiène", icon: "🧴", vat: "VAT_20", unit: "pièce" },
];

export const SHOP_PRESETS: readonly ShopPreset[] = [
  preset({
    id: "grocery",
    labelFr: "Hanout / épicerie",
    labelAr: "حانوت / بقالة",
    art: "bag",
    modules: ["credit", "weight", "packs", "barcode"],
    payments: ["cash", "card", "credit"],
    ticketWidth: 58,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_0",
    categories: groceryCategories,
    tables: [],
    samples: [
      sample("grocery", "Huile 1 L", "Épicerie", 18, "VAT_0", "L", "bottle"),
      sample("grocery", "Sucre 1 kg", "Épicerie", 10, "VAT_0", "pièce", "bag"),
      sample("grocery", "Farine 1 kg", "Épicerie", 8, "VAT_0", "pièce", "bag"),
      sample("grocery", "Riz 1 kg", "Épicerie", 12, "VAT_0", "pièce", "bag"),
      sample("grocery", "Thé", "Épicerie", 15, "VAT_20", "pièce", "box"),
      sample("grocery", "Café", "Épicerie", 40, "VAT_20", "pièce", "bag"),
      sample("grocery", "Œufs", "Frais", 1.5, "VAT_0", "pièce", "box"),
      sample("grocery", "Tomates", "Frais", 6, "VAT_0", "kg", "leaf", { weight: true }),
      sample("grocery", "Olives", "Frais", 40, "VAT_20", "kg", "jar", { weight: true }),
      sample("grocery", "Eau 1,5 L", "Boissons", 5, "VAT_20", "pièce", "bottle"),
      sample("grocery", "Savon", "Hygiène", 6, "VAT_20", "pièce", "box"),
    ],
  }),
  preset({
    id: "superette",
    labelFr: "Supérette / mini-market",
    labelAr: "سوبرات / ميني ماركت",
    art: "box",
    modules: ["credit", "weight", "packs", "barcode"],
    payments: ["cash", "card", "credit"],
    ticketWidth: 80,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: superetteCategories,
    tables: [],
    samples: [
      sample("superette", "Pain", "Épicerie", 2, "VAT_10", "pièce", "bread"),
      sample("superette", "Lait 1 L", "Frais", 8, "VAT_0", "L", "bottle"),
      sample("superette", "Yaourt", "Frais", 3, "VAT_0", "pièce", "jar"),
      sample("superette", "Fromage", "Frais", 18, "VAT_0", "pièce", "box"),
      sample("superette", "Œufs", "Frais", 1.5, "VAT_0", "pièce", "box"),
      sample("superette", "Eau 1,5 L", "Boissons", 5, "VAT_20", "pièce", "bottle"),
      sample("superette", "Soda", "Boissons", 8, "VAT_20", "pièce", "bottle"),
      sample("superette", "Jus", "Boissons", 12, "VAT_20", "pièce", "bottle"),
      sample("superette", "Biscuits", "Snacking", 7, "VAT_20", "pièce", "box"),
      sample("superette", "Chips", "Snacking", 6, "VAT_20", "pièce", "bag"),
      sample("superette", "Lessive", "Hygiène", 25, "VAT_20", "pièce", "bottle"),
      sample("superette", "Huile 1 L", "Épicerie", 18, "VAT_0", "L", "bottle"),
    ],
  }),
  preset({
    id: "cafe",
    labelFr: "Café",
    labelAr: "مقهى",
    art: "cup",
    modules: ["tables", "kitchen", "tips"],
    payments: ["cash", "card"],
    ticketWidth: 80,
    tips: true,
    defaultUnit: "pièce",
    defaultVat: "VAT_10",
    categories: [
      { name: "Boissons chaudes", icon: "☕", vat: "VAT_10", unit: "pièce" },
      { name: "Boissons froides", icon: "🧊", vat: "VAT_20", unit: "pièce" },
      { name: "Viennoiseries", icon: "🥐", vat: "VAT_10", unit: "pièce" },
    ],
    tables: FLOOR,
    samples: [
      sample("cafe", "Café express", "Boissons chaudes", 10, "VAT_10", "pièce", "cup"),
      sample("cafe", "Café allongé", "Boissons chaudes", 10, "VAT_10", "pièce", "cup"),
      sample("cafe", "Thé", "Boissons chaudes", 8, "VAT_10", "pièce", "cup"),
      sample("cafe", "Cappuccino", "Boissons chaudes", 14, "VAT_10", "pièce", "cup"),
      sample("cafe", "Eau minérale", "Boissons froides", 5, "VAT_20", "pièce", "bottle"),
      sample("cafe", "Jus d'orange", "Boissons froides", 12, "VAT_20", "pièce", "glass"),
      sample("cafe", "Croissant", "Viennoiseries", 6, "VAT_10", "pièce", "bread"),
      sample("cafe", "Pain au chocolat", "Viennoiseries", 7, "VAT_10", "pièce", "bread"),
    ],
  }),
  preset({
    id: "restaurant",
    labelFr: "Restaurant / snack",
    labelAr: "مطعم / سناك",
    art: "plate",
    modules: ["tables", "kitchen", "tips"],
    payments: ["cash", "card"],
    ticketWidth: 80,
    tips: true,
    defaultUnit: "pièce",
    defaultVat: "VAT_10",
    categories: [
      { name: "Entrées", icon: "🥗", vat: "VAT_10", unit: "pièce" },
      { name: "Plats", icon: "🍽️", vat: "VAT_10", unit: "pièce" },
      { name: "Desserts", icon: "🍮", vat: "VAT_10", unit: "pièce" },
      { name: "Boissons", icon: "🥤", vat: "VAT_20", unit: "pièce" },
    ],
    tables: FLOOR,
    samples: [
      sample("restaurant", "Salade", "Entrées", 20, "VAT_10", "pièce", "leaf"),
      sample("restaurant", "Harira", "Entrées", 15, "VAT_10", "pièce", "cup"),
      sample("restaurant", "Tajine poulet", "Plats", 45, "VAT_10", "pièce", "plate"),
      sample("restaurant", "Tajine kefta", "Plats", 48, "VAT_10", "pièce", "plate"),
      sample("restaurant", "Couscous", "Plats", 50, "VAT_10", "pièce", "plate"),
      sample("restaurant", "Sandwich", "Plats", 25, "VAT_10", "pièce", "bread"),
      sample("restaurant", "Frites", "Plats", 12, "VAT_10", "pièce", "box"),
      sample("restaurant", "Dessert", "Desserts", 18, "VAT_10", "pièce", "jar"),
      sample("restaurant", "Thé", "Boissons", 8, "VAT_10", "pièce", "cup"),
      sample("restaurant", "Eau", "Boissons", 5, "VAT_20", "pièce", "bottle"),
    ],
  }),
  preset({
    id: "bar",
    labelFr: "Bar",
    labelAr: "بار",
    art: "glass",
    modules: ["tables", "kitchen", "tips"],
    payments: ["cash", "card"],
    ticketWidth: 58,
    tips: true,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Softs", icon: "🥤", vat: "VAT_20", unit: "pièce" },
      { name: "Alcools", icon: "🍺", vat: "VAT_20", unit: "pièce" },
      { name: "Cocktails", icon: "🍹", vat: "VAT_20", unit: "pièce" },
    ],
    tables: FLOOR,
    samples: [
      sample("bar", "Eau", "Softs", 8, "VAT_20", "pièce", "bottle"),
      sample("bar", "Soda", "Softs", 12, "VAT_20", "pièce", "bottle"),
      sample("bar", "Jus", "Softs", 15, "VAT_20", "pièce", "glass"),
      sample("bar", "Café", "Softs", 12, "VAT_10", "pièce", "cup"),
      sample("bar", "Bière", "Alcools", 25, "VAT_20", "pièce", "glass"),
      sample("bar", "Vin", "Alcools", 30, "VAT_20", "pièce", "glass"),
      sample("bar", "Cocktail", "Cocktails", 45, "VAT_20", "pièce", "glass"),
      sample("bar", "Mocktail", "Cocktails", 30, "VAT_20", "pièce", "glass"),
    ],
  }),
  preset({
    id: "hotel",
    labelFr: "Hôtel",
    labelAr: "فندق",
    art: "bed",
    modules: ["rooms", "tables", "kitchen", "tips"],
    payments: ["cash", "card", "transfer"],
    ticketWidth: 80,
    tips: true,
    defaultUnit: "pièce",
    defaultVat: "VAT_10",
    categories: [
      { name: "Chambres", icon: "🛏️", vat: "VAT_10", unit: "pièce" },
      { name: "Restauration", icon: "🍽️", vat: "VAT_10", unit: "pièce" },
      { name: "Minibar", icon: "🥤", vat: "VAT_20", unit: "pièce" },
      { name: "Services", icon: "🛎️", vat: "VAT_10", unit: "pièce" },
    ],
    tables: ROOMS,
    samples: [
      sample("hotel", "Chambre standard", "Chambres", 400, "VAT_10", "pièce", "bed"),
      sample("hotel", "Chambre double", "Chambres", 550, "VAT_10", "pièce", "bed"),
      sample("hotel", "Petit-déjeuner", "Restauration", 40, "VAT_10", "pièce", "cup"),
      sample("hotel", "Déjeuner", "Restauration", 90, "VAT_10", "pièce", "plate"),
      sample("hotel", "Café", "Restauration", 15, "VAT_10", "pièce", "cup"),
      sample("hotel", "Eau minibar", "Minibar", 10, "VAT_20", "pièce", "bottle"),
      sample("hotel", "Soda minibar", "Minibar", 15, "VAT_20", "pièce", "bottle"),
      sample("hotel", "Pressing", "Services", 30, "VAT_10", "pièce", "box"),
    ],
  }),
  preset({
    id: "bakery",
    labelFr: "Boulangerie / pâtisserie",
    labelAr: "مخبزة / حلويات",
    art: "bread",
    modules: ["barcode", "weight"],
    payments: ["cash", "card"],
    ticketWidth: 58,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_10",
    categories: [
      { name: "Pain", icon: "🥖", vat: "VAT_10", unit: "pièce" },
      { name: "Viennoiseries", icon: "🥐", vat: "VAT_10", unit: "pièce" },
      { name: "Pâtisseries", icon: "🍰", vat: "VAT_10", unit: "pièce" },
      { name: "Boissons", icon: "☕", vat: "VAT_10", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("bakery", "Pain", "Pain", 2, "VAT_10", "pièce", "bread"),
      sample("bakery", "Baguette", "Pain", 2.5, "VAT_10", "pièce", "bread"),
      sample("bakery", "Msemen", "Viennoiseries", 3, "VAT_10", "pièce", "bread"),
      sample("bakery", "Croissant", "Viennoiseries", 6, "VAT_10", "pièce", "bread"),
      sample("bakery", "Gâteau", "Pâtisseries", 25, "VAT_10", "pièce", "box"),
      sample("bakery", "Millefeuille", "Pâtisseries", 12, "VAT_10", "pièce", "box"),
      sample("bakery", "Thé", "Boissons", 8, "VAT_10", "pièce", "cup"),
      sample("bakery", "Jus", "Boissons", 10, "VAT_20", "pièce", "glass"),
    ],
  }),
  preset({
    id: "clothing",
    labelFr: "Boutique vêtements / chaussures",
    labelAr: "ملابس / أحذية",
    art: "shirt",
    modules: ["barcode", "variants"],
    payments: ["cash", "card"],
    ticketWidth: 80,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Homme", icon: "👕", vat: "VAT_20", unit: "pièce" },
      { name: "Femme", icon: "👗", vat: "VAT_20", unit: "pièce" },
      { name: "Enfant", icon: "🧒", vat: "VAT_20", unit: "pièce" },
      { name: "Chaussures", icon: "👟", vat: "VAT_20", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("clothing", "T-shirt", "Homme", 80, "VAT_20", "pièce", "shirt", { variant: "M" }),
      sample("clothing", "Chemise", "Homme", 180, "VAT_20", "pièce", "shirt", { variant: "L" }),
      sample("clothing", "Jean", "Homme", 250, "VAT_20", "pièce", "shirt", { variant: "42" }),
      sample("clothing", "Robe", "Femme", 220, "VAT_20", "pièce", "shirt", { variant: "M" }),
      sample("clothing", "Jupe", "Femme", 150, "VAT_20", "pièce", "shirt", { variant: "M" }),
      sample("clothing", "Ensemble enfant", "Enfant", 120, "VAT_20", "pièce", "shirt", { variant: "8 ans" }),
      sample("clothing", "Baskets", "Chaussures", 300, "VAT_20", "pièce", "shoe", { variant: "40" }),
      sample("clothing", "Sandales", "Chaussures", 160, "VAT_20", "pièce", "shoe", { variant: "38" }),
    ],
  }),
  preset({
    id: "cosmetics",
    labelFr: "Cosmétique / parfumerie",
    labelAr: "تجميل / عطور",
    art: "jar",
    modules: ["barcode", "expiry"],
    payments: ["cash", "card"],
    ticketWidth: 58,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Parfum", icon: "🌸", vat: "VAT_20", unit: "pièce" },
      { name: "Soin", icon: "🧴", vat: "VAT_20", unit: "pièce" },
      { name: "Maquillage", icon: "💄", vat: "VAT_20", unit: "pièce" },
      { name: "Cheveux", icon: "💇", vat: "VAT_20", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("cosmetics", "Parfum", "Parfum", 180, "VAT_20", "pièce", "bottle"),
      sample("cosmetics", "Eau de toilette", "Parfum", 120, "VAT_20", "pièce", "bottle"),
      sample("cosmetics", "Crème", "Soin", 70, "VAT_20", "pièce", "jar"),
      sample("cosmetics", "Savon", "Soin", 20, "VAT_20", "pièce", "box"),
      sample("cosmetics", "Rouge à lèvres", "Maquillage", 45, "VAT_20", "pièce", "jar"),
      sample("cosmetics", "Shampoing", "Cheveux", 35, "VAT_20", "pièce", "bottle"),
      sample("cosmetics", "Huile cheveux", "Cheveux", 50, "VAT_20", "pièce", "bottle"),
      sample("cosmetics", "Déodorant", "Soin", 25, "VAT_20", "pièce", "bottle"),
    ],
  }),
  preset({
    id: "hardware",
    labelFr: "Quincaillerie / droguerie",
    labelAr: "حدادة / دروكري",
    art: "tool",
    modules: ["barcode"],
    payments: ["cash", "card", "credit"],
    ticketWidth: 80,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Outillage", icon: "🔨", vat: "VAT_20", unit: "pièce" },
      { name: "Quincaillerie", icon: "🔩", vat: "VAT_20", unit: "pièce" },
      { name: "Peinture", icon: "🎨", vat: "VAT_20", unit: "pièce" },
      { name: "Droguerie", icon: "🧴", vat: "VAT_20", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("hardware", "Marteau", "Outillage", 35, "VAT_20", "pièce", "tool"),
      sample("hardware", "Tournevis", "Outillage", 20, "VAT_20", "pièce", "tool"),
      sample("hardware", "Vis", "Quincaillerie", 8, "VAT_20", "pièce", "box"),
      sample("hardware", "Serrure", "Quincaillerie", 70, "VAT_20", "pièce", "tool"),
      sample("hardware", "Cadenas", "Quincaillerie", 25, "VAT_20", "pièce", "box"),
      sample("hardware", "Peinture", "Peinture", 90, "VAT_20", "pièce", "jar"),
      sample("hardware", "Ampoule", "Quincaillerie", 15, "VAT_20", "pièce", "box"),
      sample("hardware", "Détergent", "Droguerie", 18, "VAT_20", "pièce", "bottle"),
    ],
  }),
  preset({
    id: "phone",
    labelFr: "Téléphonie / électronique",
    labelAr: "هواتف / إلكترونيات",
    art: "phone",
    modules: ["barcode", "serial"],
    payments: ["cash", "card", "transfer"],
    ticketWidth: 58,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Téléphones", icon: "📱", vat: "VAT_20", unit: "pièce" },
      { name: "Accessoires", icon: "🎧", vat: "VAT_20", unit: "pièce" },
      { name: "Recharges", icon: "💳", vat: "VAT_20", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("phone", "Smartphone", "Téléphones", 1500, "VAT_20", "pièce", "phone"),
      sample("phone", "Écouteurs", "Accessoires", 80, "VAT_20", "pièce", "box"),
      sample("phone", "Coque", "Accessoires", 30, "VAT_20", "pièce", "box"),
      sample("phone", "Chargeur", "Accessoires", 50, "VAT_20", "pièce", "box"),
      sample("phone", "Câble", "Accessoires", 25, "VAT_20", "pièce", "box"),
      sample("phone", "Verre", "Accessoires", 40, "VAT_20", "pièce", "box"),
      sample("phone", "Powerbank", "Accessoires", 120, "VAT_20", "pièce", "box"),
      sample("phone", "Recharge", "Recharges", 20, "VAT_20", "pièce", "box"),
    ],
  }),
  preset({
    id: "parapharmacy",
    labelFr: "Parapharmacie",
    labelAr: "شبه صيدلية",
    art: "leaf",
    modules: ["barcode", "expiry"],
    payments: ["cash", "card"],
    ticketWidth: 80,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Hygiène", icon: "🧴", vat: "VAT_20", unit: "pièce" },
      { name: "Soin", icon: "🌿", vat: "VAT_20", unit: "pièce" },
      { name: "Bébé", icon: "🍼", vat: "VAT_20", unit: "pièce" },
      { name: "Compléments", icon: "💊", vat: "VAT_20", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("parapharmacy", "Gel hydroalcoolique", "Hygiène", 18, "VAT_20", "pièce", "bottle"),
      sample("parapharmacy", "Crème solaire", "Soin", 70, "VAT_20", "pièce", "jar"),
      sample("parapharmacy", "Shampoing", "Hygiène", 35, "VAT_20", "pièce", "bottle"),
      sample("parapharmacy", "Couches", "Bébé", 60, "VAT_20", "pièce", "box"),
      sample("parapharmacy", "Lingettes", "Bébé", 20, "VAT_20", "pièce", "box"),
      sample("parapharmacy", "Vitamines", "Compléments", 80, "VAT_20", "pièce", "jar"),
      sample("parapharmacy", "Thermomètre", "Soin", 45, "VAT_20", "pièce", "box"),
      sample("parapharmacy", "Pansements", "Soin", 15, "VAT_20", "pièce", "box"),
    ],
  }),
  preset({
    id: "other",
    labelFr: "Autre / générique",
    labelAr: "نشاط آخر",
    art: "box",
    modules: ["barcode", "credit"],
    payments: ["cash", "card", "transfer", "cheque", "credit"],
    ticketWidth: 80,
    tips: false,
    defaultUnit: "pièce",
    defaultVat: "VAT_20",
    categories: [
      { name: "Général", icon: "🏷️", vat: "VAT_20", unit: "pièce" },
      { name: "Services", icon: "🛠️", vat: "VAT_20", unit: "pièce" },
    ],
    tables: [],
    samples: [
      sample("other", "Article", "Général", 20, "VAT_20", "pièce", "box"),
      sample("other", "Accessoire", "Général", 15, "VAT_20", "pièce", "box"),
      sample("other", "Consommable", "Général", 10, "VAT_20", "pièce", "bag"),
      sample("other", "Boisson", "Général", 8, "VAT_20", "pièce", "bottle"),
      sample("other", "Service", "Services", 50, "VAT_20", "pièce", "tool"),
      sample("other", "Pack", "Général", 40, "VAT_20", "pièce", "box"),
    ],
  }),
];

const BY_ID = new Map(SHOP_PRESETS.map((item) => [item.id, item]));

/** snack stays a stored alias of the restaurant preset so older shops still resolve. */
export function shopPresetIdOf(value: string | null | undefined): ShopPresetId | null {
  const key = value?.trim().toLowerCase() ?? "";
  if (key === "snack") return "restaurant";
  return BY_ID.has(key as ShopPresetId) ? key as ShopPresetId : null;
}

export function shopPresetById(value: string | null | undefined): ShopPreset | null {
  const id = shopPresetIdOf(value);
  return id ? BY_ID.get(id) ?? null : null;
}

/** The database keeps a stored ticket width. A different choice in the picker is the only override. */
export function presetWidthOverride(stored: 58 | 80 | null, presetWidth: 58 | 80, chosen: 58 | 80): 58 | 80 | null {
  const persisted = stored ?? presetWidth;
  return chosen === persisted ? null : chosen;
}

export function shopPresetProfile(preset: ShopPreset): ShopPresetProfile {
  return {
    id: preset.id,
    modules: [...preset.modules],
    payments: [...preset.payments],
    ticketWidth: preset.ticketWidth,
    tips: preset.tips,
    fields: { ...preset.fields },
    defaultUnit: preset.defaultUnit,
    defaultVat: preset.defaultVat,
    categories: preset.categories.map((category) => ({ name: category.name, icon: category.icon })),
  };
}

export function shopVatRate(code: ShopVatCode): number {
  if (code === "VAT_7") return 7;
  if (code === "VAT_10") return 10;
  if (code === "VAT_14") return 14;
  if (code === "VAT_20") return 20;
  return 0;
}

export function shopPresetLabel(preset: ShopPreset, locale: "fr" | "ar"): string {
  return locale === "ar" ? preset.labelAr : preset.labelFr;
}

export function shopCategoryIcon(profile: ShopPresetProfile | null, name: string | null | undefined): string | null {
  if (!profile || !name) return null;
  const key = foldShopName(name);
  return profile.categories.find((category) => foldShopName(category.name) === key)?.icon ?? null;
}

/** Near-duplicate key: accents, œ/æ, spaces, unit gaps ("1kg" / "1 kg") and a trailing plural s. */
export function foldShopName(value: string): string {
  const folded = value
    .normalize("NFC")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("fr")
    .replace(/(\d)\s*[,.]\s*(\d)/g, "$1.$2")
    .replace(/(\d)\s*(ml|cl|kg|g|l)\b/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  return folded.replace(/s$/u, "");
}

export type ShopCatalogSnapshot = {
  categories: string[];
  products: string[];
  tables: { zone: string; name: string }[];
};

export type ShopPresetPlan = {
  preset: ShopPreset;
  profile: ShopPresetProfile;
  categoriesToAdd: ShopPresetCategory[];
  samplesToAdd: ShopPresetSample[];
  tablesToAdd: ShopPresetTable[];
};

/** What a second apply still needs to insert. Existing rows are never listed, so nothing is overwritten. */
export function planShopPreset(presetId: string, existing: ShopCatalogSnapshot, withSamples: boolean): ShopPresetPlan | null {
  const preset = shopPresetById(presetId);
  if (!preset) return null;
  const categories = new Set(existing.categories.map(foldShopName));
  const products = new Set(existing.products.map(foldShopName));
  const tables = new Set(existing.tables.map((table) => `${table.zone}|${foldShopName(table.name)}`));
  return {
    preset,
    profile: shopPresetProfile(preset),
    categoriesToAdd: preset.categories.filter((category) => !categories.has(foldShopName(category.name))),
    samplesToAdd: withSamples ? preset.samples.filter((item) => !products.has(foldShopName(item.name))) : [],
    tablesToAdd: preset.tables.filter((table) => !tables.has(`${table.zone}|${foldShopName(table.name)}`)),
  };
}

export function shopLineDetail(parts: { variant?: string | null; serial?: string | null; lot?: string | null }): string {
  return [parts.variant, parts.serial, parts.lot].map((part) => part?.trim() ?? "").filter(Boolean).join(" · ").slice(0, 160);
}

export function withShopDetail(name: string, detail: string): string {
  const clean = detail.trim();
  if (!clean) return name;
  if (name.toLocaleLowerCase("fr").includes(clean.toLocaleLowerCase("fr"))) return name;
  return `${name} · ${clean}`;
}

const STARTER_IMAGE = /^\/shop\/starters\/[a-z0-9][a-z0-9/_-]*\.(svg|webp|png|jpe?g)$/i;

/** Same-origin starter art. Rejects schemes, hosts and parent segments. */
export function shopStarterImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const path = value.split("?")[0]?.split("#")[0]?.trim() ?? "";
  if (!path.startsWith("/shop/starters/")) return null;
  if (path.includes("..") || path.includes("\\") || path.includes("//")) return null;
  return STARTER_IMAGE.test(path) ? path : null;
}

/** Illustration shipped with the preset, matched by the sample name. */
export function shopSampleImage(presetId: string | null | undefined, productName: string): string | null {
  const id = shopPresetIdOf(presetId);
  if (!id) return null;
  const wanted = productName.trim().toLocaleLowerCase("fr");
  const sample = SHOP_PRESETS.find((item) => item.id === id)?.samples.find((item) => item.name.toLocaleLowerCase("fr") === wanted);
  return shopStarterImageUrl(sample?.image);
}

export type ShopTillFeatures = {
  barcode: boolean;
  tips: boolean;
  floor: boolean;
  kitchen: boolean;
  rooms: boolean;
  payments: ShopPaymentMethod[];
  wholesale: boolean;
  fields: ShopPresetFields;
};

const ALL_FIELDS: ShopPresetFields = {
  barcode: true,
  weight: true,
  pack: true,
  variant: false,
  serial: false,
  expiry: false,
  wholesale: true,
};

/** A shop with no saved profile keeps today's till. A saved profile only turns its own modules on. */
export function shopTillFeatures(profile: ShopPresetProfile | null): ShopTillFeatures {
  if (!profile) {
    return {
      barcode: true,
      tips: true,
      floor: true,
      kitchen: true,
      rooms: false,
      payments: [...SHOP_PAYMENTS],
      wholesale: true,
      fields: { ...ALL_FIELDS },
    };
  }
  const modules = new Set(profile.modules);
  return {
    barcode: modules.has("barcode"),
    tips: profile.tips || modules.has("tips"),
    floor: modules.has("tables") || modules.has("rooms"),
    kitchen: modules.has("kitchen"),
    rooms: modules.has("rooms"),
    payments: profile.payments.length > 0 ? [...profile.payments] : ["cash"],
    wholesale: profile.fields.wholesale,
    fields: { ...profile.fields },
  };
}

function asStringList<T extends string>(value: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is T => typeof item === "string" && (allowed as readonly string[]).includes(item));
}

export function parseShopPresetProfile(value: unknown): ShopPresetProfile | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const id = shopPresetIdOf(typeof row.id === "string" ? row.id : null);
  if (!id) return null;
  const fallback = shopPresetProfile(BY_ID.get(id)!);
  const modules = asStringList(row.modules, SHOP_MODULES);
  const payments = asStringList(row.payments, SHOP_PAYMENTS);
  const width = row.ticketWidth === 58 || row.ticketWidth === 80 ? row.ticketWidth : fallback.ticketWidth;
  const fields = row.fields && typeof row.fields === "object" ? row.fields as Record<string, unknown> : {};
  const categories = Array.isArray(row.categories)
    ? row.categories.flatMap((category) => {
      if (!category || typeof category !== "object") return [];
      const item = category as Record<string, unknown>;
      if (typeof item.name !== "string" || !item.name.trim()) return [];
      return [{ name: item.name.trim(), icon: typeof item.icon === "string" ? item.icon : "" }];
    })
    : fallback.categories;
  return {
    id,
    modules: modules.length > 0 ? modules : fallback.modules,
    payments: payments.length > 0 ? payments : fallback.payments,
    ticketWidth: width,
    tips: typeof row.tips === "boolean" ? row.tips : fallback.tips,
    fields: {
      barcode: typeof fields.barcode === "boolean" ? fields.barcode : fallback.fields.barcode,
      weight: typeof fields.weight === "boolean" ? fields.weight : fallback.fields.weight,
      pack: typeof fields.pack === "boolean" ? fields.pack : fallback.fields.pack,
      variant: typeof fields.variant === "boolean" ? fields.variant : fallback.fields.variant,
      serial: typeof fields.serial === "boolean" ? fields.serial : fallback.fields.serial,
      expiry: typeof fields.expiry === "boolean" ? fields.expiry : fallback.fields.expiry,
      wholesale: typeof fields.wholesale === "boolean" ? fields.wholesale : fallback.fields.wholesale,
    },
    defaultUnit: (SHOP_UNITS as readonly string[]).includes(String(row.defaultUnit)) ? row.defaultUnit as ShopUnit : fallback.defaultUnit,
    defaultVat: (SHOP_VAT_CODES as readonly string[]).includes(String(row.defaultVat)) ? row.defaultVat as ShopVatCode : fallback.defaultVat,
    categories: categories.length > 0 ? categories : fallback.categories,
  };
}

/** Operational catalog embedded in migration 170. Labels stay in this module. */
export function shopPresetCatalog(): Record<string, {
  width: 58 | 80;
  payments: ShopPaymentMethod[];
  modules: ShopModule[];
  tips: boolean;
  unit: ShopUnit;
  vat: ShopVatCode;
  categories: ShopPresetCategory[];
  tables: ShopPresetTable[];
  samples: { name: string; category: string; price: number; vat: ShopVatCode; unit: ShopUnit; image: string; weight: boolean; variant: string | null }[];
}> {
  return Object.fromEntries(SHOP_PRESETS.map((item) => [item.id, {
    width: item.ticketWidth,
    payments: item.payments,
    modules: item.modules,
    tips: item.tips,
    unit: item.defaultUnit,
    vat: item.defaultVat,
    categories: item.categories,
    tables: item.tables,
    samples: item.samples.map((sampleItem) => ({
      name: sampleItem.name,
      category: sampleItem.category,
      price: sampleItem.price,
      vat: sampleItem.vat,
      unit: sampleItem.unit,
      image: sampleItem.image,
      weight: sampleItem.weight,
      variant: sampleItem.variant,
    })),
  }]));
}
