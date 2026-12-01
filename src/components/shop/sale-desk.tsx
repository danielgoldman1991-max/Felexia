"use client";

import Link from "next/link";
import { preload } from "react-dom";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
  shopSampleLabel,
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
import { useShopLocale, useShopPaths } from "@/components/shop/shop-chrome";
import { shopSurfaceHref } from "@/lib/shop/surface-path";
import { cashSuggestions, readFavorites, readModifiers, readParked, subscribeTillLocal, writeFavorites, writeParked } from "@/components/shop/till-local";
import { Check, ChefHat, Minus, Plus, ScanBarcode, Search, Star, Trash2, Users, Wine } from "lucide-react";
import { ProductTileMedia, SessionLine, ShopToast } from "@/components/shop/shop-screens";
import "@/styles/shop-till.css";
import { BarcodeScanner } from "@/components/shop/barcode-scanner";

type CartLine = ShopLineDraft;
const NO_FAVORITES: string[] = [];
const NO_MODIFIERS: { name: string; cents: number }[] = [];
const NO_PARKED: ReturnType<typeof readParked> = [];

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
  onSaveTab,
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
  onSaveTab?: (name: string, lines: ShopLineDraft[]) => Promise<{ ok: boolean; error?: string }>;
}) {
  for (const item of products) {
    if (item.imageUrl?.startsWith("/shop/starters/")) preload(item.imageUrl, { as: "image" });
  }
  const locale = useShopLocale();
  const paths = useShopPaths();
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
  const [phase, setPhase] = useState<"sell" | "pay" | "change">("sell");
  const [changeDue, setChangeDue] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [editKey, setEditKey] = useState<string | null>(null);
  const favorites = useSyncExternalStore(subscribeTillLocal, () => readFavorites(organizationId), () => NO_FAVORITES);
  const modifiers = useSyncExternalStore(subscribeTillLocal, () => readModifiers(organizationId), () => NO_MODIFIERS);
  const parked = useSyncExternalStore(subscribeTillLocal, () => readParked(organizationId), () => NO_PARKED);
  const [saveOpen, setSaveOpen] = useState(false);
  const [openList, setOpenList] = useState(false);
  const [parkName, setParkName] = useState("");
  const [variantChoices, setVariantChoices] = useState<DeskProduct[] | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [undoLine, setUndoLine] = useState<CartLine | null>(null);
  const [qtyPad, setQtyPad] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [swipe, setSwipe] = useState<{ key: string; x: number; start: number } | null>(null);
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
  const visible = filterShopTiles(category === "favoris" ? catalog.filter((product) => favorites.includes(product.productId)) : catalog, category === "favoris" ? "" : category, query).slice(0, 80);
  const groups = [...visible.reduce((map, product) => {
    const list = map.get(product.productId) ?? [];
    list.push(product);
    map.set(product.productId, list);
    return map;
  }, new Map<string, DeskProduct[]>()).values()];
  function openGroup(group: DeskProduct[]) {
    const first = group[0];
    if (!first) return;
    setFlashKey(first.key);
    if (group.length > 1) {
      setVariantChoices(group);
      return;
    }
    chooseProduct(first);
  }
  function parkTicket() {
    const name = parkName.trim() || table?.name || "";
    if (!name || lines.length === 0) {
      setMessage(t(locale, "sale.ticketName"));
      return;
    }
    const next = [{ id: crypto.randomUUID(), name, lines, customerId, discount }, ...parked].slice(0, 30);
    writeParked(organizationId, next);
    setSaveOpen(false);
    setParkName("");
    if (onSaveTab && table) void onSaveTab(name, lines);
    setLines([]);
    setMessage(t(locale, "sale.held"));
  }
  function removeLine(key: string) {
    setUndoLine(lines.find((line) => line.key === key) ?? null);
    setLines((current) => current.filter((line) => line.key !== key));
    setEditKey(null);
    setMessage(t(locale, "sale.removed"));
  }
  const editing = lines.find((line) => line.key === editKey) ?? null;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typing = Boolean(target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT"));
      if (event.key === "F2") {
        event.preventDefault();
        setSearchOpen(true);
        window.setTimeout(() => searchRef.current?.focus(), 0);
        return;
      }
      if (event.key === "Escape") {
        setPhase("sell");
        setCartOpen(false);
        setEditKey(null);
        setSaveOpen(false);
        setOpenList(false);
        setVariantChoices(null);
        setWeightPrompt(null);
        setPackPrompt(null);
        setUnknownCode(null);
        setScanOpen(false);
        return;
      }
      if (event.key === "Enter" && !typing && phase === "sell" && lines.length > 0) {
        event.preventDefault();
        setCartOpen(false);
        setPhase("pay");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, lines.length]);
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
    setFlashKey(product.key);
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
        setMessage(known ? t(locale, code as "sale.stock") : t(locale, "sale.failed"));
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
      setCartOpen(false);
      const printHref = result.ticketId
        ? (paths.home.startsWith("/shop") ? paths.print(result.ticketId) : `/boutique/impression/${result.ticketId}/ticket?auto=1`)
        : null;
      setReceiptHref(status === "paid" ? printHref : null);
      if (status === "paid") {
        setChangeDue(result.changeCentimes ?? 0);
        setPhase("change");
      }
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
      setMessage(t(locale, "sale.offline"));
    } finally {
      setSaving(false);
    }
  }

  const due = Math.abs(bill.totalCentimes);
  const quickCash = cashSuggestions(due);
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
    <div className="shop-desk min-w-0 max-w-full overflow-x-hidden">
      <section className="min-w-0 space-y-3">
        <SessionLine session={session} />
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <div className="shop-cats w-full min-w-0 xl:flex-1" role="toolbar" aria-label={t(locale, "product.category")}>
            <button type="button" data-category="" aria-pressed={category === ""} className={`inline-flex items-center rounded-full px-4 text-sm font-semibold ${category === "" ? "bg-[#2454d8] text-white" : "border border-[var(--border)] bg-[var(--card)]"}`} onClick={() => setCategory("")}>{t(locale, "sale.allItems")}</button>
            <button type="button" data-category="favoris" aria-pressed={category === "favoris"} className={`inline-flex items-center rounded-full px-4 text-sm font-semibold ${category === "favoris" ? "bg-[#2454d8] text-white" : "border border-[var(--border)] bg-[var(--card)]"}`} onClick={() => setCategory("favoris")}>{t(locale, "sale.favorites")}</button>
            {categories.map((name) => {
              const active = shopCategoryKey(category) === shopCategoryKey(name);
              const icon = shopCategoryIcon(profile ?? null, name);
              return <button key={name} type="button" data-category={name} aria-pressed={active} className={`inline-flex items-center gap-1 rounded-full px-4 text-sm font-semibold ${active ? "bg-[#2454d8] text-white" : "border border-[var(--border)] bg-[var(--card)]"}`} onClick={() => setCategory(name)}>{icon ? <span aria-hidden="true">{icon}</span> : null}{name}</button>;
            })}
          </div>
          <button type="button" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)]" aria-label={t(locale, "sale.search")} aria-pressed={searchOpen} onClick={() => setSearchOpen((value) => !value)}><Search className="h-5 w-5" aria-hidden="true" /></button>
          {till.barcode ? <button type="button" className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card)]" aria-label={t(locale, "sale.barcode")} aria-pressed={scanOpen} onClick={() => setScanOpen((value) => !value)}><ScanBarcode className="h-5 w-5" aria-hidden="true" /></button> : null}
        </div>
        {searchOpen ? <input id="shop-sale-search" name="search" autoComplete="off" ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addCode(query); } }} placeholder={t(locale, "sale.search")} aria-label={t(locale, "sale.search")} className="h-12 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--card)] px-3 text-base" /> : null}
        {scanOpen && till.barcode ? <BarcodeScanner locale={locale} autoStart={!preview} onScan={addCode} /> : null}
        {locked ? <form className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border)] p-3" onSubmit={async (event) => { event.preventDefault(); const result = await verifyShopPin(pin); if (!result.ok || !result.name || !result.role) { const key = result.error ?? ""; const lockedMinutes = key.startsWith("lock.locked") ? key.split(":")[1] ?? "15" : ""; setMessage(key.startsWith("lock.") ? `${t(locale, key.split(":")[0] as "lock.invalid")}${lockedMinutes ? ` ${lockedMinutes} min` : ""}` : key); return; } setCashier({ name: result.name, role: result.role }); setCashierPin(pin); setLocked(false); setPin(""); setMessage(null); }}>
          <p className="font-semibold">{message || t(locale, "lock.title")}</p>
          <input id="shop-sale-pin" name="pin" inputMode="numeric" autoComplete="off" value={pin} onChange={(event) => setPin(event.target.value)} placeholder={t(locale, "lock.pin")} aria-label={t(locale, "lock.pin")} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" />
          <button type="submit" className="min-h-12 rounded bg-[#2454d8] px-4 text-sm font-semibold text-white">{t(locale, "lock.open")}</button>
        </form> : null}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="min-h-12 rounded-[var(--radius-md)] border border-[var(--border)] px-4 text-sm font-semibold" onClick={() => { setLocked(true); setCashier(null); setCashierPin(""); }}>{t(locale, "lock.button")}</button>
          {till.wholesale ? (["detail", "semi", "wholesale"] as const).map((item) => <button key={item} type="button" className={`min-h-12 rounded-full px-4 text-sm font-semibold ${level === item ? "bg-[#2454d8] text-white" : "border border-[var(--border)]"}`} onClick={() => setLevel(item)}>{item === "detail" ? t(locale, "sale.level") : item === "semi" ? t(locale, "product.semi") : t(locale, "product.wholesale")}</button>) : null}
          {cashier ? <p className="text-sm">{t(locale, "doc.seller")} {cashier.name}</p> : null}
          <p className="text-sm"><span className="font-semibold">{seller.name}</span>{settingsHref ? <> · <Link className="inline-flex min-h-12 items-center font-semibold text-[#2454d8]" href={shopSurfaceHref(paths.home.startsWith("/shop"), settingsHref)}>{t(locale, "sale.company")}</Link></> : null}</p>
        </div>
        {guide && !(guide.hasProduct && guide.hasPreset && guide.hasStaff && guide.hasSale) ? <ol className="grid gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] p-3 sm:grid-cols-2 xl:grid-cols-4">
          <li className="text-sm font-semibold sm:col-span-2 xl:col-span-4">{t(locale, "guide.title")}</li>
          {([["guide.product", guide.hasProduct, paths.produits], ["guide.preset", guide.hasPreset, paths.parametres], ["guide.pin", guide.hasStaff, paths.parametres], ["guide.sale", guide.hasSale, paths.home]] as const).map(([key, done, href]) => (
            <li key={key}><Link href={href} className={`inline-flex min-h-12 items-center gap-2 ${done ? "text-[var(--muted)] line-through" : "font-semibold"}`}>{done ? <Check className="h-4 w-4" aria-hidden="true" /> : <span className="h-4 w-4 rounded-full border border-[var(--border)]" /> }{t(locale, key)}</Link></li>
          ))}
        </ol> : null}
        {(businessType === "hotel" || till.rooms) && !table ? <p className="text-sm text-[var(--muted)]">{t(locale, "sale.roomHint")}</p> : null}
        {visible.length === 0 ? <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border)] p-6 text-sm">{catalog.length === 0 ? <p className="font-semibold">{t(locale, "guide.first")}</p> : <p>{t(locale, "guide.empty")}</p>}<Link className="mt-3 inline-flex min-h-12 items-center rounded-2xl bg-[#2454d8] px-4 font-semibold text-white" href={paths.produits}>{t(locale, "guide.product")}</Link></div> : <div className="shop-tiles">
          {groups.map((group, tileIndex) => {
            const product = group[0];
            if (!product) return null;
            const label = group.length > 1 ? product.name.split(" · ")[0] : product.name;
            return (
              <div key={product.key} className={`shop-tile relative rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--card)] ${flashKey === product.key ? "shop-tile-hit" : ""}`}>
                <button type="button" onClick={() => openGroup(group)} className="w-full text-start">
                  <span className="relative block">
                    <ProductTileMedia name={label} imageUrl={product.imageUrl} tile eager={tileIndex < 8} />
                    {product.trackStock && product.stockMilli <= 0 ? <span data-stock-badge="out" className="absolute start-2 top-2 inline-flex rounded-full bg-red-600 px-2 py-1 text-xs font-semibold text-white">{t(locale, "product.out")}</span> : isLowShopStock(product.stockMilli, product.minStockMilli, product.trackStock) ? <span data-stock-badge="low" className="absolute start-2 top-2 inline-flex rounded-full bg-amber-500 px-2 py-1 text-xs font-semibold text-white">{t(locale, "product.low")}</span> : null}
                    {flashKey === product.key ? <span className="shop-plus">+1</span> : null}
                  </span>
                  <span className="shop-tile-name mt-2 font-semibold text-[var(--foreground)]">{label}{group.length === 1 && (product.shopVariant || product.shopSerial || product.shopLot) ? <span className="mt-1 block text-xs font-medium text-[var(--muted)]">{shopLineDetail({ variant: product.shopVariant, serial: product.shopSerial, lot: product.shopLot })}</span> : null}</span>
                  <span className="shop-money mt-1 block text-sm font-semibold text-[#1746b0]">{group.length > 1 ? t(locale, "sale.variants") : formatCentimes(level === "wholesale" && product.wholesaleCentimes ? product.wholesaleCentimes : level === "semi" && product.semiWholesaleCentimes ? product.semiWholesaleCentimes : product.priceCentimes, locale)}</span>
                </button>
                <button type="button" className="absolute end-1 top-1 inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/90" aria-label={t(locale, "sale.favorites")} aria-pressed={favorites.includes(product.productId)} onClick={() => { const next = favorites.includes(product.productId) ? favorites.filter((id) => id !== product.productId) : [...favorites, product.productId]; writeFavorites(organizationId, next); }}><Star className={`h-5 w-5 ${favorites.includes(product.productId) ? "fill-[#2454d8] text-[#2454d8]" : ""}`} aria-hidden="true" /></button>
              </div>
            );
          })}
        </div>}
      </section>
      <aside className={`shop-cart ${cartOpen ? "shop-sheet fixed inset-0 z-30 flex" : "hidden"} bg-[var(--card)] md:sticky md:top-4 md:flex md:max-h-[calc(100dvh-2rem)] md:rounded-[var(--radius-lg)] md:border md:border-[var(--border)]`}>
        <div className="shop-cart-scroll min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">{table ? table.name : t(locale, "sale.cart")}</h2>
            <button type="button" className="min-h-12 px-3 text-sm font-semibold md:hidden" onClick={() => setCartOpen(false)}>{t(locale, "common.back")}</button>
          </div>
          <label className="mb-3 block text-sm" htmlFor="shop-sale-customer">{t(locale, "sale.customer")}
            <select id="shop-sale-customer" name="customer" autoComplete="off" className="mt-1 h-12 w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--background)] px-2" value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
              <option value="">{t(locale, "sale.walkIn")}</option>
              {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
            </select>
          </label>
          <div className="mb-3 flex flex-wrap gap-2">
            <button type="button" className="min-h-12 rounded-full border border-[var(--border)] px-4 text-sm font-semibold" onClick={() => { setParkName(table?.name ?? ""); setSaveOpen(true); }}>{t(locale, "sale.saveTicket")}</button>
            <button type="button" className="min-h-12 rounded-full border border-[var(--border)] px-4 text-sm font-semibold" onClick={() => setOpenList(true)}>{t(locale, "sale.openTickets")}{parked.length ? ` (${parked.length})` : ""}</button>
            <button type="button" className="min-h-12 rounded-full border border-[var(--border)] px-4 text-sm font-semibold" onClick={() => void submit("quoted")}>{t(locale, "sale.quote")}</button>
            {onSend ? <><button type="button" className="inline-flex min-h-12 items-center gap-1 rounded border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-60" disabled={sending !== null} onClick={() => void sendCourse("kitchen")}><ChefHat className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.kitchen")}</button><button type="button" className="inline-flex min-h-12 items-center gap-1 rounded border border-[var(--border)] px-3 text-sm font-semibold disabled:opacity-60" disabled={sending !== null} onClick={() => void sendCourse("bar")}><Wine className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.bar")}</button></> : null}
          </div>
          {modifiers.length > 0 ? <div className="mb-3 flex flex-wrap gap-2">{modifiers.map((modifier) => {
            const label = shopSampleLabel(locale, modifier.name);
            return <button key={modifier.name} type="button" className="min-h-12 rounded-full border border-[var(--border)] px-3 text-sm" onClick={() => setLines((current) => { const last = current.at(-1); if (!last) return current; return current.map((line) => line.key === last.key ? { ...line, description: `${line.description} · ${label}`, unitPriceCentimes: line.unitPriceCentimes + modifier.cents } : line); })}>{label}{modifier.cents ? ` +${modifier.cents / 100}` : ""}</button>;
          })}</div> : null}
          <ul className="space-y-2">
            {lines.map((line) => {
              const qty = line.unit === "kg" || line.unit === "g" ? line.quantityMilli / 1000 : line.quantityMilli / 1000;
              return (
                <li key={line.key} className="shop-line overflow-hidden border-b border-[var(--border)]" style={{ transform: swipe?.key === line.key ? `translateX(${swipe.x}px)` : undefined }}
                  onPointerDown={(event) => setSwipe({ key: line.key, x: 0, start: event.clientX })}
                  onPointerMove={(event) => setSwipe((current) => current?.key === line.key ? { key: line.key, x: Math.min(0, event.clientX - current.start), start: current.start } : current)}
                  onPointerUp={() => { if ((swipe?.x ?? 0) < -72) removeLine(line.key); setSwipe(null); }}>
                  <button type="button" className="flex min-h-12 w-full items-center justify-between gap-3 py-2 text-start" onClick={() => { setEditKey(line.key); setQtyPad(String(line.quantityMilli / 1000)); }}>
                    <span className="font-semibold">{qty} × {line.description}</span>
                    <span className="shop-money whitespace-nowrap text-sm font-semibold">{formatCentimes(bill.lines.find((item) => item.key === line.key)?.totalCentimes ?? 0, locale)}</span>
                  </button>
                </li>
              );
            })}
            {bill.lines.filter((line) => line.sku === "TIP" || line.sku === "SERVICE").map((line) => <li key={line.key} className="flex justify-between text-sm font-semibold"><span>{line.description}</span><span>{formatCentimes(line.totalCentimes, locale)}</span></li>)}
          </ul>
          <details className="mt-3">
            <summary className="min-h-12 cursor-pointer text-sm font-semibold">{t(locale, "sale.options")}</summary>
            <div className="mt-2 grid gap-2">
              {till.tips ? <label className="text-sm" htmlFor="shop-sale-tip">{t(locale, "sale.tip")}<input id="shop-sale-tip" name="tip" autoComplete="off" value={tip} onChange={(event) => setTip(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2" /></label> : null}
              {till.tips ? <label className="text-sm" htmlFor="shop-sale-service">{t(locale, "sale.service")}<input id="shop-sale-service" name="service" autoComplete="off" value={service} onChange={(event) => setService(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2" /></label> : null}
              <label className="text-sm" htmlFor="shop-sale-persons">{t(locale, "sale.persons")}<input id="shop-sale-persons" name="persons" autoComplete="off" inputMode="numeric" value={persons} onChange={(event) => setPersons(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-2" /></label>
            </div>
          </details>
          {table ? <p className="mt-2 inline-flex min-h-12 items-center gap-2 text-sm font-semibold"><Users className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.perCover")} {formatCentimes(Math.round(due / covers), locale)}</p> : null}
          <p className="mt-3 text-sm">{t(locale, "sale.tax")} {formatCentimes(bill.taxCentimes, locale)}</p>
          <label className="mt-2 flex min-h-12 items-center gap-2 text-sm" htmlFor="shop-sale-invoice"><input id="shop-sale-invoice" name="invoice" type="checkbox" autoComplete="off" className="h-12 w-12" checked={invoice} onChange={(event) => setInvoice(event.target.checked)} />{t(locale, "sale.invoice")}</label>
          {pending > 0 ? <p className="text-sm">{pending} {t(locale, "sale.pending")}</p> : null}
        </div>
        <div className="shop-cart-pay border-t border-[var(--border)] p-3">
          <button type="button" className="shop-charge" onClick={() => { setCartOpen(false); setPhase("pay"); }}>{t(locale, "sale.pay")} {formatCentimes(bill.totalCentimes, locale)}</button>
        </div>
      </aside>
      <button type="button" className={cartOpen ? "hidden" : "shop-phone-bar flex md:hidden"} onClick={() => setCartOpen(true)}>
        <span className="inline-flex items-center gap-2"><span className="shop-count">{lines.length}</span>{t(locale, "sale.cart")}</span>
        <span>{formatCentimes(bill.totalCentimes, locale)}</span>
      </button>
      {phase === "pay" ? (
        <div className="shop-sheet shop-pay-screen fixed inset-0 z-[70] flex overflow-y-auto bg-[var(--background)] p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="shop-pay-card">
          <button type="button" className="min-h-12 self-start px-2 text-sm font-semibold" onClick={() => setPhase("sell")}>{t(locale, "common.back")}</button>
          <p className="mt-2 text-center text-sm text-[var(--muted)]">{t(locale, "sale.total")}</p>
          <p className="text-center text-5xl font-semibold">{formatCentimes(due, locale)}</p>
          <div className="shop-quick mt-4">
            {quickCash.map((amount) => <button key={amount} type="button" className="min-h-16 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-3 text-lg font-semibold" onClick={() => { setSplit(false); setPayments([{ method: "cash", amount: (amount / 100).toFixed(2) }]); }}>{amount === due ? t(locale, "sale.exact") : formatCentimes(amount, locale)}</button>)}
          </div>
          <div className="shop-pay mt-4">
            {till.payments.map((method) => (
              <button key={method} type="button" className="min-h-16 rounded-2xl border border-[var(--border)] bg-[var(--background)] px-2 text-lg font-semibold" onClick={() => setPayments((current) => {
                if (!split && current.length === 1 && current[0]?.method === method) return current;
                return split ? [...current, { method, amount: "" }] : [{ method, amount: (due / 100).toFixed(2) }];
              })}>{method === "credit" ? <span className="flex flex-col"><span>{t(locale, "sale.creditShort")}</span><span className="text-xs font-normal">Kridi</span></span> : method === "cash" ? t(locale, "sale.cash") : method === "card" ? t(locale, "sale.cardShort") : method === "transfer" ? t(locale, "sale.transfer") : t(locale, "sale.cheque")}</button>
            ))}
          </div>
          <div className="shop-numpad mt-4" aria-label={t(locale, "sale.cash")}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map((key) => (
              <button key={key} type="button" className="h-16 rounded-2xl border border-[var(--border)] bg-[var(--background)] text-2xl font-semibold" onClick={() => setPayments((current) => {
                const next = current.length > 0 ? current : [{ method: "cash" as const, amount: "" }];
                return next.map((item, index) => index === 0 ? { ...item, amount: key === "⌫" ? item.amount.slice(0, -1) : `${item.amount}${key}` } : item);
              })}>{key}</button>
            ))}
          </div>
          <button type="button" className="mt-3 min-h-12 text-sm font-semibold text-[#2454d8]" onClick={() => setSplit((value) => !value)}>{t(locale, "sale.split")}</button>
          <ul className="mt-2 space-y-2">
            {payments.map((payment, index) => (
              <li key={`${payment.method}-${index}`} className="flex gap-2">
                <label className="w-28 self-center text-sm" htmlFor={`shop-pay-amount-${index}`}>{paymentLabel(locale, payment.method)}</label>
                <input id={`shop-pay-amount-${index}`} name="amount" autoComplete="off" inputMode="decimal" className="h-16 min-w-0 flex-1 rounded border border-[var(--border)] px-3 text-2xl" value={payment.amount} onChange={(event) => setPayments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, amount: event.target.value } : item))} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm">{t(locale, "sale.change")} {formatCentimes(Math.max((parseMad(payments.find((payment) => payment.method === "cash")?.amount ?? "") ?? 0) - due, 0), locale)}</p>
          <p className="text-sm">{t(locale, "sale.remaining")} {formatCentimes(Math.max(due - paid, 0), locale)}</p>
          <button type="button" className="shop-charge mt-4" disabled={saving} aria-busy={saving} onClick={() => void submit("paid")}>{saving ? t(locale, "sale.saving") : t(locale, "sale.confirm")}</button>
          </div>
        </div>
      ) : null}
      {phase === "change" ? (
        <div className="shop-sheet fixed inset-0 z-[70] flex flex-col items-center justify-center gap-4 overflow-y-auto bg-[var(--background)] p-6 pb-[max(24px,env(safe-area-inset-bottom))] text-center">
          <p className="text-sm text-[var(--muted)]">{t(locale, "sale.changeDue")}</p>
          <p className="text-5xl font-semibold">{formatCentimes(changeDue, locale)}</p>
          <button type="button" className="shop-charge max-w-sm" onClick={() => { setPhase("sell"); setReceiptHref(null); setMessage(null); }}>{t(locale, "sale.newSale")}</button>
          {receiptHref ? <Link className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-[var(--border)] px-6 font-semibold" href={receiptHref}>{t(locale, "sale.print")}</Link> : null}
          {receiptHref ? <a className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-[var(--border)] px-6 font-semibold" href={`https://wa.me/?text=${encodeURIComponent(`${t(locale, "sale.paid")}\n${typeof window === "undefined" ? "" : window.location.origin}${receiptHref}`)}`} target="_blank" rel="noreferrer">{t(locale, "sale.sendReceipt")}</a> : null}
        </div>
      ) : null}
      <ShopToast text={phase === "change" ? null : message} action={undoLine ? { label: t(locale, "sale.undo"), onClick: () => { setLines((current) => current.some((line) => line.key === undoLine.key) ? current : [...current, undoLine]); setUndoLine(null); setMessage(null); } } : null} />
      {editing ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="line-edit">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm space-y-3 overflow-y-auto rounded-[var(--radius-lg)] bg-[var(--card)] p-4">
            <h2 id="line-edit" className="text-lg font-semibold">{editing.description}</h2>
            <div className="flex items-center justify-center gap-3">
              <button type="button" aria-label="−" className="inline-flex h-12 w-12 items-center justify-center rounded border border-[var(--border)]" onClick={() => { setQtyPad(""); setLines((current) => current.map((item) => item.key === editing.key ? { ...item, quantityMilli: Math.max(item.unit === "kg" || item.unit === "g" ? 1 : 1000, item.quantityMilli - (item.unit === "kg" || item.unit === "g" ? 100 : 1000)) } : item)); }}><Minus className="h-5 w-5" aria-hidden="true" /></button>
              <span className="shop-money min-w-16 text-center text-2xl font-semibold">{qtyPad || editing.quantityMilli / 1000}</span>
              <button type="button" aria-label="+" className="inline-flex h-12 w-12 items-center justify-center rounded border border-[var(--border)]" onClick={() => { setQtyPad(""); setLines((current) => current.map((item) => item.key === editing.key ? { ...item, quantityMilli: item.quantityMilli + (item.unit === "kg" || item.unit === "g" ? 100 : 1000) } : item)); }}><Plus className="h-5 w-5" aria-hidden="true" /></button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "⌫"].map((key) => (
                <button key={key} type="button" className="h-12 rounded border border-[var(--border)] text-lg font-semibold" onClick={() => {
                  const next = key === "⌫" ? qtyPad.slice(0, -1) : `${qtyPad}${key}`;
                  setQtyPad(next);
                  const milli = Math.max(1, Math.round((Number(next.replace(",", ".")) || 0) * 1000));
                  setLines((current) => current.map((item) => item.key === editing.key ? { ...item, quantityMilli: milli } : item));
                }}>{key}</button>
              ))}
            </div>
            <label className="block text-sm" htmlFor="shop-line-discount">{t(locale, "sale.lineDiscount")}<input id="shop-line-discount" name="discount" autoComplete="off" className="mt-1 h-12 w-full rounded border border-[var(--border)] px-3" value={String(editing.discountRate)} onChange={(event) => setLines((current) => current.map((item) => item.key === editing.key ? { ...item, discountRate: Number(event.target.value.replace(",", ".")) || 0 } : item))} /></label>
            <label className="block text-sm" htmlFor="shop-line-comment">{t(locale, "sale.comment")}<input id="shop-line-comment" name="comment" autoComplete="off" className="mt-1 h-12 w-full rounded border border-[var(--border)] px-3" onBlur={(event) => { const text = event.target.value.trim(); if (!text) return; setLines((current) => current.map((item) => item.key === editing.key ? { ...item, description: item.description.includes(text) ? item.description : `${item.description} · ${text}` } : item)); }} /></label>
            <div className="flex gap-2">
              <button type="button" className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded border border-[var(--border)] text-red-600" onClick={() => removeLine(editing.key)}><Trash2 className="h-4 w-4" aria-hidden="true" />{t(locale, "sale.remove")}</button>
              <button type="button" className="h-12 flex-1 rounded bg-[#2454d8] font-semibold text-white" onClick={() => setEditKey(null)}>{t(locale, "sale.confirm")}</button>
            </div>
          </div>
        </div>
      ) : null}
      {saveOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="save-ticket">
          <form className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4" onSubmit={(event) => { event.preventDefault(); parkTicket(); }}>
            <h2 id="save-ticket" className="text-lg font-semibold">{t(locale, "sale.saveTicket")}</h2>
            <input id="shop-park-name" name="ticketName" autoComplete="off" value={parkName} onChange={(event) => setParkName(event.target.value)} placeholder={t(locale, "sale.ticketName")} aria-label={t(locale, "sale.ticketName")} className="h-12 w-full rounded border border-[var(--border)] px-3" />
            <div className="flex gap-2">
              <button type="button" className="h-12 flex-1 rounded border border-[var(--border)]" onClick={() => setSaveOpen(false)}>{t(locale, "common.back")}</button>
              <button type="submit" className="h-12 flex-1 rounded bg-[#2454d8] font-semibold text-white">{t(locale, "sale.saveTicket")}</button>
            </div>
          </form>
        </div>
      ) : null}
      {openList ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="open-tickets">
          <div className="w-full max-w-md space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4">
            <h2 id="open-tickets" className="text-lg font-semibold">{t(locale, "sale.openTickets")}</h2>
            <ul className="max-h-80 space-y-2 overflow-y-auto">
              {parked.length === 0 ? <li className="text-sm text-[var(--muted)]">{t(locale, "sale.empty")}</li> : parked.map((ticket) => (
                <li key={ticket.id} className="flex gap-2"><button type="button" className="flex min-h-12 min-w-0 flex-1 items-center justify-between rounded-2xl border border-[var(--border)] px-3 text-start" onClick={() => { setLines(ticket.lines); setCustomerId(ticket.customerId); setDiscount(ticket.discount); const next = parked.filter((item) => item.id !== ticket.id); writeParked(organizationId, next); setOpenList(false); setCartOpen(true); }}><span className="font-semibold">{ticket.name}</span><span>{ticket.lines.length}</span></button><button type="button" className="min-h-12 rounded-2xl border border-[var(--border)] px-3 text-sm text-red-600" onClick={() => { if (!window.confirm(t(locale, "sale.remove"))) return; writeParked(organizationId, parked.filter((item) => item.id !== ticket.id)); }}>{t(locale, "sale.remove")}</button></li>
              ))}
            </ul>
            <button type="button" className="h-12 w-full rounded border border-[var(--border)]" onClick={() => setOpenList(false)}>{t(locale, "common.back")}</button>
          </div>
        </div>
      ) : null}
      {variantChoices ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="variant-picker">
          <div className="w-full max-w-sm space-y-2 rounded-[var(--radius-lg)] bg-[var(--card)] p-4">
            <h2 id="variant-picker" className="text-lg font-semibold">{variantChoices[0]?.name.split(" · ")[0]}</h2>
            {variantChoices.map((choice) => <button key={choice.key} type="button" className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-[var(--border)] px-3" onClick={() => { chooseProduct(choice); setVariantChoices(null); }}><span>{choice.name}</span><span>{formatCentimes(choice.priceCentimes, locale)}</span></button>)}
            <button type="button" className="h-12 w-full rounded border border-[var(--border)]" onClick={() => setVariantChoices(null)}>{t(locale, "common.back")}</button>
          </div>
        </div>
      ) : null}
      {managerPrompt ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-labelledby="manager-pin">
          <form className="w-full max-w-sm space-y-3 rounded-[var(--radius-lg)] bg-[var(--card)] p-4" onSubmit={(event) => { event.preventDefault(); const next = managerDraft.trim(); setManagerPin(next); void submit(managerPrompt.status, next); }}>
            <h2 id="manager-pin" className="text-lg font-semibold">{t(locale, "lock.managerTitle")}</h2>
            <p className="text-sm" role="status">{managerPrompt.message}</p>
            <input id="shop-manager-pin" name="managerPin" inputMode="numeric" autoComplete="off" value={managerDraft} onChange={(event) => setManagerDraft(event.target.value)} aria-label={t(locale, "receipt.pin")} className="h-12 w-full rounded border border-[var(--border)] px-3 text-lg" />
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
            <input id="shop-weight" name="weight" autoComplete="off" inputMode="decimal" value={weightDraft} onChange={(event) => setWeightDraft(event.target.value)} aria-label={t(locale, "product.byWeight")} className="h-14 w-full rounded border border-[var(--border)] px-3 text-2xl" autoFocus />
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
            <label className="block text-sm" htmlFor="shop-draft-name">{t(locale, "product.name")}<input id="shop-draft-name" name="name" autoComplete="off" required value={draftName} onChange={(event) => setDraftName(event.target.value)} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-3" /></label>
            <label className="block text-sm" htmlFor="shop-draft-price">{t(locale, "product.price")}<input id="shop-draft-price" name="price" autoComplete="off" required inputMode="decimal" value={draftPrice} onChange={(event) => setDraftPrice(event.target.value)} className="mt-1 h-12 w-full rounded border border-[var(--border)] px-3 text-base" /></label>
            <label className="block text-sm" htmlFor="shop-draft-tax">{t(locale, "product.tax")}<select id="shop-draft-tax" name="tax" autoComplete="off" value={draftTax} onChange={(event) => setDraftTax(Number(event.target.value))} className="mt-1 h-11 w-full rounded border border-[var(--border)] px-2">{rates.map((rate) => <option key={rate.name} value={rate.rate}>{shopSampleLabel(locale, rate.name)}</option>)}</select></label>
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
