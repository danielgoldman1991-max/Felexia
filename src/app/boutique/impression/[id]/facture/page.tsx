import { ShopPrint } from "../ticket/page";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return ShopPrint({ id, locale: query.lang === "ar" ? "ar" : "fr", paper: "a4" });
}
