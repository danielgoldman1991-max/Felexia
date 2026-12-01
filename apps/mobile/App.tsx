import { useEffect, useMemo, useRef, useState } from "react";
import { I18nManager, Image, Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, Vibration, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { CameraView, useCameraPermissions } from "expo-camera";
import {
  barcodesMatch,
  formatCentimes,
  inferProductTaxRate,
  isRtl,
  shopProductImageUrl,
  paymentLabel,
  priceTicket,
  productInitials,
  productTileHue,
  settlePayments,
  t,
  type ShopLineDraft,
  type ShopLocale,
  type ShopTicketPayload,
} from "../../packages/shop-core/src/index";
import { printerStatus, ticketBytes } from "./src/printer";
import { shopSupabase, shopSupabaseConfigured, shopSupabaseUrl } from "./src/supabase";

type Product = { id: string; name: string; barcode: string | null; priceCentimes: number; taxRate: number; imageUrl: string | null };

const DEMO: Product[] = [
  { id: "cafe", name: "Café grain", barcode: "6111234567890", priceCentimes: 9000, taxRate: 20, imageUrl: null },
  { id: "eau", name: "Eau minérale", barcode: "6111234567892", priceCentimes: 500, taxRate: 10, imageUrl: null },
];

export default function App() {
  const [locale, setLocale] = useState<ShopLocale>("fr");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>(DEMO);
  const [lines, setLines] = useState<ShopLineDraft[]>([]);
  const [method, setMethod] = useState<"cash" | "card" | "cheque" | "transfer" | "credit">("cash");
  const [tender, setTender] = useState("");
  const [managerPin, setManagerPin] = useState("");
  const [scanning, setScanning] = useState(true);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [paying, setPaying] = useState(false);
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftPrice, setDraftPrice] = useState("");
  const lastScan = useRef({ code: "", at: 0 });
  const [permission, requestPermission] = useCameraPermissions();
  const priced = useMemo(() => priceTicket(lines, { pricesIncludeTax: true }), [lines]);

  useEffect(() => {
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== isRtl(locale)) I18nManager.forceRTL(isRtl(locale));
  }, [locale]);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  async function login() {
    if (!shopSupabase) {
      setMessage(t(locale, "auth.missing"));
      return;
    }
    const { error } = await shopSupabase.auth.signInWithPassword({ email, password });
    if (error) {
      setMessage(error.message);
      return;
    }
    setSession(true);
    const withPhoto = await shopSupabase.from("products").select("id, name, barcode, sale_price_ht, sale_price_ttc, shop_image_path, shop_image_url, tax_rate:tax_rate_id(rate)").eq("status", "active").order("name").limit(40);
    const data = withPhoto.error && /shop_image_(path|url)|column/i.test(withPhoto.error.message)
      ? (await shopSupabase.from("products").select("id, name, barcode, sale_price_ht, sale_price_ttc, tax_rate:tax_rate_id(rate)").eq("status", "active").order("name").limit(40)).data
      : withPhoto.data;
    if (data?.length) {
      setProducts(data.map((row) => {
        const tax = Array.isArray(row.tax_rate) ? row.tax_rate[0] : row.tax_rate;
        const linked = tax?.rate == null ? null : Number(tax.rate);
        return {
          id: row.id,
          name: row.name,
          barcode: row.barcode,
          priceCentimes: Math.round(Number(row.sale_price_ttc) * 100),
          taxRate: linked != null && Number.isFinite(linked) ? linked : inferProductTaxRate(Number(row.sale_price_ht), Number(row.sale_price_ttc), [20, 10, 0]),
          imageUrl: shopProductImageUrl({
            supabaseUrl: shopSupabaseUrl,
            productId: row.id,
            path: "shop_image_path" in row && typeof row.shop_image_path === "string" ? row.shop_image_path : null,
            storedUrl: "shop_image_url" in row && typeof row.shop_image_url === "string" ? row.shop_image_url : null,
          }),
        };
      }));
    }
  }

  function add(product: Product) {
    Vibration.vibrate(70);
    setLines((current) => {
      const existing = current.find((line) => line.productId === product.id && line.direction === "out");
      if (existing) return current.map((line) => line === existing ? { ...line, quantityMilli: line.quantityMilli + 1000 } : line);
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
    setMessage(`${t(locale, "sale.added")} · ${product.name}`);
  }

  function onBarcode(data: string) {
    const now = Date.now();
    if (data === lastScan.current.code && now - lastScan.current.at < 1200) return;
    lastScan.current = { code: data, at: now };
    const match = products.find((product) => barcodesMatch(product.barcode, data) || barcodesMatch(product.id, data));
    if (match) add(match);
    else {
      setUnknownCode(data);
      setDraftName("");
      setDraftPrice("");
    }
  }

  async function sell() {
    const cash = method === "cash" && tender ? Math.round(Number(tender.replace(",", ".")) * 100) : priced.totalCentimes;
    const settlement = settlePayments(priced.totalCentimes, [{ method, amountCentimes: method === "cash" ? Math.max(cash, priced.totalCentimes) : priced.totalCentimes }], method === "credit");
    if (!settlement.ok) return;
    const payload: ShopTicketPayload = {
      clientKey: `${Date.now()}`,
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
    if (shopSupabase && session) {
      const { error } = await shopSupabase.rpc("shop_save_ticket", { p_payload: payload });
      setMessage(error ? error.message : t(locale, "sale.paid"));
    } else setMessage(t(locale, "sale.paid"));
    ticketBytes(t(locale, "doc.ticket"), priced.lines.map((row) => row.description), 80);
    setMessage((current) => `${current ?? ""} ${printerStatus() === "native-build" ? t(locale, "printer.native") : ""}`);
    setLines([]);
  }

  return (
    <SafeAreaView style={[styles.page, { direction: isRtl(locale) ? "rtl" : "ltr" }]}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.title}>{t(locale, "app.name")}</Text>
        <Pressable onPress={() => setLocale(locale === "fr" ? "ar" : "fr")}><Text>{locale === "fr" ? "ع" : "FR"}</Text></Pressable>
      </View>
      {!session && shopSupabaseConfigured ? (
        <View style={styles.card}>
          <TextInput style={styles.input} autoCapitalize="none" placeholder={t(locale, "auth.email")} value={email} onChangeText={setEmail} />
          <TextInput style={styles.input} secureTextEntry placeholder={t(locale, "auth.password")} value={password} onChangeText={setPassword} />
          <Pressable style={styles.button} onPress={() => void login()}><Text style={styles.buttonText}>{t(locale, "auth.login")}</Text></Pressable>
        </View>
      ) : null}
      {!shopSupabaseConfigured ? <Text style={styles.note}>{t(locale, "auth.missing")}</Text> : null}
      {scanning && permission?.granted ? (
        <CameraView
          style={styles.camera}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "qr"] }}
          onBarcodeScanned={({ data }) => onBarcode(data)}
        />
      ) : (
        <Pressable style={styles.button} onPress={() => { void requestPermission(); setScanning(true); }}><Text style={styles.buttonText}>{t(locale, "sale.scan")}</Text></Pressable>
      )}
      <Text style={styles.note}>{t(locale, "sale.scanning")}</Text>
      <View style={styles.grid}>
        {products.map((product) => (
          <Pressable key={product.id} style={styles.product} onPress={() => add(product)}>
            {product.imageUrl && !product.imageUrl.startsWith("/shop/starters/") ? <Image source={{ uri: product.imageUrl }} style={styles.photo} accessibilityLabel={product.name} /> : (
              <View style={[styles.photo, styles.square, { backgroundColor: `hsl(${productTileHue(product.name)} 42% 38%)` }]}><Text style={styles.initials}>{productInitials(product.name)}</Text></View>
            )}
            <Text style={styles.productName}>{product.name}</Text>
            <Text>{formatCentimes(product.priceCentimes, locale)}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable style={styles.charge} onPress={() => setTicketOpen(true)}>
        <Text style={styles.buttonText}>{priced.lines.length} · {formatCentimes(priced.totalCentimes, locale)}</Text>
      </Pressable>
      <Modal visible={ticketOpen} animationType="slide">
        <SafeAreaView style={[styles.page, { direction: isRtl(locale) ? "rtl" : "ltr" }]}>
          <Text style={styles.title}>{t(locale, "sale.cart")}</Text>
          {priced.lines.map((line) => (
            <Pressable key={line.key} style={styles.line} onPress={() => setLines((current) => current.flatMap((item) => item.key === line.key ? (item.quantityMilli <= 1000 ? [] : [{ ...item, quantityMilli: item.quantityMilli - 1000 }]) : [item]))}>
              <Text style={styles.productName}>{line.quantityMilli / 1000} × {line.description}</Text>
              <Text>{formatCentimes(line.unitPriceCentimes * line.quantityMilli / 1000, locale)}</Text>
            </Pressable>
          ))}
          <Pressable style={styles.charge} onPress={() => { setTicketOpen(false); setPaying(true); }}><Text style={styles.buttonText}>{t(locale, "sale.pay")} {formatCentimes(priced.totalCentimes, locale)}</Text></Pressable>
          <Pressable style={styles.step} onPress={() => setTicketOpen(false)}><Text>{t(locale, "common.back")}</Text></Pressable>
        </SafeAreaView>
      </Modal>
      <Modal visible={paying} animationType="slide">
        <SafeAreaView style={styles.page}>
          <Text style={styles.total}>{formatCentimes(priced.totalCentimes, locale)}</Text>
          <View style={styles.line}>{[priced.totalCentimes, 1000, 2000, 5000, 10000, 20000].filter((amount, index, all) => amount >= priced.totalCentimes && all.indexOf(amount) === index).map((note) => <Pressable key={note} style={styles.step} onPress={() => { setMethod("cash"); setTender((note / 100).toFixed(2)); }}><Text>{note === priced.totalCentimes ? t(locale, "sale.exact") : note / 100}</Text></Pressable>)}</View>
          <View style={styles.line}>{(["cash", "card", "credit"] as const).map((item) => <Pressable key={item} style={styles.step} onPress={() => setMethod(item)}><Text>{item === "credit" ? "Kridi" : paymentLabel(locale, item)}</Text></Pressable>)}</View>
          <TextInput style={styles.input} keyboardType="number-pad" value={managerPin} onChangeText={setManagerPin} placeholder={t(locale, "lock.pin")} />
          <Pressable style={styles.button} onPress={() => { setPaying(false); void sell(); }}><Text style={styles.buttonText}>{t(locale, "sale.confirm")}</Text></Pressable>
          {message ? <Text>{message}</Text> : null}
          <Pressable style={styles.step} onPress={() => setPaying(false)}><Text>{t(locale, "common.back")}</Text></Pressable>
        </SafeAreaView>
      </Modal>
      <Modal visible={unknownCode != null} animationType="slide" transparent>
        <View style={styles.sheet}>
          <Text style={styles.productName}>{t(locale, "sale.unknown")}</Text>
          <Text>{unknownCode}</Text>
          <TextInput style={styles.input} placeholder={t(locale, "product.name")} value={draftName} onChangeText={setDraftName} />
          <TextInput style={styles.input} keyboardType="decimal-pad" placeholder={t(locale, "product.price")} value={draftPrice} onChangeText={setDraftPrice} />
          <Pressable style={styles.button} onPress={() => {
            const cents = Math.round(Number(draftPrice.replace(",", ".")) * 100);
            if (!draftName.trim() || !Number.isFinite(cents)) return;
            const created = { id: unknownCode ?? "", name: draftName.trim(), barcode: unknownCode, priceCentimes: cents, taxRate: 20, imageUrl: null };
            setProducts((current) => [...current, created]);
            add(created);
            setUnknownCode(null);
          }}><Text style={styles.buttonText}>{t(locale, "sale.createNow")}</Text></Pressable>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f4f6fa", padding: 16, paddingBottom: 28 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 24, fontWeight: "700", color: "#14213d" },
  card: { backgroundColor: "white", borderRadius: 16, padding: 12, gap: 8, marginVertical: 8 },
  input: { borderWidth: 1, borderColor: "#d6dbe8", borderRadius: 10, padding: 12, fontSize: 16 },
  button: { backgroundColor: "#2454d8", borderRadius: 10, padding: 12, alignItems: "center" },
  buttonText: { color: "white", fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  product: { width: "48%", backgroundColor: "white", borderRadius: 16, padding: 12, minHeight: 88 },
  photo: { height: 96, borderRadius: 12, marginBottom: 8, alignItems: "center", justifyContent: "center" },
  square: { aspectRatio: 1, height: undefined, width: "100%" },
  charge: { minHeight: 64, borderRadius: 16, backgroundColor: "#128a3e", alignItems: "center", justifyContent: "center", marginTop: 12, marginBottom: 12 },
  initials: { color: "white", fontWeight: "700", fontSize: 18 },
  productName: { fontWeight: "700", color: "#14213d" },
  total: { fontSize: 18, fontWeight: "700" },
  link: { color: "#2454d8", fontWeight: "700" },
  note: { color: "#52607a" },
  line: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48 },
  step: { minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center", backgroundColor: "white", borderRadius: 10 },
  camera: { height: 280, borderRadius: 16, overflow: "hidden" },
  sheet: { marginTop: "auto", backgroundColor: "white", padding: 16, gap: 8, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
});
