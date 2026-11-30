import { useEffect, useMemo, useState } from "react";
import { I18nManager, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { CameraView, useCameraPermissions } from "expo-camera";
import {
  formatCentimes,
  isRtl,
  priceTicket,
  settlePayments,
  t,
  type ShopLineDraft,
  type ShopLocale,
  type ShopTicketPayload,
} from "../../packages/shop-core/src/index";
import { printerStatus, ticketBytes } from "./src/printer";
import { shopSupabase, shopSupabaseConfigured } from "./src/supabase";

type Product = { id: string; name: string; priceCentimes: number; taxRate: number };

const DEMO: Product[] = [
  { id: "cafe", name: "Café grain", priceCentimes: 9000, taxRate: 20 },
  { id: "eau", name: "Eau minérale", priceCentimes: 500, taxRate: 10 },
];

export default function App() {
  const [locale, setLocale] = useState<ShopLocale>("fr");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>(DEMO);
  const [lines, setLines] = useState<ShopLineDraft[]>([]);
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const priced = useMemo(() => priceTicket(lines, { pricesIncludeTax: true }), [lines]);

  useEffect(() => {
    I18nManager.allowRTL(true);
    if (I18nManager.isRTL !== isRtl(locale)) I18nManager.forceRTL(isRtl(locale));
  }, [locale]);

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
    const { data } = await shopSupabase.from("products").select("id, name, sale_price_ttc, tax_rate:tax_rate_id(rate)").eq("status", "active").limit(40);
    if (data?.length) {
      setProducts(data.map((row) => {
        const tax = Array.isArray(row.tax_rate) ? row.tax_rate[0] : row.tax_rate;
        return { id: row.id, name: row.name, priceCentimes: Math.round(Number(row.sale_price_ttc) * 100), taxRate: Number(tax?.rate ?? 20) };
      }));
    }
  }

  function add(product: Product) {
    setLines((current) => [...current, {
      key: `${product.id}-${current.length}`,
      productId: product.id,
      variantId: null,
      description: product.name,
      sku: null,
      barcode: null,
      unit: null,
      quantityMilli: 1000,
      unitPriceCentimes: product.priceCentimes,
      discountRate: 0,
      taxRate: product.taxRate,
      direction: "out",
      trackStock: true,
    }]);
  }

  async function sell() {
    const settlement = settlePayments(priced.totalCentimes, [{ method: "cash", amountCentimes: priced.totalCentimes }], false);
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
      <ScrollView contentContainerStyle={styles.grid}>
        {products.map((product) => (
          <Pressable key={product.id} style={styles.product} onPress={() => add(product)}>
            <Text style={styles.productName}>{product.name}</Text>
            <Text>{formatCentimes(product.priceCentimes, locale)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.card}>
        <Text style={styles.total}>{t(locale, "sale.total")} {formatCentimes(priced.totalCentimes, locale)}</Text>
        <Pressable style={styles.button} onPress={() => void sell()}><Text style={styles.buttonText}>{t(locale, "sale.cash")}</Text></Pressable>
        <Pressable onPress={() => { if (!permission?.granted) void requestPermission(); setScanning(true); }}><Text style={styles.link}>{t(locale, "sale.camera")}</Text></Pressable>
        {message ? <Text>{message}</Text> : null}
      </View>
      {scanning ? (
        <CameraView
          style={styles.camera}
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "code128"] }}
          onBarcodeScanned={({ data }) => {
            const match = products.find((product) => product.name === data || product.id === data);
            if (match) add(match);
            setScanning(false);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f4f6fa", padding: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { fontSize: 24, fontWeight: "700", color: "#14213d" },
  card: { backgroundColor: "white", borderRadius: 16, padding: 12, gap: 8, marginVertical: 8 },
  input: { borderWidth: 1, borderColor: "#d6dbe8", borderRadius: 10, padding: 12 },
  button: { backgroundColor: "#2454d8", borderRadius: 10, padding: 12, alignItems: "center" },
  buttonText: { color: "white", fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  product: { width: "48%", backgroundColor: "white", borderRadius: 16, padding: 12, minHeight: 88 },
  productName: { fontWeight: "700", color: "#14213d" },
  total: { fontSize: 18, fontWeight: "700" },
  link: { color: "#2454d8", fontWeight: "700" },
  note: { color: "#52607a" },
  camera: { height: 220, borderRadius: 16, overflow: "hidden" },
});
