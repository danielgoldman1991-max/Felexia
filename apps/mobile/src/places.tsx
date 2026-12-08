import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import {
  buildShopRefund,
  formatCentimes,
  paymentLabel,
  refundLineSource,
  refundRemainingMilli,
  refundReturnedMilli,
  t,
  ticketFullyRefunded,
  type ReportTicket,
  type ShopLocale,
} from "../../../packages/shop-core/src/index";
import type { ShopDesk, TillStaff } from "./activity";
import type { Product } from "./catalog";

export type ShopPlace = "till" | "tickets" | "products" | "close" | "settings";

const PLACES: { id: ShopPlace; key: "nav.caisse" | "nav.tickets" | "nav.products" | "nav.close" | "nav.settings" }[] = [
  { id: "till", key: "nav.caisse" },
  { id: "tickets", key: "nav.tickets" },
  { id: "products", key: "nav.products" },
  { id: "close", key: "nav.close" },
  { id: "settings", key: "nav.settings" },
];

export function ShopTabs({ locale, place, onPlace }: { locale: ShopLocale; place: ShopPlace; onPlace: (place: ShopPlace) => void }) {
  return (
    <View style={styles.tabs}>
      {PLACES.map((item) => (
        <Pressable accessibilityRole="tab" accessibilityState={{ selected: place === item.id }} key={item.id} onPress={() => onPlace(item.id)} style={styles.tab} testID={`tab-${item.id}`}>
          <Text numberOfLines={2} style={place === item.id ? styles.tabOn : styles.tabOff}>{t(locale, item.key)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function historyOf(tickets: ReportTicket[]) {
  return tickets.map((ticket) => ({
    id: ticket.id,
    parentTicketId: ticket.parentTicketId,
    kind: ticket.kind,
    status: ticket.status,
    lines: ticket.lines.map(refundLineSource),
    payments: ticket.payments,
  }));
}

export function TicketsPlace({
  locale,
  tickets,
  busy,
  onRefund,
}: {
  locale: ShopLocale;
  tickets: ReportTicket[];
  busy: boolean;
  onRefund: (ticket: ReportTicket, quantitiesMilli: number[], pin: string) => Promise<string>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [refundId, setRefundId] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<string[]>([]);
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const history = historyOf(tickets);
  const open = tickets.find((ticket) => ticket.id === openId) ?? null;
  const refund = tickets.find((ticket) => ticket.id === refundId) ?? null;
  const outgoing = refund ? refund.lines.map(refundLineSource).filter((line) => line.direction !== "in") : [];

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{t(locale, "nav.tickets")}</Text>
      {message ? <Text accessibilityLiveRegion="polite" style={styles.note}>{message}</Text> : null}
      {tickets.length === 0 ? <Text style={styles.note}>{t(locale, "list.emptyTickets")}</Text> : null}
      {tickets.map((ticket) => {
        const done = ticket.status === "paid" && ticket.kind !== "return" && ticketFullyRefunded({ id: ticket.id, lines: ticket.lines.map(refundLineSource) }, history);
        return (
          <Pressable key={ticket.id} onPress={() => { setOpenId(ticket.id); setRefundId(null); setMessage(null); }} style={styles.card} testID={`ticket-${ticket.id}`}>
            <View style={styles.line}>
              <Text style={styles.productName}>{ticket.number ?? t(locale, "doc.ticket")}</Text>
              <Text style={styles.price}>{formatCentimes(ticket.totalCentimes, locale)}</Text>
            </View>
            {done ? <Text style={styles.note}>{t(locale, "receipt.done")}</Text> : null}
          </Pressable>
        );
      })}
      {open ? (
        <View style={styles.card}>
          <Text style={styles.productName}>{open.number ?? t(locale, "doc.ticket")}</Text>
          {open.lines.map((line, index) => (
            <Text key={`${open.id}-${index}`} style={styles.note}>{line.quantityMilli / 1000} × {line.description}</Text>
          ))}
          <Text style={styles.price}>{formatCentimes(open.totalCentimes, locale)}</Text>
          {open.status === "paid" && open.kind !== "return" && !ticketFullyRefunded({ id: open.id, lines: open.lines.map(refundLineSource) }, history) ? (
            <Pressable accessibilityRole="button" onPress={() => {
              const next = open.lines.map(refundLineSource).filter((line) => line.direction !== "in").map((line) => refundRemainingMilli(line.quantityMilli, refundReturnedMilli(open.id, line, history)));
              setRefundId(open.id);
              setQuantities(next.map((value) => String(value / 1000)));
              setPin("");
              setMessage(null);
            }} style={styles.secondary} testID="refund-open">
              <Text style={styles.link}>{t(locale, "receipt.refund")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {refund ? (
        <View style={styles.card}>
          <Text style={styles.productName}>{t(locale, "receipt.refund")} {refund.number ?? ""}</Text>
          {outgoing.map((line, index) => (
            <TextInput
              key={`${refund.id}-qty-${index}`}
              keyboardType="decimal-pad"
              onChangeText={(value) => setQuantities((current) => current.map((item, itemIndex) => itemIndex === index ? value : item))}
              placeholder={`${line.description} · ${t(locale, "receipt.qty")}`}
              style={styles.input}
              value={quantities[index] ?? ""}
            />
          ))}
          <TextInput keyboardType="number-pad" onChangeText={setPin} placeholder={t(locale, "receipt.pin")} secureTextEntry style={styles.input} testID="refund-pin" value={pin} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => {
            const asked = quantities.map((value) => Math.round(Number(value.replace(",", ".")) * 1000) || 0);
            const planned = buildShopRefund({ ticket: refund, returns: history, quantitiesMilli: asked });
            if (!planned.ok) {
              setMessage(t(locale, planned.error === "refunded" ? "receipt.done" : planned.error === "over" ? "receipt.over" : planned.error === "tender" ? "receipt.tender" : "sale.empty"));
              return;
            }
            void onRefund(refund, asked, pin).then((text) => {
              setMessage(text);
              if (text === t(locale, "sale.refunded")) {
                setRefundId(null);
                setPin("");
              }
            });
          }} style={styles.button} testID="refund-submit">
            <Text style={styles.buttonText}>{busy ? t(locale, "sale.saving") : t(locale, "receipt.refund")}</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

export function ProductsPlace({
  locale,
  products,
  search,
  busy,
  onSearch,
  onSave,
}: {
  locale: ShopLocale;
  products: Product[];
  search: string;
  busy: boolean;
  onSearch: (value: string) => void;
  onSave: (product: Product, name: string, price: string, barcode: string) => Promise<string | null>;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [barcode, setBarcode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const cleaned = search.trim().toLowerCase();
  const visible = products.filter((product) => !cleaned || product.name.toLowerCase().includes(cleaned) || (product.barcode ?? "").includes(cleaned));
  const editing = products.find((product) => product.id === editId) ?? null;

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{t(locale, "nav.products")}</Text>
      <TextInput autoCapitalize="none" onChangeText={onSearch} placeholder={t(locale, "sale.search")} style={styles.input} testID="product-search" value={search} />
      {message ? <Text accessibilityLiveRegion="polite" style={styles.note}>{message}</Text> : null}
      {visible.length === 0 ? <Text style={styles.note}>{t(locale, "list.emptyProducts")}</Text> : null}
      {visible.map((product) => (
        <Pressable key={product.id} onPress={() => {
          setEditId(product.id);
          setName(product.name);
          setPrice((product.priceCentimes / 100).toFixed(2));
          setBarcode(product.barcode ?? "");
          setMessage(null);
        }} style={styles.line} testID={`edit-${product.id}`}>
          <Text style={styles.productName}>{product.name}</Text>
          <Text style={styles.price}>{formatCentimes(product.priceCentimes, locale)}</Text>
        </Pressable>
      ))}
      {editing ? (
        <View style={styles.card}>
          <Text style={styles.productName}>{t(locale, "product.edit")}</Text>
          <TextInput onChangeText={setName} placeholder={t(locale, "product.name")} style={styles.input} testID="edit-name" value={name} />
          <TextInput keyboardType="decimal-pad" onChangeText={setPrice} placeholder={t(locale, "product.price")} style={styles.input} testID="edit-price" value={price} />
          <TextInput autoCapitalize="none" onChangeText={setBarcode} placeholder={t(locale, "product.barcode")} style={styles.input} value={barcode} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => {
            void onSave(editing, name, price, barcode).then((text) => setMessage(text));
          }} style={styles.button} testID="edit-save">
            <Text style={styles.buttonText}>{busy ? t(locale, "sale.saving") : t(locale, "product.save")}</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

export function ClosePlace({
  locale,
  salesCentimes,
  returnsCentimes,
  netCentimes,
  taxCentimes,
  byMethod,
  openingCentimes,
  expectedCentimes,
}: {
  locale: ShopLocale;
  salesCentimes: number;
  returnsCentimes: number;
  netCentimes: number;
  taxCentimes: number;
  byMethod: { method: string; amountCentimes: number }[];
  openingCentimes: number | null;
  expectedCentimes: number | null;
}) {
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>{t(locale, "close.z")}</Text>
      <Text style={styles.note}>{t(locale, "report.daily")}</Text>
      <Text style={styles.productName}>{t(locale, "close.sales")} {formatCentimes(salesCentimes, locale)}</Text>
      <Text style={styles.note}>{t(locale, "report.returns")} {formatCentimes(returnsCentimes, locale)}</Text>
      <Text style={styles.productName}>{t(locale, "report.net")} {formatCentimes(netCentimes, locale)}</Text>
      <Text style={styles.note}>{t(locale, "sale.tax")} {formatCentimes(taxCentimes, locale)}</Text>
      {byMethod.map((row) => (
        <Text key={row.method} style={styles.note}>{paymentLabel(locale, row.method as "cash" | "card" | "transfer" | "cheque" | "credit")} {formatCentimes(row.amountCentimes, locale)}</Text>
      ))}
      {openingCentimes == null ? <Text style={styles.note}>{t(locale, "close.noSession")}</Text> : (
        <>
          <Text style={styles.note}>{t(locale, "close.opening")} {formatCentimes(openingCentimes, locale)}</Text>
          {expectedCentimes != null ? <Text style={styles.productName}>{t(locale, "close.expected")} {formatCentimes(expectedCentimes, locale)}</Text> : null}
        </>
      )}
    </ScrollView>
  );
}

export function SettingsPlace({
  locale,
  desk,
  staff,
  onLocale,
  onLock,
  onLogout,
}: {
  locale: ShopLocale;
  desk: ShopDesk;
  staff: TillStaff | null;
  onLocale: () => void;
  onLock: () => void;
  onLogout: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>{t(locale, "nav.settings")}</Text>
      <Text style={styles.note}>{t(locale, "shop.storeLabel")}</Text>
      <Text style={styles.productName}>{desk.name ?? t(locale, "app.name")}</Text>
      {desk.address ? <Text style={styles.note}>{t(locale, "settings.address")} {desk.address}</Text> : null}
      {desk.city ? <Text style={styles.note}>{t(locale, "settings.city")} {desk.city}</Text> : null}
      {desk.ice ? <Text style={styles.note}>{t(locale, "customer.ice")} {desk.ice}</Text> : null}
      <Text style={styles.note}>{t(locale, "auth.email")}</Text>
      <Text style={styles.productName}>{desk.email ?? t(locale, "auth.demo")}</Text>
      {staff ? <Text style={styles.note}>{t(locale, staff.role === "server" ? "staff.server" : staff.role === "manager" ? "staff.manager" : "staff.cashier")} {staff.name}</Text> : null}
      <Pressable accessibilityRole="button" onPress={onLock} style={styles.secondary} testID="settings-staff">
        <Text style={styles.link}>{t(locale, "lock.button")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onLocale} style={styles.secondary} testID="settings-locale">
        <Text style={styles.link}>{locale === "fr" ? t(locale, "lang.ar") : t(locale, "lang.fr")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onLogout} style={styles.secondary} testID="logout">
        <Text style={styles.link}>{t(locale, "auth.logout")}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#d6dbe8", backgroundColor: "white" },
  tab: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center", paddingHorizontal: 2, paddingVertical: 4 },
  tabOn: { color: "#2454d8", fontWeight: "700", fontSize: 11, textAlign: "center" },
  tabOff: { color: "#52607a", fontSize: 11, textAlign: "center" },
  scroll: { padding: 16, gap: 8, paddingBottom: 24 },
  title: { fontSize: 24, fontWeight: "700", color: "#14213d" },
  card: { backgroundColor: "white", borderRadius: 16, padding: 16, gap: 8 },
  input: { minHeight: 48, borderWidth: 1, borderColor: "#d6dbe8", borderRadius: 8, paddingHorizontal: 16, fontSize: 16, backgroundColor: "white", color: "#14213d" },
  button: { minHeight: 48, backgroundColor: "#2454d8", borderRadius: 8, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  buttonText: { color: "white", fontWeight: "700", fontSize: 16 },
  secondary: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  link: { color: "#2454d8", fontWeight: "700", fontSize: 16 },
  productName: { fontWeight: "700", color: "#14213d", fontSize: 16 },
  price: { fontSize: 16, color: "#14213d", fontVariant: ["tabular-nums"] },
  note: { color: "#52607a", fontSize: 16 },
  line: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
});
