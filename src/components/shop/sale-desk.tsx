"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  barcodesMatch,
  dropOfflineSale,
  formatCentimes,
  mergeOfflineQueue,
  normalizeScannerCode,
  parseMad,
  paymentLabel,
  creditToPostCentimes,
  managerPromptForError,
  decodeScaleBarcode,
  discountRejected,
  filterShopTiles,
  productMatchesScalePlu,
  priceTicket,
  saleNeedsManagerPin,
  settlePayments,
  shopCategoryIcon,
  shopCategoryKey,
  shopLineDetail,
  shopTillFeatures,
  sortShopCategories,
  withShopDetail,
  isLowShopStock,
  tenderOrTotal,
  weightMilliFromInput,
  t,
  type OfflineSale,
  type PaymentMethod,
  type ShopCheckoutResult,
  type ShopLineDraft,
  type ShopParty,
  type ShopPresetProfile,
  type ShopTicketPayload,
  type ShopTillFeatures,
} from "@shop/core";
import type { DeskCustomer, DeskProduct, ShopRate, ShopSessionInfo } from "@/lib/shop/queries";
import { createScannedProduct, verifyShopPin } from "@/lib/shop/actions";
import { setShopTillCart } from "@/components/shop/shop-deployment";
import { useShopLocale } from "@/components/shop/shop-chrome";
import { Check, ChefHat, Minus, Pause, Plus, Receipt, Trash2, Users, Wine } from "lucide-react";
import { ProductTileMedia, SessionLine, ShopToast } from "@/components/shop/shop-screens";
import "@/styles/shop-till.css";
import { BarcodeScanner } from "@/components/shop/barcode-scanner";

type CartLine = ShopLineDraft;

function queueKey(organizationId: string) {
  return `felexia-shop-queue:${organizationId}`;
}

function readQueue(organizationId: string): OfflineSale[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(queueKey(organizationId)) ?? "[]") as OfflineSale[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SaleDesk({
  organizationId,
  products,
  customers,
  seller,
  pricesIncludeTax,
  width,
  rates = [{ name: "20 %", rate: 20 }, { name: "10 %", rate: 10 }, { name: "Exonéré", rate: 0 }],
  onCheckout,
  preview = false,
  session = null,
  settingsHref = null,
  table = null,
  initialLines = [],
  onSend,
  guide = null,
  businessType = null,
  hasManager = false,
  features = null,
  profile = null,
}: {
  organizationId: string;
  products: DeskProduct[];
  customers: DeskCustomer[];
  seller: ShopParty;
  pricesIncludeTax: boolean;
  width: 58 | 80;
  rates?: ShopRate[];
  onCheckout: (payload: ShopTicketPayload) => Promise<ShopCheckoutResult>;
  preview?: boolean;
  session?: ShopSessionInfo | null;
  settingsHref?: string | null;
  table?: { id: string; name: string } | null;
  initialLines?: ShopLineDraft[];
  onSend?: (destination: "kitchen" | "bar", lines: ShopLineDraft[]) => Promise<{ ok: boolean; error?: string }>;
  guide?: { hasProduct: boolean; hasPreset: boolean; hasStaff: boolean; hasSale: boolean } | null;
  businessType?: string | null;
  hasManager?: boolean;
  features?: ShopTillFeatures | null;
  profile?: ShopPresetProfile | null;
}) {
  const locale = useShopLocale();
  const till = features ?? shopTillFeatures(profile ?? null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [lines, setLines] = useState<CartLine[]>(initialLines);
  const [customerId, setCustomerId] = useState("");
  const [discount, setDiscount] = useState("0");
  const [payments, setPayments] = useState<{ method: PaymentMethod; amount: string }[]>([]);
  const [split, setSplit] = useState(false);
  const [invoice, setInvoice] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(0);
  const [saving, setSaving] = useState(false);
  const [receiptHref, setReceiptHref] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [cashier, setCashier] = useState<{ name: string; role: "cashier" | "server" | "manager" } | null>(null);
  const [cashierPin, setCashierPin] = useState("");
  const [managerPin, setManagerPin] = useState("");
  const [managerDraft, setManagerDraft] = useState("");
  const [managerPrompt, setManagerPrompt] = useState<{ status: "held" | "quoted" | "paid"; message: string } | null>(null);
  const [level, setLevel] = useState<"detail" | "semi" | "wholesale">("detail");
  const [tip, setTip] = useState("");
  const [service, setService] = useState("");
  const [persons, setPersons] = useState("1");
  const [weightText, setWeightText] = useState<Record<string, string>>({});
  const [sending, setSending] = useState<"kitchen" | "bar" | null>(null);
  const sendingRef = useRef(false);
  const [catalog, setCatalog] = useState(products);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [weightPrompt, setWeightPrompt] = useState<DeskProduct | null>(null);
  const [weightDraft, setWeightDraft] = useState("");
  const [packPrompt, setPackPrompt] = useState<DeskProduct | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPrice, setDraftPrice] = useState("");
  const [draftTax, setDraftTax] = useState(rates[0]?.rate ?? 20);
  const checkoutRef = useRef(onCheckout);
  useEffect(() => {
    checkoutRef.current = onCheckout;
  }, [onCheckout]);
  useEffect(() => {
    setShopTillCart(lines.length);
    return () => setShopTillCart(null);
  }, [lines.length]);
  const ticketRate = Number(discount.replace(",", ".")) || 0;
  const priced = useMemo(() => priceTicket(lines, { pricesIncludeTax, ticketDiscountRate: ticketRate }), [lines, pricesIncludeTax, ticketRate]);
  const extras = useMemo(() => {
    const rows: CartLine[] = [];
    const tipCentimes = parseMad(tip) ?? 0;
    if (tipCentimes > 0) rows.push({ key: "tip", productId: null, variantId: null, description: t(locale, "sale.tip"), sku: "TIP", barcode: null, unit: null, quantityMilli: 1000, unitPriceCentimes: tipCentimes, discountRate: 0, taxRate: 0, direction: "out", trackStock: false });
    const serviceRate = Number(service.replace(",", ".")) || 0;
    const serviceCentimes = serviceRate > 0 ? Math.round(priced.totalCentimes * serviceRate / 100) : 0;
    if (serviceCentimes > 0) rows.push({ key: "service", productId: null, variantId: null, description: t(locale, "sale.service"), sku: "SERVICE", barcode: null, unit: null, quantityMilli: 1000, unitPriceCentimes: serviceCentimes, discountRate: 0, taxRate: 0, direction: "out", trackStock: false });
    return rows;
  }, [tip, service, priced.totalCentimes, locale]);
  const bill = useMemo(() => extras.length ? priceTicket([...lines, ...extras], { pricesIncludeTax, ticketDiscountRate: ticketRate }) : priced, [extras, lines, pricesIncludeTax, ticketRate, priced]);
  const covers = Math.max(1, Math.round(Number(persons.replace(",", ".")) || 1));
  const categories = sortShopCategories([...new Set(catalog.map((product) => product.category).filter((name): name is string => Boolean(name)))], businessType);
  const visible = filterShopTiles(catalog, category, query).slice(0, 80);

  useEffect(() => {
    const flush = async () => {
      let queue = readQueue(organizationId);
      for (const item of queue) {
        try {
          const result = await checkoutRef.current(item.payload as ShopTicketPayload);
          if (result.ok || result.replayed) queue = dropOfflineSale(queue, item.clientKey);
        } catch {
          break;
        }
      }
      window.localStorage.setItem(queueKey(organizationId), JSON.stringify(queue));
      setPending(queue.length);
    };
    if (!preview) void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [organizationId, preview]);

  useEffect(() => {
    if (preview) return;
    const lockTill = () => { setLocked(true); setCashier(null); setCashierPin(""); };
    let timer = window.setTimeout(lockTill, 180000);
    const bump = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(lockTill, 180000);
    };
    window.addEventListener("pointerdown", bump);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", bump);
    };
  }, [preview]);

  function priceOf(product: DeskProduct) {
    if (level === "wholesale" && product.wholesaleCentimes) return product.wholesaleCentimes;
    if (level === "semi" && product.semiWholesaleCentimes) return product.semiWholesaleCentimes;
    return product.priceCentimes;
  }

  function addProduct(product: DeskProduct, quantityMilli = 1000, unitPrice = priceOf(product), extra: Partial<CartLine> = {}) {
    const step = extra.quantityMilli ?? (product.soldByWeight ? quantityMilli : quantityMilli);
    setLines((current) => {
      const existing = current.find((line) => line.productId === product.productId && line.variantId === product.variantId && line.direction === "out" && line.unitPriceCentimes === unitPrice && line.unit === (extra.unit ?? (product.soldByWeight ? "kg" : product.unit)));
      if (existing) return current.map((line) => line === existing ? { ...line, quantityMilli: line.quantityMilli + step, stockQuantityMilli: (line.stockQuantityMilli ?? line.quantityMilli) + (extra.stockQuantityMilli ?? step) } : line);
      return [...current, {
        key: crypto.randomUUID(),
        productId: product.productId,
        variantId: product.variantId,
        description: extra.description ?? withShopDetail(product.name, shopLineDetail({ variant: product.shopVariant, serial: product.shopSerial, lot: product.shopLot })),
        sku: product.sku,
        barcode: extra.barcode ?? product.barcode,
        unit: extra.unit ?? (product.soldByWeight ? "kg" : product.unit),
        pack: extra.pack,
        quantityMilli: step,
        stockQuantityMilli: extra.stockQuantityMilli,
        unitPriceCentimes: unitPrice,
        discountRate: 0,
        taxRate: product.taxRate,
        direction: "out",
        trackStock: product.trackStock,
      }];
    });
    setQuery("");
  }

  function chooseProduct(product: DeskProduct) {
    if (product.soldByWeight || product.unit === "kg" || product.unit === "g") {
      setWeightDraft("");
      setWeightPrompt(product);
      return;
    }
    if ((product.packQuantity ?? 0) > 1 && product.packPriceCentimes) {
      setPackPrompt(product);
      return;
    }
    addProduct(product);
  }

  function addPack(product: DeskProduct) {
    const pieces = Math.max(1, product.packQuantity ?? 1);
    addProduct(product, 1000, product.packPriceCentimes ?? priceOf(product), {
      description: withShopDetail(`${product.name} · ${t(locale, "sale.pack")} ${pieces}`, shopLineDetail({ variant: product.shopVariant, serial: product.shopSerial, lot: product.shopLot })),
      unit: "pack",
      barcode: product.packBarcode ?? product.barcode,
      pack: true,
      stockQuantityMilli: Math.round(pieces * 1000),
    });
    setPackPrompt(null);
    setMessage(`${t(locale, "sale.added")} · ${product.name}`);
  }

  function confirmWeight() {
    if (!weightPrompt) return;
    const milli = weightMilliFromInput(weightDraft);
    if (milli == null) {
      setMessage(t(locale, "sale.weightNeed"));
      return;
    }
    addProduct(weightPrompt, milli, priceOf(weightPrompt), { unit: weightPrompt.unit === "g" ? "g" : "kg", quantityMilli: milli });
    setWeightPrompt(null);
    setWeightDraft("");
  }

  function addCode(raw: string) {
    const code = normalizeScannerCode(raw);
    const scale = decodeScaleBarcode(code);
    if (scale) {
      const weighed = catalog.find((item) => productMatchesScalePlu(item.barcode, scale.plu) || productMatchesScalePlu(item.sku, scale.plu));
      if (weighed) {
        if (scale.grams && scale.grams > 0) addProduct(weighed, scale.grams, priceOf(weighed), { unit: "kg", quantityMilli: scale.grams });
        else if (scale.priceCentimes && scale.priceCentimes > 0) addProduct(weighed, 1000, scale.priceCentimes, { unit: weighed.soldByWeight ? "kg" : weighed.unit });
        setMessage(`${t(locale, "sale.added")} · ${weighed.name}`);
        return;
      }
    }
    const pack = catalog.find((item) => barcodesMatch(item.packBarcode, code));
    if (pack) {
      addPack(pack);
      return;
    }
    const product = catalog.find((item) => barcodesMatch(item.barcode, code) || barcodesMatch(item.sku, code));
    if (product) {
      chooseProduct(product);
      if (!product.soldByWeight && product.unit !== "kg" && product.unit !== "g") setMessage(`${t(locale, "sale.added")} · ${product.name}`);
      return;
    }
    setUnknownCode(code);
    setDraftName("");
    setDraftPrice("");
    setDraftTax(rates[0]?.rate ?? 20);
  }

  async function saveUnknown() {
    if (!unknownCode) return;
    const price = parseMad(draftPrice);
    if (!draftName.trim() || price == null) return;
    if (preview) {
      const local: DeskProduct = {
        key: unknownCode, productId: unknownCode, variantId: null, name: draftName.trim(), sku: null, barcode: unknownCode,
        unit: null, priceCentimes: price, costCentimes: 0, taxRate: draftTax, imageUrl: null, trackStock: false, stockMilli: 0, minStockMilli: 0, low: false, category: null,
      };
      setCatalog((current) => [...current, local]);
      addProduct(local);
      setUnknownCode(null);
      setMessage(`${t(locale, "sale.added")} · ${local.name}`);
      return;
    }
    const result = await createScannedProduct({ name: draftName.trim(), barcode: unknownCode, price: draftPrice, taxRate: draftTax, pricesIncludeTax });
    if (!result.ok || !result.id) {
      setMessage(result.error ?? "");
      return;
    }
    const created: DeskProduct = {
      key: result.id, productId: result.id, variantId: null, name: draftName.trim(), sku: null, barcode: unknownCode,
      unit: null, priceCentimes: price, costCentimes: 0, taxRate: draftTax, imageUrl: null, trackStock: false, stockMilli: 0, minStockMilli: 0, low: false, category: null,
    };
    setCatalog((current) => [...current, created]);
    addProduct(created);
    setUnknownCode(null);
    setMessage(`${t(locale, "sale.added")} · ${created.name}`);
  }

  function managerPromptText(code: string, sentPin: boolean): string | null {
    const kind = managerPromptForError(code, sentPin);
    if (kind === "locked") return t(locale, "lock.locked");
    if (kind === "confirm") return t(locale, "lock.manager");
    if (kind === "limit") return t(locale, "sale.limit");
    if (kind === "invalid") {
      const left = code.split(":")[1];
      return left ? `${t(locale, "lock.managerInvalid")} ${t(locale, "lock.remaining")} : ${left}.` : t(locale, "lock.managerInvalid");
    }
    return null;
  }

  async function submit(status: ShopTicketPayload["status"], pinOverride?: string) {
    if (saving) return;
    if (lines.length === 0) {
      setMessage(t(locale, "sale.empty"));
      return;
    }
    const sale = bill;
    if (discountRejected(ticketRate, sale.lines.map((line) => line.discountRate), sale.lines.some((line) => line.direction === "in") ? 0 : sale.totalCentimes)) {
      setMessage(t(locale, "sale.discountInvalid"));
      return;
    }
    const pin = (pinOverride ?? managerPin).trim();
    let parsedPayments = payments.map((payment) => ({ method: payment.method, amountCentimes: payments.length === 1 ? tenderOrTotal(payment.amount, sale.totalCentimes) : (parseMad(payment.amount) ?? 0), reference: null }));
    const buyer = customerId ? customers.find((customer) => customer.id === customerId) : undefined;
    const creditCentimes = status === "paid" && buyer ? creditToPostCentimes(sale.totalCentimes, parsedPayments) : 0;
    const managerReason = saleNeedsManagerPin({
      totalCentimes: sale.totalCentimes,
      lines: sale.lines,
      ticketRate,
      creditCentimes,
      limitCentimes: buyer?.limitCentimes ?? 0,
      balanceCentimes: buyer?.balanceCentimes ?? 0,
    });
    if (managerReason && !pin) {
      setManagerDraft("");
      setManagerPrompt({ status, message: managerReason === "credit" && !hasManager ? `${t(locale, "sale.limit")} ${t(locale, "customer.limitHint")}` : t(locale, "lock.manager") });
      return;
    }
    if (status === "paid" && buyer && sale.totalCentimes > 0) {
      const gap = sale.totalCentimes - parsedPayments.reduce((sum, payment) => sum + payment.amountCentimes, 0);
      if (gap > 0) parsedPayments = [...parsedPayments, { method: "credit" as const, amountCentimes: gap, reference: null }];
    }
    if (status === "paid") {
      const settlement = settlePayments(sale.totalCentimes, parsedPayments.map(({ method, amountCentimes }) => ({ method, amountCentimes })), Boolean(customerId));
      if (!settlement.ok) {
        setMessage(t(locale, settlement.error === "credit-customer" ? "sale.needCustomer" : settlement.error === "short" ? "sale.short" : settlement.error === "over" ? "sale.over" : "sale.short"));
        return;
      }
    }
    const payload: ShopTicketPayload = {
      clientKey: crypto.randomUUID(),
      kind: sale.totalCentimes < 0 ? "return" : sale.lines.some((line) => line.direction === "in") ? "exchange" : status === "quoted" ? "quote" : "sale",
      status,
      customerId: customerId || null,
      pricesIncludeTax,
      ticketDiscountRate: ticketRate,
      ticketDiscountCentimes: 0,
      note: null,
      cashierName: cashier?.name ?? null,
      cashierPin: cashierPin || null,
      managerPin: pin || null,
      parentTicketId: null,
      quoteTicketId: null,
      issueInvoice: invoice && status === "paid",
      ticketWidthMm: width,
      lines: sale.lines,
      payments: status === "paid" ? parsedPayments.filter((payment) => payment.amountCentimes > 0) : [],
    };
    setSaving(true);
    try {
      const result = await onCheckout(payload);
      if (!result.ok) {
        const code = result.error ?? "";
        const managerMessage = managerPromptText(code, Boolean(pin));
        if (managerMessage) {
          setManagerPrompt({ status, message: managerMessage });
          return;
        }
        const known = ["sale.stock", "sale.needCustomer", "sale.short", "sale.over", "common.migration", "lock.invalid"].includes(code);
        setMessage(known ? t(locale, code as "sale.stock") : code);
        return;
      }
      setManagerPrompt(null);
      setManagerPin("");
      if (status === "paid") {
        setCatalog((current) => current.map((product) => {
          const sold = sale.lines.filter((line) => line.direction === "out" && line.trackStock && line.productId === product.productId && line.variantId === product.variantId);
          if (sold.length === 0) return product;
          const stockMilli = Math.max(0, product.stockMilli - sold.reduce((sum, line) => sum + (line.stockQuantityMilli ?? line.quantityMilli), 0));
          return { ...product, stockMilli, low: isLowShopStock(stockMilli, product.minStockMilli, product.trackStock) };
        }));
      }
      setLines([]);
      setPayments([]);
      setTip("");
      setService("");
      setPersons("1");
      setDiscount("0");
      setWeightText({});
      setCartOpen(false);
      setReceiptHref(status === "paid" && result.ticketId ? `/boutique/impression/${result.ticketId}/ticket?auto=1` : null);
      setMessage(result.warning || t(locale, status === "held" ? "sale.held" : status === "quoted" ? "sale.quoted" : "sale.paid"));
    } catch {
      const queued = mergeOfflineQueue(readQueue(organizationId), { clientKey: payload.clientKey, payload, createdAt: new Date().toISOString() });
      window.localStorage.setItem(queueKey(organizationId), JSON.stringify(queued));
      setPending(queued.length);
      setLines([]);
      setPayments([]);
      setTip("");
      setService("");
      setPersons("1");
      setDiscount("0");
      setWeightText({});
      setMessage(t(locale, "sale.offline"));
    } finally {
      setSaving(false);
    }
  }

  const due = Math.abs(bill.totalCentimes);
  async function sendCourse(destination: "kitchen" | "bar") {
    if (!onSend || sendingRef.current) return;
    sendingRef.current = true;
    setSending(destination);
    setMessage(t(locale, "floor.sending"));
    try {
      const result = await onSend(destination, lines);
      setMessage(result.ok ? t(locale, "floor.sent") : result.error === "floor.empty" ? t(locale, "floor.empty") : (result.error || t(locale, "close.failed")));
    } finally {
      sendingRef.current = false;
      setSending(null);
    }
  }
  const paid = payments.reduce((sum, payment) => sum + (payments.length === 1 ? tenderOrTotal(payment.amount, due) : (parseMad(payment.amount) ?? 0)), 0);

  return (
    <div className="shop-desk grid min-w-0 max-w-full gap-4 overflow-x-hidden">
      <section className="min-w-0 space-y-3">
        <SessionLine session={session} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-sm">{cashier ? `${t(locale, "doc.seller")} ${cashier.name}` : null}</p>
          <span className="flex flex-wrap gap-2">{till.floor ? <Link className="min-h-12 content-center rounded-[var(--radius-md)] border border-[var(--border)] px-4 text-sm font-semibold" href="/boutique/salle">{t(locale, "floor.link")}</Link> : null}{till.kitchen ? <Link className="min-h-12 content-center rounded-[var(--radius-md)] border border-[var(--border)] px-4 text-sm font-semibold" href="/boutique/cuisine">{t(locale, "kitchen.link")}</Link> : null}<button type="button" className="min-h-12 rounded-[var(--radius-md)] border border-[var(--border)] px-4 text-sm font-semibold" onClick={() => { setLocked(true); setCashier(null); setCashierPin(""); }}>{t(locale, "lock.button")}</button></span>
        </div>
        {locked ? <form className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border)] p-3" onSubmit={async (event) => { event.preventDefault(); const result = await verifyShopPin(pin); if (!result.ok || !result.name || !result.role) { const key = result.error ?? ""; const lockedMinutes = key.startsWith("lock.locked") ? key.split(":")[1] ?? "15" : ""; setMessage(key.startsWith("lock.") ? `${t(locale, key.split(":")[0] as "lock.invalid")}${lockedMinutes ? ` ${lockedMinutes} min` : ""}` : key); return; } setCashier({ name: result.name, role: result.role }); setCashierPin(pin); setLocked(false); setPin(""); setMessage(null); }}>
          <p className="font-semibold">{message || t(locale, "lock.title")}</p>
          <input inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value)} placeholder={t(locale, "lock.pin")} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" />
          <button type="submit" className="min-h-12 rounded bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-foreground)]">{t(locale, "lock.open")}</button>
        </form> : null}
        <p className="text-sm">
          <span className="font-semibold">{seller.name}</span>
          {seller.ice ? ` · ICE ${seller.ice}` : ""}
          {seller.address ? ` · ${seller.address}` : ""}
          {settingsHref ? <> · <Link className="inline-flex min-h-11 items-center font-semibold text-[var(--primary)]" href={settingsHref}>{t(locale, "sale.company")}</Link></> : null}
        </p>
        {till.barcode ? <BarcodeScanner locale={locale} autoStart={!preview} onScan={addCode} /> : null}
        {message ? <p className="text-sm font-semibold" role="status">{message} {receiptHref ? <Link className="text-[var(--primary)]" href={receiptHref}>{t(locale, "sale.print")}</Link> : null} {receiptHref ? <a className="ms-2 text-[var(--primary)]" href={`https://wa.me/?text=${encodeURIComponent(`${message}\n${typeof window === "undefined" ? "" : window.location.origin}${receiptHref}`)}`} target="_blank" rel="noreferrer">{t(locale, "sale.share")}</a> : null}</p> : null}
        <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addCode(query); } }} placeholder={t(locale, "sale.search")} className="h-12 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 text-base" />
        {till.wholesale ? <div className="flex gap-2">{(["detail", "semi", "wholesale"] as const).map((item) => <button key={item} type="button" className={`min-h-12 rounded-full px-4 text-sm font-semibold ${level === item ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "border border-[var(--border)]"}`} onClick={() => setLevel(item)}>{item === "detail" ? t(locale, "sale.level") : item === "semi" ? t(locale, "product.semi") : t(locale, "product.wholesale")}</button>)}</div> : null}
        {categories.length > 0 ? <div className="flex max-w-full flex-wrap gap-2" role="toolbar" aria-label={t(locale, "product.category")}>
          <button type="button" data-category="" aria-pressed={category === ""} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ${category === "" ? "bg-[var(--primary)] text-[var(--primary-foreground)] ring-2 ring-[var(--primary)]" : "border border-[var(--border)] bg-[var(--card)]"}`} onClick={() => setCategory("")}>{t(locale, "sale.all")}</button>
          {categories.map((name) => {
            const active = shopCategoryKey(category) === shopCategoryKey(name);
            const icon = shopCategoryIcon(profile ?? null, name);
            return <button key={name} type="button" data-category={name} aria-pressed={active} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ${active ? "bg-[var(--primary)] text-[var(--primary-foreground)] ring-2 ring-[var(--primary)]" : "border border-[var(--border)] bg-[var(--card)]"}`} onClick={() => setCategory(name)}>{icon ? <span aria-hidden="true">{icon}</span> : null}{name}</button>;
          })}
        </div> : null}
        {guide && !(guide.hasProduct && guide.hasPreset && guide.hasStaff && guide.hasSale) ? <ol className="grid gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3 sm:grid-cols-2 xl:grid-cols-4">
          <li className="text-sm font-semibold sm:col-span-2 xl:col-span-4">{t(locale, "guide.title")}</li>
          {([["guide.product", guide.hasProduct, "/boutique/produits"], ["guide.preset", guide.hasPreset, "/boutique/parametres"], ["guide.pin", guide.hasStaff, "/boutique/parametres"], ["guide.sale", guide.hasSale, "/boutique"]] as const).map(([key, done, href]) => (
            <li key={key}><Link href={href} className={`inline-flex min-h-11 items-center gap-2 ${done ? "text-[var(--muted)] line-through" : "font-semibold"}`}>{done ? <Check className="h-4 w-4" aria-hidden="true" /> : <span className="h-4 w-4 rounded-full border border-[var(--border)]" /> }{t(locale, key)}</Link></li>
          ))}
        </ol> : null}
        {table ? <div className="flex flex-wrap items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3">
          <button type="button" className="inline-flex min-h-12 items-center gap-2 rounded-[var(--radius-md)] bg-emerald-600 px-4 text-sm font-semibold text-white" onClick={() => setCartOpen(true)}><Receipt className="h-4 w-4" aria-hidden="true" />{t(locale, "floor.addition")}</button>
          <label className="text-sm">{t(locale, "sale.persons")}<input inputMode="numeric" value={persons} onChange={(event) => setPersons(event.target.value)} className="ms-2 h-12 w-20 rounded border border-[var(--border)] px-2" /></label>
          <p className="inline-flex min-h-12 items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.perCover")} {formatCentimes(Math.round(due / covers), locale)}</p>
          {onSend ? <><button type="button" className="inline-flex min-h-12 items-center gap-1 rounded border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-60" disabled={sending !== null} aria-busy={sending === "kitchen"} onClick={() => void sendCourse("kitchen")}><ChefHat className="h-4 w-4" aria-hidden="true" />{sending === "kitchen" ? t(locale, "floor.sending") : "Cuisine"}</button><button type="button" className="inline-flex min-h-12 items-center gap-1 rounded border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-60" disabled={sending !== null} aria-busy={sending === "bar"} onClick={() => void sendCourse("bar")}><Wine className="h-4 w-4" aria-hidden="true" />{sending === "bar" ? t(locale, "floor.sending") : "Bar"}</button></> : null}
        </div> : null}
        {(businessType === "hotel" || till.rooms) && !table ? <p className="text-sm text-[var(--muted)]">{t(locale, "sale.roomHint")}</p> : null}
        {visible.length === 0 ? <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{t(locale, "guide.empty")} <Link className="inline-flex min-h-11 items-center font-semibold text-[var(--primary)]" href="/boutique/produits">{t(locale, "guide.product")}</Link></p> : <div className="shop-tiles">
          {visible.map((product) => (
            <button key={product.key} type="button" onClick={() => chooseProduct(product)} className="shop-tile rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] text-start">
              <span className="relative block">
                <ProductTileMedia name={product.name} imageUrl={product.imageUrl} tile />
                {product.trackStock && product.stockMilli <= 0 ? <span data-stock-badge="out" className="absolute start-2 top-2 inline-flex rounded-full bg-red-600 px-2 py-1 text-xs font-semibold text-white">{t(locale, "product.out")}</span> : isLowShopStock(product.stockMilli, product.minStockMilli, product.trackStock) ? <span data-stock-badge="low" className="absolute start-2 top-2 inline-flex rounded-full bg-amber-500 px-2 py-1 text-xs font-semibold text-white">{t(locale, "product.low")}</span> : null}
              </span>
              <span className="shop-tile-name mt-2 font-semibold text-[var(--foreground)]">{product.name}{product.shopVariant || product.shopSerial || product.shopLot ? <span className="mt-1 block text-xs font-medium text-[var(--muted)]">{shopLineDetail({ variant: product.shopVariant, serial: product.shopSerial, lot: product.shopLot })}</span> : null}</span>
              <span className="mt-1 block text-sm font-semibold text-[var(--primary)]">{formatCentimes(level === "wholesale" && product.wholesaleCentimes ? product.wholesaleCentimes : level === "semi" && product.semiWholesaleCentimes ? product.semiWholesaleCentimes : product.priceCentimes, locale)}</span>
            </button>
          ))}
        </div>}
      </section>
      {cartOpen ? <button type="button" className="fixed inset-0 z-20 bg-black/40 lg:hidden" aria-label={t(locale, "common.back")} onClick={() => setCartOpen(false)} /> : null}
      <aside className={`shop-cart ${cartOpen ? "fixed inset-x-0 bottom-0 z-30 flex max-h-[85vh] w-full flex-col" : "hidden"} rounded-t-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100vh-2rem)] lg:w-auto lg:flex-col lg:rounded-[var(--radius-lg)]`}>
        <div className="shop-cart-scroll min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{table ? table.name : t(locale, "sale.cart")}</h2>
          <span className="flex gap-2">{table ? <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded bg-emerald-600 px-3 text-sm font-semibold text-white" onClick={() => setCartOpen(true)}><Receipt className="h-4 w-4" aria-hidden="true" />{t(locale, "floor.addition")}</button> : null}{table && onSend ? <><button type="button" className="inline-flex min-h-11 items-center gap-1 rounded border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-60" disabled={sending !== null} onClick={() => void sendCourse("kitchen")}><ChefHat className="h-4 w-4" aria-hidden="true" />Cuisine</button><button type="button" className="inline-flex min-h-11 items-center gap-1 rounded border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-60" disabled={sending !== null} onClick={() => void sendCourse("bar")}><Wine className="h-4 w-4" aria-hidden="true" />Bar</button></> : null}<button type="button" className="min-h-11 text-sm lg:hidden" onClick={() => setCartOpen(false)}>{t(locale, "common.back")}</button></span>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">{[{ name: "Sucre", cents: 0 }, { name: "Taille", cents: 200 }, { name: "Cuisson", cents: 0 }, { name: "Supplément", cents: 500 }].map((modifier) => <button key={modifier.name} type="button" className="min-h-12 rounded-full border border-[var(--border)] px-3 text-sm" onClick={() => setLines((current) => { const last = current.at(-1); if (!last) return current; return current.map((line) => line.key === last.key ? { ...line, description: `${line.description} · ${modifier.name}`, unitPriceCentimes: line.unitPriceCentimes + modifier.cents } : line); })}>{modifier.name}{modifier.cents ? ` +${modifier.cents / 100}` : ""}</button>)}</div>
        <ul className="space-y-3">
          {lines.map((line) => (
            <li key={line.key} className="space-y-1 border-b border-[var(--border)] pb-2">
              <div className="flex items-start justify-between gap-2"><span className="text-base font-semibold">{line.description}</span></div>
              <div className="flex min-w-0 flex-wrap items-end gap-2">
                <div className="flex items-center gap-1"><span className="text-xs">{line.unit === "kg" || line.unit === "g" ? t(locale, "sale.weight") : t(locale, "sale.qty")}</span><button type="button" aria-label="−" className="inline-flex h-11 w-11 items-center justify-center rounded border border-[var(--border)]" onClick={() => setLines((current) => current.map((item) => item.key === line.key ? { ...item, quantityMilli: Math.max(item.unit === "kg" || item.unit === "g" ? 1 : 1000, item.quantityMilli - (item.unit === "kg" || item.unit === "g" ? 100 : 1000)) } : item))}><Minus className="h-5 w-5" aria-hidden="true" /></button>{line.unit === "kg" || line.unit === "g" ? <><input inputMode="decimal" aria-label={t(locale, "sale.weight")} className="h-11 w-16 rounded border border-[var(--border)] px-2 text-center" value={weightText[line.key] ?? String(line.quantityMilli / 1000)} onChange={(event) => { const text = event.target.value; if (text !== "" && !/^\d*([.,]\d*)?$/.test(text)) return; setWeightText((current) => ({ ...current, [line.key]: text })); const next = weightMilliFromInput(text); if (next == null) return; setLines((current) => current.map((item) => item.key === line.key ? { ...item, quantityMilli: next } : item)); }} onBlur={() => setWeightText((current) => { const next = { ...current }; delete next[line.key]; return next; })} /><span className="text-sm font-semibold">{line.unit}</span></> : <span className="min-w-8 text-center text-lg">{line.quantityMilli / 1000}{line.unit === "pack" ? "" : ""}</span>}<button type="button" aria-label="+" className="inline-flex h-11 w-11 items-center justify-center rounded border border-[var(--border)]" onClick={() => setLines((current) => current.map((item) => item.key === line.key ? { ...item, quantityMilli: item.quantityMilli + (item.unit === "kg" || item.unit === "g" ? 100 : 1000) } : item))}><Plus className="h-5 w-5" aria-hidden="true" /></button><button type="button" aria-label={t(locale, "sale.remove")} className="inline-flex h-11 w-11 items-center justify-center text-red-600" onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}><Trash2 className="h-4 w-4" aria-hidden="true" /></button></div>
                <label className="min-w-0 text-xs">{t(locale, "sale.lineDiscount")}<input className="mt-1 h-11 w-16 max-w-full rounded border border-[var(--border)] bg-[var(--background)] px-2" value={String(line.discountRate)} onChange={(event) => setLines((current) => current.map((item) => item.key === line.key ? { ...item, discountRate: Number(event.target.value.replace(",", ".")) || 0 } : item))} /></label>
                <span className="ms-auto whitespace-nowrap text-sm font-semibold">{formatCentimes(bill.lines.find((item) => item.key === line.key)?.totalCentimes ?? 0, locale)}</span>
              </div>
            </li>
          ))}
          {bill.lines.filter((line) => line.sku === "TIP" || line.sku === "SERVICE").map((line) => <li key={line.key} className="flex justify-between text-sm font-semibold"><span>{line.description}</span><span>{formatCentimes(line.totalCentimes, locale)}</span></li>)}
        </ul>
        <label className="mt-3 block text-sm">{t(locale, "sale.customer")}
          <select className="mt-1 h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2" value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
            <option value="">{t(locale, "sale.walkIn")}</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
          </select>
        </label>
        <details className="mt-3">
          <summary className="min-h-11 cursor-pointer text-sm font-semibold">{t(locale, "sale.options")}</summary>
          <div className="mt-2 grid gap-2">
            {till.tips ? <label className="text-sm">{t(locale, "sale.tip")}<input value={tip} onChange={(event) => setTip(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2" /></label> : null}
            {till.tips ? <label className="text-sm">{t(locale, "sale.service")}<input value={service} onChange={(event) => setService(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2" /></label> : null}
            <label className="text-sm">{t(locale, "sale.persons")}<input value={persons} onChange={(event) => setPersons(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2" /></label>
          </div>
        </details>
        {table ? <p className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.perCover")} {formatCentimes(Math.round(due / covers), locale)}</p> : null}
        <label className="mt-3 block text-sm text-amber-700">{t(locale, "sale.discount")}
          <input className="mt-1 h-11 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2" value={discount} onChange={(event) => setDiscount(event.target.value)} />
        </label>
        <p className="mt-3 text-sm">{t(locale, "sale.tax")} {formatCentimes(bill.taxCentimes, locale)}</p>
        <div className="shop-pay mt-3">
          {till.payments.map((method) => (
            <button key={method} type="button" className="min-h-12 rounded-[var(--radius-md)] border border-[var(--border)] px-2 text-sm font-semibold leading-tight" onClick={() => setPayments((current) => {
              if (!split && current.length === 1 && current[0]?.method === method) return current;
              return split ? [...current, { method, amount: "" }] : [{ method, amount: (due / 100).toFixed(2) }];
            })}>{method === "credit" ? <span className="flex flex-col"><span>{t(locale, "sale.creditShort")}</span><span className="text-xs font-normal">Kridi</span></span> : method === "cash" ? t(locale, "sale.cash") : method === "card" ? "Carte" : method === "transfer" ? t(locale, "sale.transfer") : t(locale, "sale.cheque")}</button>
          ))}
        </div>
        <button type="button" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--primary)]" onClick={() => setSplit((value) => !value)}>{t(locale, "sale.split")}</button>
        <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-sm">{t(locale, "sale.received")}</span>{[20, 50, 100, 200].map((note) => <button key={note} type="button" className="min-h-12 min-w-12 rounded-[var(--radius-md)] border border-[var(--border)] px-3 text-sm font-semibold" onClick={() => setPayments([{ method: "cash", amount: String(note) }])}>{note}</button>)}<span className="text-sm">{t(locale, "sale.change")} {formatCentimes(Math.max((parseMad(payments.find((payment) => payment.method === "cash")?.amount ?? "") ?? 0) - due, 0), locale)}</span></div>
        <ul className="mt-2 space-y-2">
          {payments.map((payment, index) => (
            <li key={`${payment.method}-${index}`} className="flex gap-2">
              <span className="w-24 self-center text-sm">{paymentLabel(locale, payment.method)}</span>
              <input className="h-11 min-w-0 flex-1 rounded border border-[var(--border)] px-2" value={payment.amount} onChange={(event) => setPayments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, amount: event.target.value } : item))} />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm">{t(locale, "sale.remaining")} {formatCentimes(Math.max(due - paid, 0), locale)}</p>
        <label className="mt-2 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-11 w-11" checked={invoice} onChange={(event) => setInvoice(event.target.checked)} />{t(locale, "sale.invoice")}</label>
        <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{t(locale, "sale.invoiceHint")}</p>
        {message ? <p className="mt-3 text-sm" role="status">{message}</p> : null}
        {pending > 0 ? <p className="text-sm">{pending} {t(locale, "sale.pending")}</p> : null}
        </div>
        <div className="shop-cart-pay border-t border-[var(--border)] p-3">
          <p className="text-lg font-semibold">{t(locale, "sale.total")} {formatCentimes(bill.totalCentimes, locale)}</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] bg-amber-500 text-sm font-semibold text-white" onClick={() => void submit("held")}><Pause className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.hold")}</button>
            <button type="button" className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] text-sm font-semibold" onClick={() => void submit("quoted")}>{t(locale, "sale.quote")}</button>
            <button type="button" className="col-span-2 inline-flex min-h-14 items-center justify-center rounded-[var(--radius-md)] bg-emerald-600 text-base font-semibold text-white disabled:opacity-60" disabled={saving} aria-busy={saving} onClick={() => void submit("paid")}>{saving ? t(locale, "sale.saving") : t(locale, "sale.confirm")}</button>
          </div>
        </div>
      </aside>
      <button type="button" className={`${cartOpen ? "hidden" : "fixed"} inset-x-4 bottom-4 z-20 inline-flex h-14 items-center justify-center rounded-[var(--radius-md)] bg-emerald-600 text-base font-semibold text-white lg:hidden`} onClick={() => setCartOpen(true)}>{priced.lines.length ? t(locale, "sale.pay") : t(locale, "sale.cart")} · {formatCentimes(priced.totalCentimes, locale)}</button>
      <ShopToast text={message} />
      {managerPrompt ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="manager-pin">
          <form className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4" onSubmit={(event) => { event.preventDefault(); const next = managerDraft.trim(); setManagerPin(next); void submit(managerPrompt.status, next); }}>
            <h2 id="manager-pin" className="text-lg font-semibold">{t(locale, "lock.managerTitle")}</h2>
            <p className="text-sm" role="status">{managerPrompt.message}</p>
            <input inputMode="numeric" autoComplete="off" value={managerDraft} onChange={(event) => setManagerDraft(event.target.value)} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" />
            <div className="flex gap-2">
              <button type="button" className="h-11 flex-1 rounded border border-[var(--border)]" onClick={() => setManagerPrompt(null)}>{t(locale, "common.back")}</button>
              <button type="submit" className="h-11 flex-1 rounded bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]">{t(locale, "sale.confirm")}</button>
            </div>
          </form>
        </div>
      ) : null}
      {weightPrompt ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="weight-prompt">
          <form className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4" onSubmit={(event) => { event.preventDefault(); confirmWeight(); }}>
            <h2 id="weight-prompt" className="text-lg font-semibold">{weightPrompt.name}</h2>
            <p className="text-sm">{t(locale, "sale.weight")} ({weightPrompt.unit === "g" ? "g" : "kg"})</p>
            <input inputMode="decimal" value={weightDraft} onChange={(event) => setWeightDraft(event.target.value)} className="h-14 w-full rounded border border-[var(--border)] px-3 text-2xl" autoFocus />
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map((key) => (
                <button key={key} type="button" className="h-12 rounded border border-[var(--border)] text-lg font-semibold" onClick={() => setWeightDraft((current) => key === "⌫" ? current.slice(0, -1) : `${current}${key}`)}>{key}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <button type="button" className="h-11 flex-1 rounded border border-[var(--border)]" onClick={() => setWeightPrompt(null)}>{t(locale, "common.back")}</button>
              <button type="submit" className="h-11 flex-1 rounded bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]">{t(locale, "sale.confirm")}</button>
            </div>
          </form>
        </div>
      ) : null}
      {packPrompt ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="pack-prompt">
          <div className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4">
            <h2 id="pack-prompt" className="text-lg font-semibold">{packPrompt.name}</h2>
            <button type="button" className="h-12 w-full rounded border border-[var(--border)] font-semibold" onClick={() => { addProduct(packPrompt); setPackPrompt(null); }}>{t(locale, "sale.each")} · {formatCentimes(priceOf(packPrompt), locale)}</button>
            <button type="button" className="h-12 w-full rounded bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]" onClick={() => addPack(packPrompt)}>{t(locale, "sale.pack")} {packPrompt.packQuantity} · {formatCentimes(packPrompt.packPriceCentimes ?? 0, locale)}</button>
            <button type="button" className="h-11 w-full rounded border border-[var(--border)]" onClick={() => setPackPrompt(null)}>{t(locale, "common.back")}</button>
          </div>
        </div>
      ) : null}
      {unknownCode ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="unknown-code">
          <form className="w-full max-w-md space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4" onSubmit={(event) => { event.preventDefault(); void saveUnknown(); }}>
            <h2 id="unknown-code" className="text-lg font-semibold">{t(locale, "sale.unknown")}</h2>
            <p className="font-mono text-sm">{unknownCode}</p>
            <label className="block text-sm">{t(locale, "product.name")}<input required value={draftName} onChange={(event) => setDraftName(event.target.value)} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-3" /></label>
            <label className="block text-sm">{t(locale, "product.price")}<input required inputMode="decimal" value={draftPrice} onChange={(event) => setDraftPrice(event.target.value)} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-3" /></label>
            <label className="block text-sm">{t(locale, "product.tax")}<select value={draftTax} onChange={(event) => setDraftTax(Number(event.target.value))} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2">{rates.map((rate) => <option key={rate.name} value={rate.rate}>{rate.name}</option>)}</select></label>
            <div className="flex gap-2">
              <button type="button" className="h-11 flex-1 rounded border border-[var(--border)]" onClick={() => setUnknownCode(null)}>{t(locale, "common.back")}</button>
              <button type="submit" className="h-11 flex-1 rounded bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]">{t(locale, "sale.createNow")}</button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
