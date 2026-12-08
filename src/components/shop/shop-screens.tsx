"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PRODUCT_CSV_TEMPLATE, bestSellers, buildShopRefund, combineImportResults, dailySales, formatCentimes, grossMargin, importBatchSpans, importSummaryLine, isLowShopStock, managerPromptForError, parseMad, parseProductCsv, paymentLabel, refundLineSource, refundRemainingMilli, refundReturnedMilli, shopSampleLabel, shopVatRate, stockValue, suggestEan13, t, ticketFullyRefunded, whatsAppReminderUrl, type ImportTally, type ReportTicket, type ShopPresetFields } from "@shop/core";
import { ShopPresetPicker, showPresetField } from "@/components/shop/preset-picker";
import type { DeskCustomer, DeskProduct, ShopCompanyForm, ShopRate, ShopScreenData, ShopSessionInfo } from "@/lib/shop/queries";
import { checkoutShopTicket, closeShopSession, collectShopCredit, createShopCategory, createShopCustomer, createShopProduct, importShopProductBatch, receiveShopStock, saveShopIdentity, saveShopSettings, saveShopStaff, seedShopStarterCatalog, setShopProductImage, updateShopProduct, type ShopImportIssue } from "@/lib/shop/actions";
import { createShopOrganizationAction } from "@/lib/actions/create-shop-organization";
import { DEFAULT_DISCOUNTS, DEFAULT_MODIFIERS, readDiscounts, readModifiers, useShopLocalValue, writeDiscounts, writeModifiers, writeTileColor } from "@/components/shop/till-local";
import { useShopLocale, useShopPaths } from "@/components/shop/shop-chrome";
import { formatShopDateTime, isShopOwnerRole, productInitials, productTileHue, staffSessionNeedsManagerPin, type ShopKey } from "@shop/core";
import { useShopStaffSession } from "@/components/shop/staff-session";
import { ShopTillLock } from "@/components/shop/shop-lock";
import { createClient } from "@/lib/supabase/client";
import { compressProductPhoto } from "@/components/shop/compress-product-photo";

function Notice({ text, tone = "ok" }: { text: string | null; tone?: "ok" | "err" }) {
  if (!text) return null;
  const color = tone === "err" ? "border-[var(--danger)] text-[var(--danger)]" : "border-[var(--primary)] text-[var(--primary)]";
  return <p className={`rounded-[var(--radius-md)] border bg-[var(--card)] px-3 py-2 text-sm font-semibold ${color}`} role="status" aria-live="assertive">{text}</p>;
}

export function SessionLine({ session }: { session: ShopSessionInfo | null }) {
  const locale = useShopLocale();
  if (!session) return <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm" role="status">{t(locale, "session.none")}</p>;
  const when = formatShopDateTime(session.openedAt, locale);
  return <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm" role="status">{t(locale, "session.open")} · {when}{session.openedBy ? ` · ${t(locale, "session.by")} ${session.openedBy}` : ""}</p>;
}

export function ProductTileMedia({ name, imageUrl, compact = false, tile = false, color = null, eager = false }: { name: string; imageUrl: string | null; compact?: boolean; tile?: boolean; color?: string | null; eager?: boolean }) {
  const height = tile ? "h-24 w-full sm:aspect-square sm:h-auto" : compact ? "h-12 w-12" : "h-28 w-full sm:h-32";
  const photo = imageUrl && imageUrl.trim() ? imageUrl : null;
  if (photo) return (
    // The storage URL is already a finished photo. The image optimizer hides it when the host is refused.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt={name} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} decoding={eager ? "sync" : "async"} className={`${height} rounded-[var(--radius-md)] object-cover`} />
  );
  return <span className={`flex ${height} items-center justify-center rounded-[var(--radius-md)] text-2xl font-semibold text-white`} style={{ backgroundColor: color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : `hsl(${productTileHue(name)} 42% 38%)` }} aria-hidden="true">{productInitials(name)}</span>;
}

export function ShopToast({ text, action }: { text: string | null; action?: { label: string; onClick: () => void } | null }) {
  if (!text) return null;
  return <div className="shop-toast pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"><p className="pointer-events-auto inline-flex min-h-12 items-center gap-3 rounded-full bg-[#14213d] px-4 text-sm font-semibold text-white shadow-lg" role="status">{text}{action ? <button type="button" className="min-h-12 font-semibold text-[#d6e4ff]" onClick={action.onClick}>{action.label}</button> : null}</p></div>;
}

function spoken(locale: ReturnType<typeof useShopLocale>, error: string) {
  return error.startsWith("close.") || error.startsWith("sale.") || error.startsWith("common.") ? t(locale, error as ShopKey) : t(locale, "sale.failed");
}

function ProductAttributeFields({ fields, variant = "", serial = "", lot = "" }: { fields: ShopPresetFields | null; variant?: string; serial?: string; lot?: string }) {
  const locale = useShopLocale();
  return (
    <>
      {showPresetField(fields, "variant") ? <Field label={t(locale, "product.size")} name="shopVariant" defaultValue={variant} /> : null}
      {showPresetField(fields, "serial") ? <Field label={t(locale, "product.serial")} name="shopSerial" defaultValue={serial} /> : null}
      {showPresetField(fields, "expiry") ? <Field label={t(locale, "product.lot")} name="shopLot" defaultValue={lot} /> : null}
    </>
  );
}

function Field({ label, name, defaultValue = "", required = false, autoComplete = "off" }: { label: string; name: string; defaultValue?: string; required?: boolean; autoComplete?: string }) {
  const uid = useId();
  const id = `shop-${name}-${uid}`;
  return <label className="block text-sm" htmlFor={id}>{label}{required ? " *" : ""}<input id={id} name={name} autoComplete={autoComplete} required={required} defaultValue={defaultValue} className="mt-1 h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-3" /></label>;
}

export function MigrationBanner({ missing }: { missing: boolean }) {
  const locale = useShopLocale();
  if (!missing) return null;
  return <p className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm">{t(locale, "common.migration")}</p>;
}

function CategoryFields({ categories, categoryId = "" }: { categories: { id: string; name: string }[]; categoryId?: string }) {
  const locale = useShopLocale();
  const uid = useId();
  const selectId = `shop-category-${uid}`;
  const nameId = `shop-category-new-${uid}`;
  return (
    <>
      <label className="text-sm" htmlFor={selectId}>{t(locale, "product.category")}
        <select id={selectId} name="categoryId" autoComplete="off" defaultValue={categoryId} className="mt-1 h-12 w-full rounded border border-[var(--border)] bg-[var(--background)] px-2">
          <option value="">{t(locale, "product.categoryNone")}</option>
          {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="text-sm" htmlFor={nameId}>{t(locale, "product.categoryNew")}<input id={nameId} name="categoryName" autoComplete="off" className="mt-1 h-12 w-full rounded border border-[var(--border)] bg-[var(--background)] px-3" /></label>
    </>
  );
}

function ShopCatalogExtras({ organizationId, tab, categories }: { organizationId: string; tab: "categories" | "discounts" | "modifiers"; categories: { id: string; name: string }[] }) {
  const locale = useShopLocale();
  const modifiers = useShopLocalValue(() => readModifiers(organizationId), DEFAULT_MODIFIERS);
  const discounts = useShopLocalValue(() => readDiscounts(organizationId), DEFAULT_DISCOUNTS);
  const [name, setName] = useState("");
  const [extra, setExtra] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  if (tab === "categories") {
    return (
      <form className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" onSubmit={async (event) => {
        event.preventDefault();
        const formElement = event.currentTarget;
        const form = new FormData(formElement);
        const label = String(form.get("name") ?? "");
        const color = String(form.get("color") ?? "#2454d8");
        const result = await createShopCategory(label);
        if (!result.ok || !result.id) { setMessage(result.error ?? ""); return; }
        writeTileColor(organizationId, result.id, color);
        setMessage(t(locale, "product.saved"));
        formElement.reset();
      }}>
        <h2 className="font-semibold">{t(locale, "product.categories")}</h2>
        {categories.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "list.emptyCategories")}</p> : null}
        <ul className="space-y-2">{categories.map((category) => <li key={category.id} className="flex min-h-12 items-center justify-between gap-3"><span>{category.name}</span><input id={`shop-category-color-${category.id}`} name="color" type="color" autoComplete="off" defaultValue="#2454d8" aria-label={t(locale, "product.color")} className="h-12 w-16" onChange={(event) => writeTileColor(organizationId, category.id, event.target.value)} /></li>)}</ul>
        <label className="block text-sm" htmlFor="shop-category-name">{t(locale, "product.name")}<input id="shop-category-name" name="name" autoComplete="off" required className="mt-1 h-12 w-full rounded border border-[var(--border)] px-3" /></label>
        <label className="block text-sm" htmlFor="shop-category-color">{t(locale, "product.color")}<input id="shop-category-color" name="color" type="color" autoComplete="off" defaultValue="#2454d8" className="mt-1 h-12 w-full" /></label>
        <button className="h-12 rounded bg-[#2454d8] px-4 font-semibold text-white" type="submit">{t(locale, "product.save")}</button>
        {message ? <p role="status">{message}</p> : null}
      </form>
    );
  }
  const rows = tab === "discounts" ? discounts : modifiers;
  return (
    <form className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" onSubmit={(event) => {
      event.preventDefault();
      if (!name.trim()) return;
      if (tab === "discounts") {
        const next = [...discounts, { name: name.trim(), rate: Number(extra.replace(",", ".")) || 0 }];
        writeDiscounts(organizationId, next);
      } else {
        const next = [...modifiers, { name: name.trim(), cents: Math.round((Number(extra.replace(",", ".")) || 0) * 100) }];
        writeModifiers(organizationId, next);
      }
      setName("");
      setExtra("");
    }}>
      <h2 className="font-semibold">{t(locale, tab === "discounts" ? "product.discounts" : "product.modifiers")}</h2>
      {rows.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, tab === "discounts" ? "list.emptyDiscounts" : "list.emptyModifiers")}</p> : null}
      <ul className="space-y-2">{rows.map((row) => <li key={row.name} className="flex min-h-12 items-center justify-between"><span>{shopSampleLabel(locale, row.name)}</span><button type="button" className="min-h-12 px-3 text-sm text-red-600" onClick={() => {
        if (tab === "discounts") {
          const next = discounts.filter((item) => item.name !== row.name);
          writeDiscounts(organizationId, next);
        } else {
          const next = modifiers.filter((item) => item.name !== row.name);
          writeModifiers(organizationId, next);
        }
      }}>{t(locale, "sale.remove")}</button></li>)}</ul>
      <input id="shop-extra-name" name="name" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} placeholder={t(locale, "product.name")} aria-label={t(locale, "product.name")} className="h-12 w-full rounded border border-[var(--border)] px-3" />
      <input id="shop-extra-value" name="value" autoComplete="off" value={extra} onChange={(event) => setExtra(event.target.value)} placeholder={tab === "discounts" ? "%" : "DH"} aria-label={tab === "discounts" ? "%" : "DH"} className="h-12 w-full rounded border border-[var(--border)] px-3" />
      <button className="h-12 rounded bg-[#2454d8] px-4 font-semibold text-white" type="submit">{t(locale, "product.save")}</button>
    </form>
  );
}


export function ProductScreen({ data }: { data: ShopScreenData }) {
  const locale = useShopLocale();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const [pending, setPending] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<ShopImportIssue[]>([]);
  const [added, setAdded] = useState<DeskProduct[]>([]);
  const [edits, setEdits] = useState<Record<string, Partial<DeskProduct>>>({});
  const [creating, setCreating] = useState(false);
  const [catalogTab, setCatalogTab] = useState<"items" | "categories" | "discounts" | "modifiers">("items");
  const owner = isShopOwnerRole(data.role);
  const fields = data.profile?.fields ?? null;
  const defaultUnit = data.profile?.defaultUnit ?? "pièce";
  const wantedTax = data.profile ? shopVatRate(data.profile.defaultVat) : (data.rates[0]?.rate ?? 20);
  const defaultTax = data.rates.some((rate) => rate.rate === wantedTax) ? String(wantedTax) : String(data.rates[0]?.rate ?? 0);
  const products = [...added.filter((item) => !data.products.some((product) => product.productId === item.productId)), ...data.products].map((product) => ({ ...product, ...edits[product.productId] }));
  async function importCatalog(file: File) {
    const parsed = parseProductCsv(await file.text());
    if (parsed.rows.length === 0) {
      setImporting(null);
      setTone("err");
      setMessage(parsed.errors[0] ?? "");
      setImportErrors([]);
      return;
    }
    const headerErrors: ShopImportIssue[] = parsed.errors.map((text, index) => ({ line: index + 1, message: text }));
    const batches: ImportTally[] = [{ created: 0, updated: 0, skipped: 0, errors: headerErrors }];
    try {
      const spans = importBatchSpans(parsed.rows.length, 20);
      for (const span of spans) {
        setImporting(`${t(locale, "import.progress")} ${span.start} / ${parsed.rows.length}`);
        const batch = await importShopProductBatch(parsed.rows.slice(span.start, span.end), data.pricesIncludeTax, span.start + 2);
        batches.push(batch);
        const soFar = combineImportResults(batches);
        setImporting(`${t(locale, "import.progress")} ${span.end} / ${parsed.rows.length}`);
        setMessage(importSummaryLine(soFar, { created: t(locale, "import.created"), updated: t(locale, "import.updated"), skipped: t(locale, "import.skipped") }));
      }
    } catch {
      batches.push({ created: 0, updated: 0, skipped: 0, errors: [{ line: 0, message: "L'import s'est interrompu. Les lignes déjà enregistrées sont conservées." }] });
    } finally {
      const tally = combineImportResults(batches);
      setImporting(null);
      setImportErrors(tally.errors);
      setTone(tally.errors.length ? "err" : "ok");
      setMessage(importSummaryLine(tally, { created: t(locale, "import.created"), updated: t(locale, "import.updated"), skipped: t(locale, "import.skipped") }));
      if (tally.created + tally.updated > 0) router.refresh();
    }
  }
  return (
    <div className="space-y-4">
      <MigrationBanner missing={data.missing} />
      <Notice text={message} tone={tone} />
      <div className="flex gap-2 overflow-x-auto" role="tablist">
        {(["items", "categories", "discounts", "modifiers"] as const).map((tab) => (
          <button key={tab} type="button" role="tab" aria-selected={catalogTab === tab} className={`min-h-12 shrink-0 rounded-full px-4 text-sm font-semibold ${catalogTab === tab ? "bg-[#2454d8] text-white" : "border border-[var(--border)] bg-[var(--card)]"}`} onClick={() => setCatalogTab(tab)}>{t(locale, tab === "items" ? "nav.items" : tab === "categories" ? "product.categories" : tab === "discounts" ? "product.discounts" : "product.modifiers")}</button>
        ))}
      </div>
      {owner && creating ? (
        <form className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-2" onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const form = event.currentTarget;
          const formData = new FormData(form);
          formData.set("pricesIncludeTax", data.pricesIncludeTax ? "1" : "0");
          setPending(true);
          try {
            const result = await createShopProduct(formData);
            setTone(result.ok ? "ok" : "err");
            setMessage(result.ok ? t(locale, "product.saved") : (result.error ?? ""));
            if (result.ok && result.id) {
              const price = parseMad(String(formData.get("price") ?? "")) ?? 0;
              const stock = Number(String(formData.get("stock") ?? "0").replace(",", ".")) || 0;
              const min = Number(String(formData.get("min") ?? "0").replace(",", ".")) || 0;
              const tax = Number(String(formData.get("tax") ?? "0").replace(",", ".")) || 0;
              const chosen = data.categories.find((item) => item.id === String(formData.get("categoryId") ?? ""));
              const categoryName = String(formData.get("categoryName") ?? "").trim() || result.category || chosen?.name || null;
              const created: DeskProduct = {
                key: result.id, productId: result.id, variantId: null, name: String(formData.get("name") ?? ""),
                sku: String(formData.get("sku") ?? "").trim() || null, barcode: String(formData.get("barcode") ?? "").trim() || null,
                unit: String(formData.get("unit") ?? "pièce"), priceCentimes: price, costCentimes: parseMad(String(formData.get("cost") ?? "")) ?? 0,
                taxRate: tax, imageUrl: null, trackStock: stock > 0, stockMilli: Math.round(stock * 1000), minStockMilli: Math.round(Math.max(0, min) * 1000),
                low: isLowShopStock(Math.round(stock * 1000), Math.round(Math.max(0, min) * 1000), stock > 0),
                category: categoryName, categoryId: result.categoryId ?? chosen?.id ?? null,
              };
              setAdded((current) => [created, ...current]);
              form.reset();
              setPhoto(null);
              setPending(false);
              router.refresh();
            }
            if (result.ok && result.id && photo) {
              const productId = result.id;
              const file = photo;
              void (async () => {
                try {
                  const blob = await compressProductPhoto(file);
                  const path = `organizations/${data.organizationId}/${productId}.jpg`;
                  const uploaded = await createClient().storage.from("shop-product-images").upload(path, blob, { contentType: "image/jpeg", upsert: true });
                  if (uploaded.error) {
                    setTone("err");
                    setMessage("Produit enregistré, mais la photo n'a pas été envoyée.");
                    return;
                  }
                  const saved = await setShopProductImage(productId, path);
                  if (!saved.ok) {
                    setTone("err");
                    setMessage(saved.error ?? "La photo n'a pas été enregistrée.");
                  } else if (saved.url) {
                    setAdded((current) => current.map((item) => item.productId === productId ? { ...item, imageUrl: saved.url ?? null } : item));
                  }
                } catch {
                  setTone("err");
                  setMessage("Produit enregistré, mais la photo n'a pas pu être préparée.");
                }
              })();
            }
            if (result.ok && !result.id) {
              form.reset();
              setPhoto(null);
            }
          } catch {
            setTone("err");
            setMessage(t(locale, "close.failed"));
          } finally {
            setPending(false);
          }
        }}>
          <h2 className="sm:col-span-2 font-semibold">{t(locale, "product.new")}</h2>
          <Field label={t(locale, "product.name")} name="name" required />
          <CategoryFields categories={data.categories} />
          <Field label={t(locale, "product.price")} name="price" required />
          <Field label={t(locale, "product.cost")} name="cost" />
          <Field label={t(locale, "product.barcode")} name="barcode" />
          <Field label={t(locale, "product.stock")} name="stock" defaultValue="0" />
          <label className="text-sm" htmlFor="shop-product-unit">{t(locale, "product.soldBy")}<select autoComplete="off" id="shop-product-unit" name="unit" defaultValue={defaultUnit === "kg" || defaultUnit === "g" ? "kg" : "pièce"} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2"><option value="pièce">{t(locale, "product.byUnit")}</option><option value="kg">{t(locale, "product.byWeight")}</option></select></label>
          <label className="text-sm" htmlFor="shop-product-color">{t(locale, "product.color")}<input autoComplete="off" id="shop-product-color" type="color" name="tileColor" defaultValue="#2454d8" className="mt-1 h-12 w-full rounded border border-[var(--border)] bg-[var(--background)]" /></label>
          <label className="text-sm" htmlFor="shop-product-tax">{t(locale, "product.tax")}<select autoComplete="off" id="shop-product-tax" name="tax" defaultValue={defaultTax} className="mt-1 h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2">{data.rates.map((rate) => <option key={rate.name} value={rate.rate}>{shopSampleLabel(locale, rate.name)}</option>)}</select></label>
          <label className="text-sm sm:col-span-2" htmlFor="shop-product-photo">{t(locale, "product.photo")}<input autoComplete="off" id="shop-product-photo" name="photo" type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} /><span className="text-xs text-[var(--muted)]">{t(locale, "product.photoHint")}</span></label>
          <details className="sm:col-span-2">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold">{t(locale, "product.more")}</summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label={t(locale, "product.sku")} name="sku" />
              <button type="button" className="h-12 self-end rounded-[var(--radius-md)] border border-[var(--border)] px-3 text-sm font-semibold" onClick={(event) => { const input = event.currentTarget.form?.elements.namedItem("barcode"); if (input instanceof HTMLInputElement) input.value = suggestEan13(input.value || String(Date.now())); }}>{t(locale, "product.ean")}</button>
              <Field label={t(locale, "product.min")} name="min" defaultValue="0" />
              {showPresetField(fields, "pack") ? <Field label={t(locale, "product.pack")} name="packBarcode" /> : null}
              {showPresetField(fields, "pack") ? <Field label={t(locale, "product.packQty")} name="packQty" /> : null}
              {showPresetField(fields, "pack") ? <Field label={t(locale, "product.packPrice")} name="packPrice" /> : null}
              {showPresetField(fields, "wholesale") ? <Field label={t(locale, "product.wholesale")} name="wholesale" /> : null}
              {showPresetField(fields, "wholesale") ? <Field label={t(locale, "product.semi")} name="semi" /> : null}
              <Field label={t(locale, "product.variant")} name="variant" />
              <ProductAttributeFields fields={fields} />
            </div>
          </details>
          <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-60 sm:col-span-2" type="submit" disabled={pending} aria-busy={pending}>{pending ? t(locale, "sale.saving") : t(locale, "product.save")}</button>
        </form>
      ) : null}
      {owner ? <div className="space-y-2 text-sm">
        <p>{t(locale, "import.example")}</p>
        <a className="inline-flex min-h-11 items-center font-semibold text-[var(--primary)]" href={`data:text/csv;charset=utf-8,${encodeURIComponent(PRODUCT_CSV_TEMPLATE)}`} download="felexia-produits.csv">{t(locale, "import.template")}</a>
        <label className="block" htmlFor="shop-product-import">{t(locale, "product.import")}<input autoComplete="off" id="shop-product-import" name="import" type="file" accept=".csv,text/csv" className="mt-1 block text-sm" onChange={(event) => {
          const file = event.target.files?.[0];
          event.currentTarget.value = "";
          if (!file) return;
          void importCatalog(file);
        }} /></label>
        {data.businessType === "grocery" || data.businessType === "cafe" || !data.businessType ? <button type="button" className="h-11 rounded border border-[var(--border)] px-3 font-semibold" onClick={() => void seedShopStarterCatalog(data.businessType === "cafe" ? "cafe" : "grocery").then((result) => { setTone(result.created + result.updated > 0 ? "ok" : "err"); setMessage(result.created + result.updated > 0 ? t(locale, "import.starterDone") : (result.errors[0]?.message ?? "")); setImportErrors(result.errors); if (result.created + result.updated > 0) router.refresh(); })}>{t(locale, "import.starter")}</button> : null}
        {importing ? <p className="font-semibold" role="status">{importing}</p> : null}
        {importErrors.length ? <ul className="space-y-1 text-[var(--danger)]">{importErrors.slice(0, 12).map((issue) => <li key={`${issue.line}-${issue.message}`}>Ligne {issue.line} : {issue.message}</li>)}</ul> : null}
      </div> : null}
      {catalogTab === "items" ? <ProductTable products={products} categories={data.categories} organizationId={data.organizationId} pricesIncludeTax={data.pricesIncludeTax} rates={data.rates} fields={fields} editable={owner} onUpdated={(product) => setEdits((current) => ({ ...current, [product.productId]: product }))} /> : <ShopCatalogExtras organizationId={data.organizationId} tab={catalogTab} categories={data.categories} />}
      {owner && catalogTab === "items" ? <button type="button" className="fixed bottom-6 end-6 z-20 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#2454d8] text-3xl font-semibold text-white shadow-lg" aria-label={t(locale, "product.new")} onClick={() => setCreating((value) => !value)}>+</button> : null}
    </div>
  );
}

export function ProductTable({ products, categories = [], organizationId, pricesIncludeTax = true, rates = [], fields = null, editable = false, showStock = false, onUpdated }: { products: DeskProduct[]; categories?: { id: string; name: string }[]; organizationId?: string; pricesIncludeTax?: boolean; rates?: ShopRate[]; fields?: ShopPresetFields | null; editable?: boolean; showStock?: boolean; onUpdated?: (product: DeskProduct) => void }) {
  const locale = useShopLocale();
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const [photo, setPhoto] = useState<File | null>(null);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [stocks, setStocks] = useState<Record<string, number>>({});
  const [photos, setPhotos] = useState<Record<string, string>>({});
  return (
    <div className="space-y-2">
      <Notice text={message} tone={tone} />
      {products.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "list.emptyProducts")}</p> : null}
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
        {products.map((product) => (
          <li key={product.key} className="space-y-3 px-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3"><ProductTileMedia name={product.name} imageUrl={photos[product.productId] ?? product.imageUrl} compact /><span><span className="block font-medium">{product.name}</span><span className="text-xs text-[var(--muted)]">{product.sku} {product.barcode}</span>{showStock ? <span className="block text-xs">{product.trackStock || (stocks[product.productId] ?? product.stockMilli) > 0 ? `${((stocks[product.productId] ?? product.stockMilli) / 1000).toLocaleString("fr-MA")} ${product.soldByWeight ? "kg" : product.unit ?? ""}`.trim() : "—"}</span> : null}</span></span>
              <span className="text-end text-sm">{formatCentimes(prices[product.productId] ?? product.priceCentimes, locale)}<span className="block text-xs text-[var(--muted)]">{product.taxRate === 0 ? t(locale, "doc.exempt") : `${product.taxRate} %`}</span>{product.low ? <span className="block text-xs text-[var(--danger)]">{t(locale, "product.low")}</span> : null}{editable ? <button type="button" className="mt-1 block min-h-11 text-xs font-semibold text-[var(--primary)]" onClick={() => { setEditing(editing === product.productId ? null : product.productId); setPhoto(null); }}>{t(locale, "product.edit")}</button> : null}</span>
            </div>
            {editable && editing === product.productId ? (
              <form className="grid gap-2 sm:grid-cols-2" onSubmit={async (event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const formData = new FormData(form);
                formData.set("pricesIncludeTax", pricesIncludeTax ? "1" : "0");
                const result = await updateShopProduct(product.productId, formData);
                if (!result.ok) { setTone("err"); setMessage(result.error ?? ""); return; }
                const price = parseMad(String(formData.get("price") ?? "")) ?? product.priceCentimes;
                const stockTarget = String(formData.get("stockTarget") ?? "").trim();
                const stockMilli = stockTarget ? Math.round(Number(stockTarget.replace(",", ".")) * 1000) : product.stockMilli;
                setPrices((current) => ({ ...current, [product.productId]: price }));
                if (stockTarget) setStocks((current) => ({ ...current, [product.productId]: stockMilli }));
                const categoryName = String(formData.get("categoryName") ?? "").trim() || result.category || categories.find((item) => item.id === String(formData.get("categoryId") ?? ""))?.name || null;
                let imageUrl = product.imageUrl;
                let photoError: string | null = null;
                if (photo && organizationId) {
                  try {
                    const blob = await compressProductPhoto(photo);
                    const path = `organizations/${organizationId}/${product.productId}.jpg`;
                    const uploaded = await createClient().storage.from("shop-product-images").upload(path, blob, { contentType: "image/jpeg", upsert: true });
                    if (uploaded.error) photoError = "La photo n'a pas été envoyée. Réessayez avec un JPEG, PNG ou WebP.";
                    else {
                      const saved = await setShopProductImage(product.productId, path);
                      if (!saved.ok || !saved.url) photoError = saved.error ?? "La photo n'a pas été enregistrée.";
                      else imageUrl = `${saved.url}?v=${Date.now()}`;
                    }
                  } catch {
                    photoError = "La photo n'a pas pu être préparée.";
                  }
                }
                if (imageUrl) setPhotos((current) => ({ ...current, [product.productId]: imageUrl as string }));
                onUpdated?.({ ...product, name: String(formData.get("name") ?? product.name), priceCentimes: price, stockMilli, sku: String(formData.get("sku") ?? "").trim() || null, barcode: String(formData.get("barcode") ?? "").trim() || null, shopVariant: String(formData.get("shopVariant") ?? product.shopVariant ?? "").trim() || null, shopSerial: String(formData.get("shopSerial") ?? product.shopSerial ?? "").trim() || null, shopLot: String(formData.get("shopLot") ?? product.shopLot ?? "").trim() || null, category: categoryName, categoryId: result.categoryId ?? null, imageUrl, trackStock: stockTarget ? true : product.trackStock });
                setTone(photoError ? "err" : "ok");
                setMessage(photoError ?? t(locale, "product.saved"));
                setEditing(null);
                setPhoto(null);
              }}>
                <input autoComplete="off" id={`shop-edit-variant-${product.productId}`} type="hidden" name="variantId" value={product.variantId ?? ""} />
                <Field label={t(locale, "product.name")} name="name" defaultValue={product.name} />
                <CategoryFields categories={categories} categoryId={product.categoryId ?? ""} />
                <Field label={t(locale, "product.price")} name="price" required defaultValue={((prices[product.productId] ?? product.priceCentimes) / 100).toFixed(2)} />
                <Field label={t(locale, "product.stock")} name="stockTarget" defaultValue={((stocks[product.productId] ?? product.stockMilli) / 1000).toString()} />
                <Field label={t(locale, "product.sku")} name="sku" defaultValue={product.sku ?? ""} />
                <label className="text-sm" htmlFor={`shop-edit-unit-${product.productId}`}>{t(locale, "product.unit")}<select autoComplete="off" id={`shop-edit-unit-${product.productId}`} name="unit" defaultValue={product.soldByWeight ? "kg" : product.unit ?? "pièce"} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2"><option value="pièce">{t(locale, "product.byUnit")}</option><option value="kg">kg</option><option value="g">g</option><option value="L">L</option></select></label>
                {showPresetField(fields, "barcode") ? <Field label={t(locale, "product.barcode")} name="barcode" defaultValue={product.barcode ?? ""} /> : <input autoComplete="off" id={`shop-edit-barcode-${product.productId}`} type="hidden" name="barcode" value={product.barcode ?? ""} />}
                {showPresetField(fields, "pack") ? <Field label={t(locale, "product.pack")} name="packBarcode" defaultValue={product.packBarcode ?? ""} /> : null}
                {showPresetField(fields, "pack") ? <Field label={t(locale, "product.packQty")} name="packQty" defaultValue={product.packQuantity ? String(product.packQuantity) : ""} /> : null}
                {showPresetField(fields, "pack") ? <Field label={t(locale, "product.packPrice")} name="packPrice" defaultValue={product.packPriceCentimes ? (product.packPriceCentimes / 100).toFixed(2) : ""} /> : null}
                {showPresetField(fields, "wholesale") ? <Field label={t(locale, "product.wholesale")} name="wholesale" defaultValue={product.wholesaleCentimes ? (product.wholesaleCentimes / 100).toFixed(2) : ""} /> : null}
                {showPresetField(fields, "wholesale") ? <Field label={t(locale, "product.semi")} name="semi" defaultValue={product.semiWholesaleCentimes ? (product.semiWholesaleCentimes / 100).toFixed(2) : ""} /> : null}
                <ProductAttributeFields fields={fields} variant={product.shopVariant ?? ""} serial={product.shopSerial ?? ""} lot={product.shopLot ?? ""} />
                {showPresetField(fields, "barcode") ? <button type="button" className="h-11 self-end rounded border border-[var(--border)] px-3 text-sm font-semibold" onClick={(event) => { const input = event.currentTarget.form?.elements.namedItem("barcode"); if (input instanceof HTMLInputElement && !input.value) input.value = suggestEan13(product.productId); }}>{t(locale, "product.ean")}</button> : null}
                <label className="text-sm" htmlFor={`shop-edit-tax-${product.productId}`}>{t(locale, "product.tax")}<select autoComplete="off" id={`shop-edit-tax-${product.productId}`} name="tax" defaultValue={String(product.taxRate)} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2">{rates.map((rate) => <option key={rate.name} value={rate.rate}>{shopSampleLabel(locale, rate.name)}</option>)}</select></label>
                <label className="text-sm" htmlFor={`shop-edit-photo-${product.productId}`}>{t(locale, "product.photo")}<input autoComplete="off" id={`shop-edit-photo-${product.productId}`} name="photo" type="file" accept="image/*" className="mt-1 block w-full text-sm" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} /></label>
                <button className="h-11 rounded bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)] sm:col-span-2" type="submit">{t(locale, "product.save")}</button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StockScreen({ data }: { data: ShopScreenData }) {
  const locale = useShopLocale();
  const [message, setMessage] = useState<string | null>(null);
  const [productId, setProductId] = useState(data.products[0]?.productId ?? "");
  const value = stockValue(data.products.map((product) => ({ sku: product.sku, name: product.name, quantityMilli: product.stockMilli, costCentimes: product.costCentimes })));
  return (
    <div className="space-y-4">
      <MigrationBanner missing={data.missing} />
      <p className="text-lg font-semibold">{t(locale, "stock.value")} {formatCentimes(value, locale)}</p>
      {isShopOwnerRole(data.role) ? (
        <form className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const product = data.products.find((item) => item.productId === productId);
          const result = await receiveShopStock(productId, product?.variantId ?? null, String(form.get("qty") ?? ""));
          setMessage(result.ok ? t(locale, "stock.receive") : (result.error ?? ""));
        }}>
          <h2 className="font-semibold">{t(locale, "stock.receive")}</h2>
          <select autoComplete="off" id="shop-stock-product" name="product" aria-label={t(locale, "stock.receive")} className="h-11 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2" value={productId} onChange={(event) => setProductId(event.target.value)}>
            {data.products.map((product) => <option key={product.key} value={product.productId}>{product.name}</option>)}
          </select>
          <Field label={t(locale, "sale.qty")} name="qty" />
          <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "product.save")}</button>
        </form>
      ) : null}
      <Notice text={message} />
      <ProductTable products={data.products} showStock />
    </div>
  );
}

export function ShopListEmpty({ label }: { label: "list.emptyProducts" | "list.emptyCustomers" | "list.emptyTickets" | "list.emptyReports" | "list.emptyStaff" | "list.emptyFloor" | "list.emptyKitchen" | "list.emptyQuotes" | "list.emptyClose" }) {
  const locale = useShopLocale();
  return <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, label)}</p>;
}

export function CustomerScreen({ customers, missing }: { customers: DeskCustomer[]; missing: boolean }) {
  const locale = useShopLocale();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <MigrationBanner missing={missing} />
      <form className="grid gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4 sm:grid-cols-2" action={async (formData) => {
        const result = await createShopCustomer(formData);
        setMessage(result.ok ? t(locale, "customer.save") : (result.error ?? ""));
      }}>
        <Field label={t(locale, "customer.name")} name="name" autoComplete="name" />
        <Field label={t(locale, "customer.phone")} name="phone" autoComplete="tel" />
        <Field label={t(locale, "customer.ice")} name="ice" autoComplete="off" />
        <Field label={t(locale, "customer.limit")} name="limit" autoComplete="off" />
        <p className="text-xs text-[var(--muted)] sm:col-span-2">{t(locale, "customer.limitHint")}</p>
        <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)] sm:col-span-2" type="submit">{t(locale, "customer.save")}</button>
      </form>
      <Notice text={message} />
      {customers.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "list.emptyCustomers")}</p> : null}
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
        {customers.map((customer) => {
          const link = customer.phone ? whatsAppReminderUrl(customer.phone, `${customer.name} : ${formatCentimes(customer.balanceCentimes, locale)}`) : null;
          return (
            <li key={customer.id} className="space-y-2 px-3 py-3">
              <div className="flex items-center justify-between gap-3"><span className="font-medium">{customer.name}</span><span>{formatCentimes(customer.balanceCentimes, locale)}</span></div>
              <p className="text-xs text-[var(--muted)]">{customer.ice ? `ICE ${customer.ice}` : ""} {t(locale, "customer.limit")} {customer.limitCentimes <= 0 ? t(locale, "customer.noCredit") : formatCentimes(customer.limitCentimes, locale)}</p>
              <div className="flex flex-wrap gap-2">
                {link ? <a className="rounded-full border border-[var(--border)] px-3 py-2 text-sm" href={link} target="_blank" rel="noreferrer">{t(locale, "customer.reminder")}</a> : null}
                <form className="flex gap-2" action={async (formData) => {
                  const result = await collectShopCredit(customer.id, String(formData.get("amount") ?? ""), String(formData.get("method") ?? "cash"));
                  setMessage(result.ok ? t(locale, "customer.collect") : (result.error ?? ""));
                }}>
                  <input autoComplete="off" id={`shop-credit-amount-${customer.id}`} name="amount" placeholder="0,00" aria-label={t(locale, "customer.collect")} className="h-10 w-24 rounded border border-[var(--border)] px-2" />
                  <select autoComplete="off" id={`shop-credit-method-${customer.id}`} name="method" aria-label={t(locale, "sale.cash")} className="h-10 rounded border border-[var(--border)] px-2"><option value="cash">{t(locale, "sale.cash")}</option><option value="card">{t(locale, "sale.card")}</option><option value="transfer">{t(locale, "sale.transfer")}</option></select>
                  <button className="h-10 rounded bg-[var(--primary)] px-3 text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "customer.collect")}</button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReportScreen({ tickets, products, missing }: { tickets: ReportTicket[]; products: DeskProduct[]; missing: boolean }) {
  const locale = useShopLocale();
  const day = new Date().toISOString().slice(0, 10);
  const daily = dailySales(tickets, day);
  const best = bestSellers(tickets);
  const margin = grossMargin(tickets);
  const value = stockValue(products.map((product) => ({ sku: product.sku, name: product.name, quantityMilli: product.stockMilli, costCentimes: product.costCentimes })));
  return (
    <div className="space-y-4">
      <MigrationBanner missing={missing} />
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4"><h2 className="text-sm text-[var(--muted)]">{t(locale, "report.daily")}</h2><p className="text-2xl font-semibold">{formatCentimes(daily.netCentimes, locale)}</p><p className="text-xs">{t(locale, "report.sales")} {formatCentimes(daily.salesCentimes, locale)} · {t(locale, "report.returns")} {formatCentimes(daily.returnsCentimes, locale)}</p></article>
        <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4"><h2 className="text-sm text-[var(--muted)]">{t(locale, "report.margin")}</h2><p className="text-2xl font-semibold">{formatCentimes(margin.marginCentimes, locale)}</p></article>
        <article className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4"><h2 className="text-sm text-[var(--muted)]">{t(locale, "stock.value")}</h2><p className="text-2xl font-semibold">{formatCentimes(value, locale)}</p></article>
      </section>
      <section>
        <h2 className="mb-2 font-semibold">{t(locale, "report.best")}</h2>
        {best.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "list.emptyReports")}</p> : null}
        <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
          {best.map((row) => <li key={row.description} className="flex justify-between px-3 py-2 text-sm"><span>{row.description}</span><span>{formatCentimes(row.totalCentimes, locale)}</span></li>)}
        </ul>
      </section>
    </div>
  );
}

export function CloseScreen({ missing, session }: { missing: boolean; session: ShopSessionInfo | null }) {
  const locale = useShopLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const [pending, setPending] = useState(false);
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof closeShopSession>> | null>(null);
  const [managerDraft, setManagerDraft] = useState("");
  const [managerPrompt, setManagerPrompt] = useState<string | null>(null);
  async function submitClose(pin: string) {
    const form = formRef.current;
    if (!form || pending) return;
    const trimmed = pin.trim();
    if (!trimmed) {
      setManagerDraft("");
      setManagerPrompt(t(locale, "lock.manager"));
      return;
    }
    const formData = new FormData(form);
    setPending(true);
    setSummary(null);
    try {
      const result = await closeShopSession(String(formData.get("counted") ?? ""), String(formData.get("notes") ?? ""), trimmed);
      if (!result.ok) {
        const code = result.error ?? "";
        const kind = managerPromptForError(code, true);
        if (kind === "locked") {
          setManagerPrompt(t(locale, "lock.locked"));
          return;
        }
        if (kind === "confirm") {
          setManagerPrompt(t(locale, "lock.manager"));
          return;
        }
        if (kind === "invalid") {
          const left = code.split(":")[1];
          setManagerPrompt(left ? `${t(locale, "lock.managerInvalid")} ${t(locale, "lock.remaining")} : ${left}.` : t(locale, "lock.managerInvalid"));
          return;
        }
        setTone("err");
        setMessage(spoken(locale, code || t(locale, "close.failed")));
        return;
      }
      setManagerPrompt(null);
      setManagerDraft("");
      setTone("ok");
      setMessage(t(locale, "close.done"));
      setSummary(result);
      form.reset();
    } catch {
      setTone("err");
      setMessage(t(locale, "close.failed"));
    } finally {
      setPending(false);
    }
  }
  return (
    <>
    <form ref={formRef} className="max-w-md space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" onSubmit={(event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      void submitClose(String(formData.get("managerPin") ?? ""));
    }}>
      <MigrationBanner missing={missing} />
      {summary ? null : <SessionLine session={session} />}
      <h2 className="font-semibold">{summary?.zNumber ?? t(locale, "nav.close")}</h2>
      <Notice text={message} tone={tone} />
      {summary ? (
        <div className="shop-print space-y-2 text-sm">
          <style>{`@page { size: 80mm auto; margin: 0; } @media print { .no-print { display: none !important; } }`}</style>
          <p className="font-semibold">{t(locale, "close.z")} {summary.zNumber}</p>
          <p>{t(locale, "close.sales")} {summary.salesCount ?? 0} · {t(locale, "close.voids")} {summary.voidCount ?? 0}</p>
          <p>{t(locale, "close.discounts")} {formatCentimes(summary.discountCentimes ?? 0, locale)}</p>
          <p>{t(locale, "close.tip")} {formatCentimes(summary.tipCentimes ?? 0, locale)}</p>
          <p>{t(locale, "close.service")} {formatCentimes(summary.serviceCentimes ?? 0, locale)}</p>
          <p>{t(locale, "close.opening")} {formatCentimes(summary.openingCentimes ?? 0, locale)}</p>
          <ul>{(summary.payments ?? []).map((payment) => <li key={payment.method}>{paymentLabel(locale, payment.method as "cash")} {formatCentimes(payment.amountCentimes, locale)}</li>)}</ul>
          <ul>{(summary.taxes ?? []).map((slice) => <li key={slice.rate}>{slice.rate} % · HT {formatCentimes(slice.htCentimes, locale)} · TVA {formatCentimes(slice.taxCentimes, locale)}</li>)}</ul>
          <p>{t(locale, "close.expected")} {formatCentimes(summary.expectedCentimes ?? 0, locale)}</p>
          <p>{t(locale, "close.counted")} {formatCentimes(summary.countedCentimes ?? 0, locale)}</p>
          <p className="font-semibold">{t(locale, "close.difference")} {formatCentimes(summary.differenceCentimes ?? 0, locale)}</p>
          <button type="button" className="no-print h-12 w-full rounded bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]" onClick={() => window.print()}>{t(locale, "common.print")}</button>
        </div>
      ) : null}
      {summary ? null : (
        <>
          <Field label={t(locale, "close.counted")} name="counted" />
          <Field label={t(locale, "close.note")} name="notes" />
          <Field label={t(locale, "lock.pin")} name="managerPin" />
          <button className="h-12 w-full rounded-[var(--radius-md)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-60" type="submit" disabled={pending} aria-busy={pending}>{pending ? t(locale, "sale.saving") : t(locale, "close.submit")}</button>
        </>
      )}
    </form>
    {managerPrompt ? (
      <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="close-manager-pin">
        <div className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4">
          <h2 id="close-manager-pin" className="text-lg font-semibold">{t(locale, "lock.managerTitle")}</h2>
          <p className="text-sm" role="status">{managerPrompt}</p>
          <input id="shop-close-pin" name="managerPin" inputMode="numeric" autoComplete="off" value={managerDraft} onChange={(event) => setManagerDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void submitClose(managerDraft); } }} aria-label={t(locale, "receipt.pin")} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" />
          <div className="flex gap-2">
            <button type="button" className="h-11 flex-1 rounded border border-[var(--border)]" onClick={() => setManagerPrompt(null)}>{t(locale, "common.back")}</button>
            <button type="button" className="h-11 flex-1 rounded bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]" onClick={() => void submitClose(managerDraft)}>{t(locale, "sale.confirm")}</button>
          </div>
        </div>
      </div>
    ) : null}
    </>
  );
}

export function SettingsScreen({ data }: { data: ShopScreenData }) {
  const locale = useShopLocale();
  const [rates, setRates] = useState<ShopRate[]>(data.rates);
  const [width, setWidth] = useState<58 | 80>(data.width);
  const [include, setInclude] = useState(data.pricesIncludeTax);
  const [message, setMessage] = useState<string | null>(null);
  const [staffMessage, setStaffMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"ok" | "err">("ok");
  const [staffTone, setStaffTone] = useState<"ok" | "err">("ok");
  const [identity, setIdentity] = useState<ShopCompanyForm>(data.company);
  const [identityPending, setIdentityPending] = useState(false);
  const owner = isShopOwnerRole(data.role);
  const router = useRouter();
  const [staffPending, setStaffPending] = useState(false);
  const [createdStaff, setCreatedStaff] = useState<{ id: string; name: string; role: string }[]>([]);
  const staff = [...data.staff, ...createdStaff.filter((person) => !data.staff.some((item) => item.name.trim().toLocaleLowerCase("fr") === person.name.trim().toLocaleLowerCase("fr")))];
  return (
    <div className="max-w-5xl space-y-6">
    <form className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-4" onSubmit={async (event) => {
      event.preventDefault();
      if (!owner || identityPending) return;
      setIdentityPending(true);
      try {
        const result = await saveShopIdentity(identity);
        setTone(result.ok ? "ok" : "err");
        setMessage(result.ok ? t(locale, "settings.identitySaved") : (result.error ?? ""));
      } catch {
        setTone("err");
        setMessage(t(locale, "close.failed"));
      } finally {
        setIdentityPending(false);
      }
    }}>
      <h2 className="font-semibold">{t(locale, "settings.identity")}</h2>
      <p className="text-sm text-[var(--muted)]">{t(locale, "settings.identityHint")}</p>
      <label className="block text-sm" htmlFor="shop-identity-name">{t(locale, "settings.name")}<input autoComplete="organization" id="shop-identity-name" name="legalName" required value={identity.legalName} onChange={(event) => setIdentity({ ...identity, legalName: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      <label className="block text-sm" htmlFor="shop-identity-address">{t(locale, "settings.address")}<input autoComplete="street-address" id="shop-identity-address" name="address" value={identity.address} onChange={(event) => setIdentity({ ...identity, address: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      <label className="block text-sm" htmlFor="shop-identity-city">{t(locale, "settings.city")}<input autoComplete="address-level2" id="shop-identity-city" name="city" value={identity.city} onChange={(event) => setIdentity({ ...identity, city: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      <label className="block text-sm" htmlFor="shop-identity-ice">ICE<input autoComplete="off" id="shop-identity-ice" name="ice" inputMode="numeric" value={identity.ice} onChange={(event) => setIdentity({ ...identity, ice: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      <label className="block text-sm" htmlFor="shop-identity-if">{t(locale, "settings.if")}<input autoComplete="off" id="shop-identity-if" name="ifNumber" value={identity.ifNumber} onChange={(event) => setIdentity({ ...identity, ifNumber: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      <label className="block text-sm" htmlFor="shop-identity-rc">{t(locale, "settings.rc")}<input autoComplete="off" id="shop-identity-rc" name="rc" value={identity.rc} onChange={(event) => setIdentity({ ...identity, rc: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      <label className="block text-sm" htmlFor="shop-identity-tp">{t(locale, "settings.tp")}<input autoComplete="off" id="shop-identity-tp" name="tp" value={identity.tp} onChange={(event) => setIdentity({ ...identity, tp: event.target.value })} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2" /></label>
      {owner ? <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-60" type="submit" disabled={identityPending}>{identityPending ? t(locale, "sale.saving") : t(locale, "settings.save")}</button> : null}
    </form>
    {owner ? <ShopPresetPicker current={data.businessType} storedWidth={data.storedTicketWidth} pricesIncludeTax={data.pricesIncludeTax} rates={data.rates} /> : null}
    {owner ? <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const formElement = event.currentTarget;
      const form = new FormData(formElement);
      if (staffPending) return;
      const role = String(form.get("role") ?? "cashier");
      const name = String(form.get("name") ?? "");
      setStaffPending(true);
      try {
        const result = await saveShopStaff(name, role === "server" || role === "manager" ? role : "cashier", String(form.get("pin") ?? ""));
        setStaffTone(result.ok ? "ok" : "err");
        setStaffMessage(result.ok ? t(locale, "staff.saved") : (result.error ?? ""));
        if (result.ok) {
          setCreatedStaff((current) => [...current, { id: crypto.randomUUID(), name: name.trim(), role }]);
          formElement.reset();
          router.refresh();
        }
      } finally {
        setStaffPending(false);
      }
    }}>
      <h2 className="font-semibold">{t(locale, "lock.pin")}</h2>
      <Notice text={staffMessage} tone={staffTone} />
      <p className="text-sm font-semibold">{t(locale, "staff.list")}</p>
      {staff.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "list.emptyStaff")}</p> : <ul className="text-sm">{staff.map((person) => <li key={person.id}>{person.name} · {person.role}</li>)}</ul>}
      <input autoComplete="name" id="shop-staff-name" name="name" required placeholder={t(locale, "product.name")} aria-label={t(locale, "product.name")} className="h-12 w-full rounded border border-[var(--border)] px-2" />
      <select autoComplete="off" id="shop-staff-role" name="role" aria-label={t(locale, "staff.list")} className="h-12 w-full rounded border border-[var(--border)] px-2"><option value="cashier">{t(locale, "staff.cashier")}</option><option value="server">{t(locale, "staff.server")}</option><option value="manager">{t(locale, "staff.manager")}</option></select>
      <input id="shop-staff-pin" name="pin" required inputMode="numeric" autoComplete="off" placeholder="0000" aria-label={t(locale, "lock.pin")} className="h-12 w-full rounded border border-[var(--border)] px-2" />
      <button className="h-12 rounded bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)] disabled:opacity-60" type="submit" disabled={staffPending}>{staffPending ? t(locale, "sale.saving") : t(locale, "settings.save")}</button>
    </form> : null}
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault();
      const result = await saveShopSettings(width, include, rates);
      setTone(result.ok ? "ok" : "err");
      setMessage(result.ok ? t(locale, "settings.saved") : (result.error ?? ""));
    }}>
      <MigrationBanner missing={data.missing} />
      <label className="block text-sm" htmlFor="shop-ticket-width">{t(locale, "settings.width")}<select autoComplete="off" id="shop-ticket-width" name="width" className="mt-1 h-11 w-full rounded border border-[var(--border)] bg-[var(--card)] px-2" value={width} onChange={(event) => setWidth(event.target.value === "58" ? 58 : 80)}><option value={80}>80 mm</option><option value={58}>58 mm</option></select></label>
      <label className="flex items-center gap-2 text-sm" htmlFor="shop-prices-include"><input autoComplete="off" id="shop-prices-include" name="pricesIncludeTax" type="checkbox" checked={include} onChange={(event) => setInclude(event.target.checked)} />{t(locale, "settings.include")}</label>
      <h2 className="font-semibold">{t(locale, "settings.tax")}</h2>
      {rates.map((rate, index) => (
        <div key={`${rate.name}-${index}`} className="flex gap-2">
          <input autoComplete="off" id={`shop-rate-name-${index}`} name="rateName" aria-label={t(locale, "settings.tax")} className="h-11 flex-1 rounded border border-[var(--border)] px-2" value={rate.name} onChange={(event) => setRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} />
          <input autoComplete="off" id={`shop-rate-value-${index}`} name="rate" aria-label={t(locale, "product.tax")} className="h-11 w-24 rounded border border-[var(--border)] px-2" value={String(rate.rate)} onChange={(event) => setRates((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, rate: Number(event.target.value.replace(",", ".")) || 0 } : item))} />
        </div>
      ))}
      <button type="button" className="text-sm font-semibold text-[var(--primary)]" onClick={() => setRates([{ name: "20 %", rate: 20 }, { name: "10 %", rate: 10 }, { name: "Exonéré", rate: 0 }])}>{t(locale, "settings.addRates")}</button>
      <p className="text-xs leading-5 text-[var(--muted)]">{t(locale, "app.fiscal")}</p>
      <button className="h-11 rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]" type="submit">{t(locale, "settings.save")}</button>
      <Notice text={message} tone={tone} />
    </form>
    <ShopToast text={tone === "ok" ? message : null} />
    </div>
  );
}

function refundMessage(locale: ReturnType<typeof useShopLocale>, code: string, sentPin: boolean): string {
  const kind = managerPromptForError(code, sentPin);
  if (kind === "invalid") return t(locale, "lock.managerInvalid");
  if (kind === "locked") return t(locale, "lock.locked");
  if (kind) return t(locale, "lock.manager");
  if (code === "receipt.done" || code === "receipt.over" || code.startsWith("receipt.") || code.startsWith("sale.") || code.startsWith("lock.")) return t(locale, code as "receipt.done");
  return t(locale, "sale.failed");
}

function ShopWhen({ iso }: { iso: string }) {
  const locale = useShopLocale();
  return <span className="block text-xs text-[var(--muted)]">{formatShopDateTime(iso, locale)}</span>;
}

export function TicketList({ tickets, missing, quotes = false, preview = false }: { tickets: ReportTicket[]; missing: boolean; quotes?: boolean; preview?: boolean }) {
  const locale = useShopLocale();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [refundId, setRefundId] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<number[]>([]);
  const [pin, setPin] = useState("");
  const [askPin, setAskPin] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const { session: staffSession, locked, lockTill } = useShopStaffSession();
  const needle = query.trim().toLocaleLowerCase("fr");
  const rows = tickets.filter((ticket) => quotes ? ticket.kind === "quote" : ticket.kind !== "quote").filter((ticket) => !needle || `${ticket.number ?? ""} ${ticket.status}`.toLocaleLowerCase("fr").includes(needle));
  const paths = useShopPaths();
  const refund = tickets.find((ticket) => ticket.id === refundId) ?? null;
  const history = tickets.map((ticket) => ({
    id: ticket.id,
    parentTicketId: ticket.parentTicketId,
    kind: ticket.kind,
    status: ticket.status,
    lines: ticket.lines.map(refundLineSource),
    payments: ticket.payments,
  }));
  const sources = refund ? refund.lines.map(refundLineSource).filter((line) => line.direction !== "in") : [];
  const refunded = refund ? ticketFullyRefunded({ id: refund.id, lines: refund.lines.map(refundLineSource) }, history) : false;
  if (locked) return <ShopTillLock />;
  return (
    <div className="space-y-3">
      <MigrationBanner missing={missing} />
      <input autoComplete="off" id="shop-ticket-search" name="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t(locale, "receipt.search")} aria-label={t(locale, "receipt.search")} className="h-12 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3" />
      {message && !refund ? <p className="text-sm font-semibold" role="status">{message}</p> : null}
      {rows.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "list.emptyTickets")}</p> : null}
      <ul className="divide-y divide-[var(--border)] rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)]">
        {rows.map((ticket) => {
          const done = ticket.kind !== "return" && ticketFullyRefunded({ id: ticket.id, lines: ticket.lines.map(refundLineSource) }, history);
          return (
            <li key={ticket.id} className="flex items-center justify-between gap-3 px-3 py-3 text-sm">
              <span>{ticket.number ?? ticket.status}<ShopWhen iso={ticket.at} /></span>
              <span className="text-end">{formatCentimes(ticket.totalCentimes, locale)}{ticket.status === "paid" && ticket.kind !== "return" ? <span className="mt-1 flex flex-col items-end gap-1"><a className="inline-flex min-h-12 items-center text-[var(--primary)]" href={paths.home.startsWith("/shop") ? paths.print(ticket.id) : `/boutique/impression/${ticket.id}/ticket`}>{t(locale, "sale.print")}</a>{done ? <span className="text-xs text-[var(--muted)]">{t(locale, "receipt.done")}</span> : <button type="button" className="min-h-12 font-semibold text-red-600" onClick={() => { const next = ticket.lines.map(refundLineSource).filter((line) => line.direction !== "in").map((line) => refundRemainingMilli(line.quantityMilli, refundReturnedMilli(ticket.id, line, history))); setRefundId(ticket.id); setQuantities(next); setPin(""); setAskPin(false); }}>{t(locale, "receipt.refund")}</button>}</span> : ticket.status === "paid" ? <a className="inline-flex min-h-12 items-center text-[var(--primary)]" href={paths.home.startsWith("/shop") ? paths.print(ticket.id) : `/boutique/impression/${ticket.id}/ticket`}>{t(locale, "sale.print")}</a> : null}</span>
            </li>
          );
        })}
      </ul>
      {refund && !refunded ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="refund-title">
        <form className="shop-sheet max-h-[calc(100dvh-2rem)] w-full max-w-lg space-y-3 overflow-y-auto rounded-[var(--radius-lg)] bg-[var(--card)] p-4 shadow-xl" onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const planned = buildShopRefund({ ticket: refund, returns: history, quantitiesMilli: quantities });
          if (!planned.ok) {
            setMessage(t(locale, planned.error === "refunded" ? "receipt.done" : planned.error === "over" ? "receipt.over" : planned.error === "tender" ? "receipt.tender" : "sale.empty"));
            return;
          }
          if (preview) {
            setMessage(t(locale, pin.trim() ? "lock.managerInvalid" : "lock.manager"));
            return;
          }
          if (locked) {
            lockTill();
            setMessage(t(locale, "lock.title"));
            return;
          }
          if (staffSessionNeedsManagerPin(staffSession?.role) && !pin.trim()) {
            setAskPin(true);
            setMessage(t(locale, "lock.manager"));
            return;
          }
          setPending(true);
          try {
            const result = await checkoutShopTicket({
              clientKey: crypto.randomUUID(),
              kind: "return",
              status: "paid",
              customerId: planned.customerId,
              pricesIncludeTax: refund.pricesIncludeTax ?? true,
              ticketDiscountRate: planned.ticketDiscountRate,
              ticketDiscountCentimes: planned.ticketDiscountCentimes,
              note: null,
              cashierName: staffSession?.name ?? null,
              managerPin: pin.trim() || null,
              parentTicketId: refund.id,
              quoteTicketId: null,
              issueInvoice: false,
              lines: planned.lines,
              payments: planned.payments,
            });
            if (!result.ok) {
              const text = refundMessage(locale, result.error ?? "", Boolean(pin.trim()));
              setMessage(text);
              if (text === t(locale, "lock.title")) lockTill();
              if (text === t(locale, "lock.manager")) setAskPin(true);
              return;
            }
            setMessage(t(locale, "sale.refunded"));
            setRefundId(null);
            setPin("");
            router.refresh();
          } finally {
            setPending(false);
          }
        }}>
          <h2 id="refund-title" tabIndex={-1} className="text-lg font-semibold outline-none">{t(locale, "receipt.refund")} {refund.number}</h2>
          <ul className="space-y-3">
            {sources.map((line, index) => {
              const left = refundRemainingMilli(line.quantityMilli, refundReturnedMilli(refund.id, line, history));
              const shown = (quantities[index] ?? 0) / 1000;
              return (
                <li key={`${line.description}-${index}`} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                  <span className="font-medium">{line.description}<span className="block text-xs text-[var(--muted)]">{t(locale, "receipt.left")} {left / 1000}{line.unit ? ` ${line.unit}` : ""} · {line.taxRate} %</span></span>
                  <label className="text-sm" htmlFor={`shop-refund-qty-${index}`}>{t(locale, "receipt.qty")}<input autoComplete="off" id={`shop-refund-qty-${index}`} name="qty" inputMode="decimal" className="mt-1 h-12 w-28 rounded border border-[var(--border)] px-3" value={String(shown)} onChange={(event) => {
                    const nextMilli = Math.round((Number(event.target.value.replace(",", ".")) || 0) * 1000);
                    setQuantities((current) => current.map((quantity, item) => item === index ? Math.min(Math.max(0, nextMilli), left) : quantity));
                  }} /></label>
                </li>
              );
            })}
          </ul>
          <p className="text-sm"><span className="font-semibold">{t(locale, "receipt.tenderLabel")}</span> {(() => {
            const planned = buildShopRefund({ ticket: refund, returns: history, quantitiesMilli: quantities });
            const rows = planned.ok ? planned.payments : refund.payments;
            return rows.map((payment) => `${paymentLabel(locale, payment.method)}${"amountCentimes" in payment ? ` ${formatCentimes(payment.amountCentimes, locale)}` : ""}`).join(" · ");
          })()}</p>
          <label className="block text-sm font-semibold" htmlFor="shop-refund-pin">{t(locale, "receipt.pin")}
            <input id="shop-refund-pin" name="pin" inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-3 text-base font-normal" autoFocus />
          </label>
          {askPin ? (
            <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="refund-manager-pin">
              <div className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4">
                <h2 id="refund-manager-pin" className="text-lg font-semibold">{t(locale, "lock.managerTitle")}</h2>
                <p className="text-sm" role="status">{t(locale, "lock.manager")}</p>
                <input id="shop-refund-manager-pin" name="managerPin" inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value)} aria-label={t(locale, "receipt.pin")} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" autoFocus />
                <div className="flex gap-2">
                  <button type="button" className="h-11 flex-1 rounded border border-[var(--border)]" onClick={() => setAskPin(false)}>{t(locale, "common.back")}</button>
                  <button type="submit" className="h-11 flex-1 rounded bg-[#2454d8] font-semibold text-white">{t(locale, "sale.confirm")}</button>
                </div>
              </div>
            </div>
          ) : null}
          {message ? <p className="text-sm font-semibold text-red-700" role="alert">{message}</p> : null}
          <div className="flex gap-2">
            <button type="button" className="h-12 flex-1 rounded border border-[var(--border)]" onClick={() => { setRefundId(null); setMessage(null); }}>{t(locale, "common.back")}</button>
            <button type="submit" className="h-12 flex-1 rounded bg-[#2454d8] font-semibold text-white disabled:opacity-60" disabled={pending}>{pending ? t(locale, "sale.saving") : t(locale, "receipt.refund")}</button>
          </div>
        </form>
        </div>
      ) : null}
    </div>
  );
}

export function ShopOnboardingForm() {
  const locale = useShopLocale();
  return (
    <form action={createShopOrganizationAction} className="mx-auto max-w-md space-y-4 rounded-2xl border border-[#d6dbe8] bg-white p-6">
      <h1 className="text-2xl font-semibold">{t(locale, "shop.storeTitle")}</h1>
      <label className="block text-sm font-semibold" htmlFor="shop-onboarding-name">{t(locale, "shop.storeLabel")}
        <input id="shop-onboarding-name" name="name" autoComplete="organization" required minLength={2} className="mt-2 h-12 w-full rounded-xl border border-[#d6dbe8] px-3 text-base font-normal" />
      </label>
      <button type="submit" className="inline-flex h-12 w-full items-center justify-center rounded-2xl bg-[#2454d8] text-base font-semibold text-white">{t(locale, "shop.continue")}</button>
    </form>
  );
}

export function ShopSubscriptionCopy() {
  const locale = useShopLocale();
  return (
    <section className="mx-auto max-w-xl space-y-3 rounded-2xl border border-[#d6dbe8] bg-white p-6">
      <h1 className="text-2xl font-semibold">{t(locale, "billing.title")}</h1>
      <p className="text-base leading-7 text-[#3d4b66]">{t(locale, "billing.body")}</p>
    </section>
  );
}
