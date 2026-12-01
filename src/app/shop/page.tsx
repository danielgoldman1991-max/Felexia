"use client";

import Link from "next/link";
import { Camera, ScanBarcode, Smartphone, Store } from "lucide-react";
import { commitShopLocale, useSetShopLocale, useShopLocale } from "@/components/shop/shop-chrome";

const copy = {
  fr: {
    dir: "ltr" as const,
    lang: "fr",
    name: "Felexia Shop",
    eyebrow: "Caisse pour le Maroc",
    title: "La caisse de votre commerce, dans la poche.",
    lead: "Felexia Shop encaisse les ventes des épiceries, cafés, boutiques et de tout autre commerce. En français ou en arabe, avec le scan par caméra.",
    start: "Créer une boutique",
    enter: "Connexion",
    points: [
      ["Tous les commerces", "Épicerie, café, prêt-à-porter, hôtel ou un autre métier. Le parcours s'adapte."],
      ["Scan par caméra", "Lisez un code-barres avec le téléphone, sans douchette."],
      ["Android et iOS", "Le même écran sur téléphone et sur tablette, installable comme une application."],
      ["Arabe et français", "L'interface se retourne en arabe, de droite à gauche."],
    ],
  },
  ar: {
    dir: "rtl" as const,
    lang: "ar",
    name: "فيليكسيا شوب",
    eyebrow: "صندوق للمحلات في المغرب",
    title: "صندوق محلك، في جيبك.",
    lead: "فيليكسيا شوب يحصّل مبيعات البقالة والمقاهي والمتاجر وأي نشاط آخر. بالفرنسية أو العربية، مع مسح الرمز بالكاميرا.",
    start: "إنشاء متجر",
    enter: "دخول",
    points: [
      ["كل أنواع المحلات", "بقالة، مقهى، ملابس، فندق أو نشاط آخر. المسار يتبع المهنة."],
      ["مسح بالكاميرا", "اقرأ الرمز الشريطي بالهاتف، دون جهاز خاص."],
      ["أندرويد و iOS", "نفس الشاشة على الهاتف واللوحي، ويمكن تثبيتها كتطبيق."],
      ["العربية والفرنسية", "الواجهة تنقلب إلى العربية من اليمين إلى اليسار."],
    ],
  },
};

const icons = [Store, ScanBarcode, Smartphone, Camera];

export default function ShopLandingPage() {
  const locale = useShopLocale();
  const setLocale = useSetShopLocale();
  const text = copy[locale];
  return (
    <main dir={text.dir} lang={text.lang} className="min-h-dvh bg-[#f4f6fa] px-4 py-6 text-[#14213d]" style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <header className="flex items-center justify-between gap-4">
          <p className="text-lg font-semibold text-[#2454d8]">{text.name}</p>
          <div className="flex gap-2">
            {(["fr", "ar"] as const).map((value) => (
              <button key={value} type="button" className={`h-12 rounded-2xl px-4 text-base font-semibold ${locale === value ? "bg-[#2454d8] text-white" : "border border-[#d6dbe8] bg-white"}`} aria-pressed={locale === value} onClick={() => { setLocale(value); commitShopLocale(value); }}>{value === "fr" ? "FR" : "ع"}</button>
            ))}
          </div>
        </header>
        <section className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-[#2454d8]">{text.eyebrow}</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight">{text.title}</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-[#3d4b66]">{text.lead}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/shop/inscription" className="inline-flex h-12 items-center justify-center rounded-2xl bg-[#2454d8] px-5 text-base font-semibold text-white">{text.start}</Link>
              <Link href="/shop/connexion" className="inline-flex h-12 items-center justify-center rounded-2xl border border-[#d6dbe8] bg-white px-5 text-base font-semibold">{text.enter}</Link>
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {text.points.map(([title, detail], index) => {
              const Icon = icons[index] ?? Store;
              return (
                <li key={title} className="rounded-2xl border border-[#d6dbe8] bg-white p-4">
                  <Icon className="h-6 w-6 text-[#2454d8]" aria-hidden="true" />
                  <h2 className="mt-3 text-base font-semibold">{title}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#3d4b66]">{detail}</p>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
