import type { Metadata } from "next";
import type { ShopLocale } from "@shop/core";
import { ShopPreview } from "../apercu/preview";

export const metadata: Metadata = { robots: { index: false, follow: false }, title: "Felexia Shop — démonstration" };

export default async function Page({ searchParams }: { searchParams: Promise<{ lang?: string; vue?: string }> }) {
  const params = await searchParams;
  const locale: ShopLocale = params.lang === "ar" ? "ar" : "fr";
  return <ShopPreview locale={locale} view={params.vue ?? "caisse"} />;
}
