import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, I18nManager, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, Vibration, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { CameraView, useCameraPermissions } from "expo-camera";
import {
  barcodesMatch,
  barcodeLookupFilter,
  buildShopRefund,
  canSubmitSale,
  createSaleClientKey,
  formatCentimes,
  isRtl,
  mergeCatalog,
  newQuickProduct,
  parseMad,
  priceTicket,
  productInitials,
  productTileHue,
  readProductRpc,
  readRefundRpc,
  readShopAccess,
  readTicketRpc,
  saleStateAfterAttempt,
  settlePayments,
  shopErrorCode,
  shopRpcNotice,
  shopRuntimeMode,
  staffSessionNeedsManagerPin,
  SHOP_CATALOG_TARGET,
  t,
  type ReportTicket,
  type ShopLineDraft,
  type ShopLocale,
  type ShopTicketPayload,
} from "../../packages/shop-core/src/index";
import { dayClose, loadRecentTickets, loadShopDesk, localShopDay, lockTill, readTillLock, setTillStaffSession, unlockTill, type ShopDesk, type TillStaff } from "./src/activity";
import { fetchSellablePage, findSellableByCode, updateSellableProduct, type Product } from "./src/catalog";
import { ClosePlace, ProductsPlace, SettingsPlace, ShopTabs, TicketsPlace, type ShopPlace } from "./src/places";
import { printerStatus, ticketBytes } from "./src/printer";
import { shopApiBaseUrl, shopSupabase, shopSupabaseConfigured } from "./src/supabase";

type Notice = { tone: "error" | "info"; text: string };

function demoProducts(): Product[] {
  if (!__DEV__) return [];
  return [
    { id: "11111111-1111-4111-8111-111111111111", name: "Café grain", barcode: "6111234567890", priceCentimes: 9000, taxRate: 20, imageUrl: null },
    { id: "22222222-2222-4222-8222-222222222222", name: "Eau minérale", barcode: "6111234567892", priceCentimes: 500, taxRate: 10, imageUrl: null },
  ];
}

function filterProducts(products: Product[], query: string): Product[] {
  const cleaned = query.trim().toLowerCase();
  if (!cleaned) return products;
  return products.filter((product) => product.name.toLowerCase().includes(cleaned) || (product.barcode ?? "").includes(cleaned));
}

function noticeFor(locale: ShopLocale, message: string | null, fallback: "auth" | "sale"): string {
  if (fallback === "auth" && shopErrorCode(message) !== "disabled") return t(locale, "auth.failed");
  return shopRpcNotice(locale, message);
}

function Banner({ notice, onClose }: { notice: Notice | null; onClose: () => void }) {
  if (!notice) return null;
  return (
    <Pressable accessibilityRole="alert" accessibilityLiveRegion="polite" onPress={onClose} style={notice.tone === "error" ? styles.bannerError : styles.bannerInfo} testID="notice">
      <Text style={styles.bannerText}>{notice.text}</Text>
    </Pressable>
  );
}

function Register() {
  const insets = useSafeAreaInsets();
  const mode = shopRuntimeMode({ dev: __DEV__, configured: shopSupabaseConfigured });
  const [locale, setLocale] = useState<ShopLocale>("fr");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState(false);
  const [demoEntered, setDemoEntered] = useState(false);
  const [shopEnabled, setShopEnabled] = useState<boolean | null>(null);
  const [accessBlocked, setAccessBlocked] = useState(false);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lines, setLines] = useState<ShopLineDraft[]>([]);
  const [clientKey, setClientKey] = useState(createSaleClientKey);
  const [method, setMethod] = useState<"cash" | "card" | "credit">("cash");
  const [tender, setTender] = useState("");
  const [managerPin, setManagerPin] = useState("");
  const [scanning, setScanning] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [place, setPlace] = useState<ShopPlace>("till");
  const [demoTickets, setDemoTickets] = useState<ReportTicket[]>([]);
  const [remoteTickets, setRemoteTickets] = useState<ReportTicket[]>([]);
  const [desk, setDesk] = useState<ShopDesk>({ name: null, address: null, city: null, ice: null, email: null, session: null });
  const [staff, setStaff] = useState<TillStaff | null>(null);
  const [staffLocked, setStaffLocked] = useState(false);
  const [staffPin, setStaffPin] = useState("");
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPrice, setDraftPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const lastScan = useRef({ code: "", at: 0 });
  const selling = useRef(false);
  const searchToken = useRef(0);
  const [permission, requestPermission] = useCameraPermissions();
  const direction = isRtl(locale) ? "rtl" : "ltr";
  const priced = useMemo(() => priceTicket(lines, { pricesIncludeTax: true }), [lines]);
  const visibleProducts = mode === "demo" ? filterProducts(products, search) : products;

  const notify = useCallback((tone: Notice["tone"], text: string) => {
    setNotice({ tone, text });
  }, []);

  useEffect(() => {
    I18nManager.allowRTL(true);
  }, []);

  const bootCatalog = useCallback(async (orgId: string | null, query: string) => {
    const token = searchToken.current + 1;
    searchToken.current = token;
    setLoading(true);
    let collected: Product[] = [];
    let nextPage = 0;
    let more = true;
    while (more && collected.length < SHOP_CATALOG_TARGET) {
      const batch = await fetchSellablePage(query, nextPage, orgId);
      if (searchToken.current !== token) return;
      if (batch.error) {
        notify("error", noticeFor(locale, batch.error, "sale"));
        break;
      }
      collected = mergeCatalog(collected, batch.rows);
      more = batch.hasMore;
      nextPage += 1;
      if (batch.rows.length === 0) break;
    }
    if (searchToken.current !== token) return;
    setProducts(collected);
    setPage(nextPage);
    setHasMore(more && collected.length >= SHOP_CATALOG_TARGET);
    setLoading(false);
  }, [locale, notify]);

  const enterLive = useCallback(async () => {
    if (!shopSupabase) return;
    setSession(true);
    setAccessBlocked(false);
    const access = await shopSupabase.rpc("shop_get_access");
    const decision = readShopAccess({ transportError: access.error?.message ?? null, data: access.data });
    if (decision.state === "disabled") {
      setOrganizationId(decision.organizationId);
      setShopEnabled(false);
      notify("error", t(locale, "shop.disabled"));
      return;
    }
    if (decision.state === "blocked") {
      setShopEnabled(null);
      setAccessBlocked(true);
      notify("error", shopRpcNotice(locale, decision.code));
      return;
    }
    setOrganizationId(decision.organizationId);
    setAccessBlocked(false);
    setShopEnabled(true);
    if (await readTillLock()) {
      setPlace("till");
      setStaffLocked(true);
    }
    const user = await shopSupabase.auth.getUser();
    setDesk(await loadShopDesk(decision.organizationId, user.data.user?.email ?? null));
  }, [locale, notify]);

  useEffect(() => {
    if (mode !== "live" || !shopSupabase) return;
    let active = true;
    void shopSupabase.auth.getSession().then(({ data }) => {
      if (active && data.session) void enterLive();
    });
    const { data } = shopSupabase.auth.onAuthStateChange((event, next) => {
      if (event === "SIGNED_OUT" || !next) {
        setSession(false);
        setShopEnabled(null);
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [enterLive, mode]);

  useEffect(() => {
    if (mode !== "live" || !session || shopEnabled !== true) return;
    const handle = setTimeout(() => { void bootCatalog(organizationId, search); }, 300);
    return () => clearTimeout(handle);
  }, [bootCatalog, mode, organizationId, search, session, shopEnabled]);

  function add(product: Product) {
    Vibration.vibrate(70);
    setLines((current) => {
      const existing = current.find((item) => item.productId === product.id && item.direction === "out");
      if (existing) return current.map((item) => item === existing ? { ...item, quantityMilli: item.quantityMilli + 1000 } : item);
      return [...current, {
        key: product.id,
        productId: product.id,
        variantId: null,
        description: product.name,
        sku: null,
        barcode: product.barcode,
        unit: null,
        quantityMilli: 1000,
        unitPriceCentimes: product.priceCentimes,
        discountRate: 0,
        taxRate: product.taxRate,
        direction: "out",
        trackStock: true,
      }];
    });
    notify("info", `${t(locale, "sale.added")} · ${product.name}`);
  }

  async function onBarcode(data: string) {
    const now = Date.now();
    if (data === lastScan.current.code && now - lastScan.current.at < 1200) return;
    lastScan.current = { code: data, at: now };
    const match = products.find((product) => barcodesMatch(product.barcode, data) || barcodesMatch(product.id, data));
    if (match) {
      add(match);
      return;
    }
    if (mode === "live" && barcodeLookupFilter(data)) {
      const found = await findSellableByCode(data, organizationId);
      if (found.error) notify("error", noticeFor(locale, found.error, "sale"));
      if (found.product) {
        setProducts((current) => mergeCatalog(current, [found.product!]));
        add(found.product);
        return;
      }
    }
    setUnknownCode(data);
    setDraftName("");
    setDraftPrice("");
  }

  async function login() {
    if (!shopSupabase) {
      notify("error", t(locale, "auth.config"));
      return;
    }
    setBusy(true);
    const { error } = await shopSupabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      notify("error", noticeFor(locale, error.message, "auth"));
      return;
    }
    setNotice(null);
    await enterLive();
  }

  async function logout() {
    await setTillStaffSession(null);
    setStaff(null);
    setStaffLocked(false);
    setStaffPin("");
    await shopSupabase?.auth.signOut();
    setSession(false);
    setDemoEntered(false);
    setShopEnabled(null);
    setAccessBlocked(false);
    setOrganizationId(null);
    setProducts([]);
    setPlace("till");
    setDemoTickets([]);
    setRemoteTickets([]);
    setDesk({ name: null, address: null, city: null, ice: null, email: null, session: null });
    const reset = saleStateAfterAttempt({ lines, clientKey }, { ok: true }, createSaleClientKey());
    setLines(reset.lines);
    setClientKey(reset.clientKey);
    setTicketOpen(false);
    setPaying(false);
    notify("info", t(locale, "auth.logout"));
  }

  function openDemo() {
    if (!__DEV__ || mode !== "demo") return;
    setDemoEntered(true);
    setPlace("till");
    setProducts(demoProducts());
    setNotice({ tone: "info", text: t(locale, "auth.demo") });
  }

  async function loadMore() {
    if (mode !== "live" || !hasMore || loading) return;
    setLoading(true);
    const batch = await fetchSellablePage(search, page, organizationId);
    setLoading(false);
    if (batch.error) {
      notify("error", noticeFor(locale, batch.error, "sale"));
      return;
    }
    setProducts((current) => mergeCatalog(current, batch.rows));
    setPage((current) => current + 1);
    setHasMore(batch.hasMore);
  }

  async function createUnknown() {
    const cents = parseMad(draftPrice);
    if (!draftName.trim() || cents == null || !unknownCode) {
      notify("error", t(locale, "sale.failed"));
      return;
    }
    if (mode === "demo") {
      const draft = newQuickProduct({ name: draftName, barcode: unknownCode, priceCentimes: cents });
      const created = { ...draft, imageUrl: null };
      setProducts((current) => mergeCatalog(current, [created]));
      add(created);
      setUnknownCode(null);
      return;
    }
    if (!shopSupabase) {
      notify("error", t(locale, "auth.config"));
      return;
    }
    setBusy(true);
    const { data, error } = await shopSupabase.rpc("shop_quick_create_product", {
      p_name: draftName.trim(),
      p_barcode: unknownCode,
      p_price_ttc: cents / 100,
      p_tax_rate: 20,
    });
    setBusy(false);
    const createdRpc = readProductRpc({ transportError: error?.message ?? null, data });
    if (!createdRpc.ok) {
      if (shopErrorCode(createdRpc.code) === "disabled") setShopEnabled(false);
      notify("error", shopRpcNotice(locale, createdRpc.code));
      return;
    }
    const created: Product = { id: createdRpc.id, name: draftName.trim(), barcode: unknownCode, priceCentimes: cents, taxRate: 20, imageUrl: null };
    setProducts((current) => mergeCatalog(current, [created]));
    add(created);
    setUnknownCode(null);
  }

  async function sell() {
    if (selling.current) return;
    if (!canSubmitSale(lines)) {
      notify("error", t(locale, "sale.empty"));
      return;
    }
    const cash = method === "cash" && tender ? Math.round(Number(tender.replace(",", ".")) * 100) : priced.totalCentimes;
    const settlement = settlePayments(priced.totalCentimes, [{ method, amountCentimes: method === "cash" ? Math.max(cash, priced.totalCentimes) : priced.totalCentimes }], method === "credit");
    if (!settlement.ok) {
      notify("error", t(locale, settlement.error === "short" ? "sale.short" : "sale.failed"));
      return;
    }
    const payload: ShopTicketPayload = {
      clientKey,
      kind: "sale",
      status: "paid",
      customerId: null,
      pricesIncludeTax: true,
      ticketDiscountRate: 0,
      ticketDiscountCentimes: 0,
      note: null,
      cashierName: null,
      managerPin: managerPin || null,
      parentTicketId: null,
      quoteTicketId: null,
      issueInvoice: false,
      lines: priced.lines,
      payments: settlement.payments.map((payment) => ({ ...payment, reference: null })),
    };
    selling.current = true;
    let outcome: ReturnType<typeof readTicketRpc> = { ok: false, code: "SHOP_CONFIG" };
    if (mode === "demo") outcome = { ok: true, ticketId: clientKey, replayed: false };
    else if (shopSupabase && session) {
      const { data, error } = await shopSupabase.rpc("shop_save_ticket", { p_payload: payload });
      outcome = readTicketRpc({ transportError: error?.message ?? null, data });
    }
    const next = saleStateAfterAttempt({ lines, clientKey }, outcome, createSaleClientKey());
    setLines(next.lines);
    setClientKey(next.clientKey);
    selling.current = false;
    if (!outcome.ok) {
      if (shopErrorCode(outcome.code) === "disabled") setShopEnabled(false);
      notify("error", outcome.code === "SHOP_CONFIG" ? t(locale, "auth.config") : shopRpcNotice(locale, outcome.code));
      return;
    }
    if (mode === "demo" && outcome.ok) {
      const saved: ReportTicket = {
        id: outcome.ticketId,
        number: null,
        at: `${localShopDay()}T12:00:00`,
        status: "paid",
        kind: "sale",
        totalCentimes: priced.totalCentimes,
        taxCentimes: priced.taxCentimes,
        sessionId: null,
        pricesIncludeTax: true,
        lines: priced.lines.map((line) => ({
          description: line.description,
          quantityMilli: line.quantityMilli,
          totalCentimes: line.totalCentimes,
          costCentimes: 0,
          direction: line.direction,
          productId: line.productId,
          variantId: line.variantId,
          taxRate: line.taxRate,
          discountRate: line.discountRate,
          unit: line.unit,
          trackStock: line.trackStock,
          unitPriceCentimes: line.unitPriceCentimes,
          sku: line.sku,
          barcode: line.barcode,
        })),
        payments: settlement.payments.map((payment) => ({ method: payment.method, amountCentimes: payment.amountCentimes })),
      };
      setDemoTickets((current) => [saved, ...current]);
    }
    ticketBytes(t(locale, "doc.ticket"), priced.lines.map((row) => row.description), 80);
    const printed = printerStatus() === "native-build" ? ` ${t(locale, "printer.native")}` : "";
    notify("info", `${t(locale, "sale.paid")}${printed}`);
    setPaying(false);
    setTicketOpen(false);
  }

  const sales = mode === "demo" ? demoTickets : remoteTickets;
  const report = dayClose(sales, mode === "live" ? desk.session : null);

  useEffect(() => {
    if (mode !== "live" || !session || shopEnabled !== true) return;
    if (place !== "tickets" && place !== "close") return;
    let active = true;
    void loadRecentTickets(organizationId).then((result) => {
      if (!active) return;
      if (result.error) notify("error", noticeFor(locale, result.error, "sale"));
      else setRemoteTickets(result.tickets);
    });
    return () => { active = false; };
  }, [locale, mode, notify, organizationId, place, session, shopEnabled]);

  async function refundSale(ticket: ReportTicket, quantities: number[], pin: string): Promise<string> {
    const planned = buildShopRefund({
      ticket,
      returns: sales.map((item) => ({
        id: item.id,
        parentTicketId: item.parentTicketId,
        kind: item.kind,
        status: item.status,
        lines: item.lines.map((line) => ({
          description: line.description,
          quantityMilli: line.quantityMilli,
          unitPriceCentimes: line.unitPriceCentimes ?? 0,
          taxRate: line.taxRate ?? 0,
          discountRate: line.discountRate ?? 0,
          direction: line.direction,
          productId: line.productId ?? null,
          variantId: line.variantId ?? null,
          unit: line.unit ?? null,
          trackStock: line.trackStock ?? false,
          sku: line.sku ?? null,
          barcode: line.barcode ?? null,
          paidCentimes: line.totalCentimes,
        })),
        payments: item.payments,
      })),
      quantitiesMilli: quantities,
    });
    if (!planned.ok) return t(locale, planned.error === "refunded" ? "receipt.done" : planned.error === "over" ? "receipt.over" : planned.error === "tender" ? "receipt.tender" : "sale.empty");
    if ((staffLocked || staffSessionNeedsManagerPin(staff?.role)) && !pin.trim()) return shopRpcNotice(locale, "SHOP_MANAGER_REQUIRED");
    if (mode !== "live" || !shopSupabase) {
      if (staffLocked || staffSessionNeedsManagerPin(staff?.role)) return shopRpcNotice(locale, "SHOP_PIN_INVALID");
      setDemoTickets((current) => [{
        id: createSaleClientKey(),
        number: null,
        at: `${localShopDay()}T12:00:00`,
        status: "paid",
        kind: "return",
        totalCentimes: planned.totalCentimes,
        taxCentimes: 0,
        sessionId: null,
        parentTicketId: ticket.id,
        pricesIncludeTax: true,
        lines: planned.lines.map((line) => ({
          description: line.description,
          quantityMilli: line.quantityMilli,
          totalCentimes: line.unitPriceCentimes * line.quantityMilli / 1000,
          costCentimes: 0,
          direction: line.direction,
          productId: line.productId,
          variantId: line.variantId,
          taxRate: line.taxRate,
          discountRate: line.discountRate,
          unit: line.unit,
          trackStock: line.trackStock,
          unitPriceCentimes: line.unitPriceCentimes,
          sku: line.sku,
          barcode: line.barcode,
        })),
        payments: planned.payments.map((payment) => ({ method: payment.method, amountCentimes: payment.amountCentimes })),
      }, ...current]);
      return t(locale, "sale.refunded");
    }
    setBusy(true);
    const payload: ShopTicketPayload = {
      clientKey: createSaleClientKey(),
      kind: "return",
      status: "paid",
      customerId: planned.customerId,
      pricesIncludeTax: ticket.pricesIncludeTax ?? true,
      ticketDiscountRate: planned.ticketDiscountRate,
      ticketDiscountCentimes: planned.ticketDiscountCentimes,
      note: null,
      cashierName: staff?.name ?? null,
      managerPin: pin.trim() || null,
      parentTicketId: ticket.id,
      quoteTicketId: null,
      issueInvoice: false,
      lines: planned.lines,
      payments: planned.payments,
    };
    const { data, error } = await shopSupabase.rpc("shop_save_ticket", { p_payload: payload });
    const outcome = readRefundRpc({ transportError: error?.message ?? null, data });
    setBusy(false);
    if (!outcome.ok) {
      if (shopErrorCode(outcome.code) === "disabled") setShopEnabled(false);
      return shopRpcNotice(locale, outcome.code);
    }
    const refreshed = await loadRecentTickets(organizationId);
    if (!refreshed.error) setRemoteTickets(refreshed.tickets);
    return t(locale, "sale.refunded");
  }

  async function closeStaff() {
    setPlace("till");
    setStaffLocked(true);
    setStaffPin("");
    const error = await lockTill();
    if (error) notify("error", shopRpcNotice(locale, error));
  }

  async function openStaff() {
    const result = await unlockTill(staffPin);
    if (!result.staff) {
      notify("error", result.error === "SHOP_CONFIG" ? t(locale, "auth.config") : shopRpcNotice(locale, result.error));
      return;
    }
    setStaff(result.staff);
    setStaffLocked(false);
    setStaffPin("");
    setNotice(null);
  }

  async function saveProduct(product: Product, name: string, price: string, barcode: string): Promise<string | null> {
    const cents = parseMad(price);
    const trimmed = name.trim();
    if (!trimmed || cents == null) return t(locale, "sale.failed");
    const next = { ...product, name: trimmed, barcode: barcode.trim() || null, priceCentimes: cents };
    if (mode === "demo") {
      setProducts((current) => current.map((item) => item.id === product.id ? next : item));
      return t(locale, "product.saved");
    }
    setBusy(true);
    const error = await updateSellableProduct(product, organizationId, trimmed, cents, next.barcode);
    setBusy(false);
    if (error) return noticeFor(locale, error, "sale");
    setProducts((current) => current.map((item) => item.id === product.id ? next : item));
    return t(locale, "product.saved");
  }

  const showTill = (mode === "live" && session && shopEnabled === true) || (mode === "demo" && demoEntered);
  const showLogin = mode === "live" ? !session : mode === "demo" && !demoEntered;

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.page, { direction }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>{t(locale, "app.name")}</Text>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" onPress={() => setLocale(locale === "fr" ? "ar" : "fr")} style={styles.locale} testID="locale">
            <Text style={styles.localeText}>{locale === "fr" ? "ع" : "FR"}</Text>
          </Pressable>
        </View>
      </View>
      <Banner notice={notice} onClose={() => setNotice(null)} />
      {mode === "config-error" ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.productName}>{t(locale, "auth.config")}</Text>
          <Text style={styles.note}>{shopApiBaseUrl}</Text>
        </ScrollView>
      ) : null}
      {mode === "live" && session && shopEnabled === null && !accessBlocked ? <Text style={[styles.note, styles.waiting]}>{t(locale, "catalog.searching")}</Text> : null}
      {accessBlocked ? (
        <Pressable accessibilityRole="button" onPress={() => void enterLive()} style={[styles.button, styles.retry]} testID="access-retry">
          <Text style={styles.buttonText}>{t(locale, "common.retry")}</Text>
        </Pressable>
      ) : null}
      {shopEnabled === false ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.productName}>{t(locale, "shop.disabled")}</Text>
          <Text style={styles.note}>{t(locale, "shop.disabledHint")}</Text>
        </ScrollView>
      ) : null}
      {showLogin ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <TextInput autoCapitalize="none" autoComplete="email" autoCorrect={false} keyboardType="email-address" onChangeText={setEmail} placeholder={t(locale, "auth.email")} style={styles.input} testID="login-email" value={email} />
            <TextInput autoCapitalize="none" onChangeText={setPassword} placeholder={t(locale, "auth.password")} secureTextEntry style={styles.input} testID="login-password" value={password} />
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => void login()} style={styles.button} testID="login-submit">
              <Text style={styles.buttonText}>{t(locale, "auth.login")}</Text>
            </Pressable>
            {mode === "demo" ? (
              <Pressable accessibilityRole="button" onPress={openDemo} style={styles.secondary} testID="demo-entry">
                <Text style={styles.link}>{t(locale, "auth.demo")}</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      ) : null}
      {showTill && place === "till" && staffLocked ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.productName}>{t(locale, "lock.title")}</Text>
          <TextInput keyboardType="number-pad" onChangeText={setStaffPin} placeholder={t(locale, "lock.pin")} secureTextEntry style={styles.input} testID="staff-pin" value={staffPin} />
          <Pressable accessibilityRole="button" onPress={() => void openStaff()} style={styles.button} testID="staff-open">
            <Text style={styles.buttonText}>{t(locale, "lock.open")}</Text>
          </Pressable>
        </ScrollView>
      ) : null}
      {showTill && place === "till" && !staffLocked ? (
        <View style={styles.till}>
          <View style={styles.line}>
            <Text style={styles.note}>{staff ? `${t(locale, "doc.cashier")} ${staff.name}` : ""}</Text>
            <Pressable accessibilityRole="button" onPress={() => void closeStaff()} testID="staff-lock">
              <Text style={styles.link}>{t(locale, "lock.button")}</Text>
            </Pressable>
          </View>
          <TextInput autoCapitalize="none" autoCorrect={false} onChangeText={setSearch} placeholder={t(locale, "sale.search")} style={styles.input} testID="search" value={search} />
          {scanning && permission?.granted ? (
            <CameraView
              barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "qr"] }}
              facing="back"
              onBarcodeScanned={({ data }) => { void onBarcode(data); }}
              style={styles.camera}
            />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => { void requestPermission(); setScanning(true); }} style={styles.secondary}>
              <Text style={styles.link}>{t(locale, "sale.scan")}</Text>
            </Pressable>
          )}
          <FlatList
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.grid}
            data={visibleProducts}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item.id}
            ListEmptyComponent={<Text style={styles.note}>{loading ? t(locale, "catalog.searching") : t(locale, "catalog.empty")}</Text>}
            ListFooterComponent={hasMore ? (
              <Pressable accessibilityRole="button" onPress={() => void loadMore()} style={styles.secondary}>
                <Text style={styles.link}>{t(locale, "catalog.more")}</Text>
              </Pressable>
            ) : undefined}
            numColumns={2}
            onEndReached={() => { void loadMore(); }}
            onEndReachedThreshold={0.4}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => add(item)} style={styles.product} testID={`product-${item.id}`}>
                {item.imageUrl && !item.imageUrl.startsWith("/shop/starters/") ? <Image accessibilityLabel={item.name} source={{ uri: item.imageUrl }} style={styles.photo} /> : (
                  <View style={[styles.photo, styles.square, { backgroundColor: `hsl(${productTileHue(item.name)} 42% 38%)` }]}>
                    <Text style={styles.initials}>{productInitials(item.name)}</Text>
                  </View>
                )}
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.price}>{formatCentimes(item.priceCentimes, locale)}</Text>
              </Pressable>
            )}
            style={styles.list}
          />
          <Pressable accessibilityRole="button" onPress={() => setTicketOpen(true)} style={styles.charge} testID="open-cart">
            <Text style={styles.buttonText}>{priced.lines.length} · {formatCentimes(priced.totalCentimes, locale)}</Text>
          </Pressable>
        </View>
      ) : null}
      {showTill && !staffLocked && place === "tickets" ? <View style={styles.list}><TicketsPlace busy={busy} locale={locale} onRefund={refundSale} tickets={sales} /></View> : null}
      {showTill && !staffLocked && place === "products" ? <View style={styles.list}><ProductsPlace busy={busy} locale={locale} onSave={saveProduct} onSearch={setSearch} products={visibleProducts} search={search} /></View> : null}
      {showTill && !staffLocked && place === "close" ? (
        <View style={styles.list}>
          <ClosePlace
            byMethod={report.byMethod}
            expectedCentimes={report.expectedCentimes}
            locale={locale}
            netCentimes={report.netCentimes}
            openingCentimes={report.openingCentimes}
            returnsCentimes={report.returnsCentimes}
            salesCentimes={report.salesCentimes}
            taxCentimes={report.taxCentimes}
          />
        </View>
      ) : null}
      {showTill && !staffLocked && place === "settings" ? (
        <View style={styles.list}>
          <SettingsPlace desk={desk} locale={locale} onLocale={() => setLocale(locale === "fr" ? "ar" : "fr")} onLock={() => { setPlace("till"); void closeStaff(); }} onLogout={() => void logout()} staff={staff} />
        </View>
      ) : null}
      {showTill && !staffLocked ? <View style={{ paddingBottom: insets.bottom }}><ShopTabs locale={locale} onPlace={setPlace} place={place} /></View> : null}
      <Modal animationType="slide" visible={ticketOpen}>
        <SafeAreaView edges={["top", "bottom"]} style={[styles.page, { direction }]}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>{t(locale, "sale.cart")}</Text>
            <Banner notice={notice} onClose={() => setNotice(null)} />
            {priced.lines.map((line) => (
              <Pressable key={line.key} onPress={() => setLines((current) => current.flatMap((item) => item.key === line.key ? (item.quantityMilli <= 1000 ? [] : [{ ...item, quantityMilli: item.quantityMilli - 1000 }]) : [item]))} style={styles.line}>
                <Text style={styles.productName}>{line.quantityMilli / 1000} × {line.description}</Text>
                <Text style={styles.price}>{formatCentimes(line.unitPriceCentimes * line.quantityMilli / 1000, locale)}</Text>
              </Pressable>
            ))}
            {priced.lines.length === 0 ? <Text style={styles.note}>{t(locale, "sale.empty")}</Text> : null}
            <Pressable accessibilityRole="button" onPress={() => { setTicketOpen(false); setPaying(true); }} style={styles.charge} testID="pay">
              <Text style={styles.buttonText}>{t(locale, "sale.pay")} {formatCentimes(priced.totalCentimes, locale)}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setTicketOpen(false)} style={styles.secondary}>
              <Text style={styles.link}>{t(locale, "common.back")}</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </Modal>
      <Modal animationType="slide" visible={paying}>
        <SafeAreaView edges={["top", "bottom"]} style={[styles.page, { direction }]}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={styles.total}>{formatCentimes(priced.totalCentimes, locale)}</Text>
            <Banner notice={notice} onClose={() => setNotice(null)} />
            <View style={styles.wrap}>
              {[priced.totalCentimes, 1000, 2000, 5000, 10000, 20000].filter((amount, index, all) => amount >= priced.totalCentimes && all.indexOf(amount) === index).map((note) => (
                <Pressable key={note} onPress={() => { setMethod("cash"); setTender((note / 100).toFixed(2)); }} style={styles.step}>
                  <Text style={styles.price}>{note === priced.totalCentimes ? t(locale, "sale.exact") : formatCentimes(note, locale)}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.wrap}>
              {(["cash", "card", "credit"] as const).map((item) => (
                <Pressable key={item} onPress={() => setMethod(item)} style={[styles.step, method === item ? styles.stepOn : null]}>
                  <Text>{item === "credit" ? "Kridi" : t(locale, item === "cash" ? "sale.cash" : "sale.card")}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput keyboardType="number-pad" onChangeText={setManagerPin} placeholder={t(locale, "lock.pin")} style={styles.input} value={managerPin} />
            <Pressable accessibilityRole="button" onPress={() => void sell()} style={styles.button} testID="confirm-sale">
              <Text style={styles.buttonText}>{t(locale, "sale.confirm")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setPaying(false)} style={styles.secondary}>
              <Text style={styles.link}>{t(locale, "common.back")}</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </Modal>
      <Modal animationType="slide" transparent visible={unknownCode != null}>
        <View style={styles.sheetBackdrop}>
          <ScrollView contentContainerStyle={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]} keyboardShouldPersistTaps="handled">
            <Text style={styles.productName}>{t(locale, "sale.notFound")}</Text>
            <Text style={styles.note}>{unknownCode}</Text>
            <Banner notice={notice} onClose={() => setNotice(null)} />
            <TextInput onChangeText={setDraftName} placeholder={t(locale, "product.name")} style={styles.input} value={draftName} />
            <TextInput keyboardType="decimal-pad" onChangeText={setDraftPrice} placeholder={t(locale, "product.price")} style={styles.input} value={draftPrice} />
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => void createUnknown()} style={styles.button}>
              <Text style={styles.buttonText}>{t(locale, "sale.createNow")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setUnknownCode(null)} style={styles.secondary}>
              <Text style={styles.link}>{t(locale, "common.back")}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Register />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f4f6fa" },
  till: { flex: 1, paddingHorizontal: 16 },
  scroll: { padding: 16, gap: 8 },
  header: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 24, fontWeight: "700", color: "#14213d" },
  locale: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" },
  localeText: { fontSize: 16, fontWeight: "700", color: "#2454d8" },
  card: { backgroundColor: "white", borderRadius: 16, padding: 16, gap: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: "#d6dbe8", borderRadius: 8, paddingHorizontal: 16, fontSize: 16, backgroundColor: "white", color: "#14213d" },
  button: { minHeight: 48, backgroundColor: "#2454d8", borderRadius: 8, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  buttonText: { color: "white", fontWeight: "700", fontSize: 16, fontVariant: ["tabular-nums"] },
  secondary: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  link: { color: "#2454d8", fontWeight: "700", fontSize: 16 },
  list: { flex: 1 },
  grid: { gap: 8, paddingBottom: 8 },
  row: { gap: 8 },
  product: { flex: 1, backgroundColor: "white", borderRadius: 16, padding: 8, minHeight: 88 },
  photo: { height: 96, borderRadius: 8, marginBottom: 8, alignItems: "center", justifyContent: "center" },
  square: { aspectRatio: 1, height: undefined, width: "100%" },
  charge: { minHeight: 64, borderRadius: 16, backgroundColor: "#128a3e", alignItems: "center", justifyContent: "center", marginTop: 8 },
  initials: { color: "white", fontWeight: "700", fontSize: 16 },
  productName: { fontWeight: "700", color: "#14213d", fontSize: 16 },
  price: { fontSize: 16, color: "#14213d", fontVariant: ["tabular-nums"] },
  total: { fontSize: 24, fontWeight: "700", color: "#14213d", fontVariant: ["tabular-nums"] },
  note: { color: "#52607a", fontSize: 16 },
  waiting: { paddingHorizontal: 16 },
  retry: { marginHorizontal: 16, marginTop: 8 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 48 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  step: { minWidth: 48, minHeight: 48, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", backgroundColor: "white", borderRadius: 8 },
  stepOn: { borderWidth: 2, borderColor: "#2454d8" },
  camera: { height: 160, borderRadius: 16, overflow: "hidden", marginTop: 8 },
  bannerError: { marginHorizontal: 16, marginBottom: 8, backgroundColor: "#fde8e8", borderRadius: 8, padding: 16 },
  bannerInfo: { marginHorizontal: 16, marginBottom: 8, backgroundColor: "#e7f6ec", borderRadius: 8, padding: 16 },
  bannerText: { color: "#14213d", fontSize: 16 },
  sheetBackdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20, 33, 61, 0.32)" },
  sheet: { backgroundColor: "white", padding: 16, gap: 8, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
});
