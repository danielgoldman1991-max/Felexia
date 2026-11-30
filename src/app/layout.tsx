import type { Metadata } from "next";
import { Suspense } from "react";
import { Alexandria, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "@/styles/interface.css";
import "@/styles/forms.css";
import "@/styles/navigation.css";
import "@/styles/print.css";
import "@/styles/charte-v2.css";
import { ROOT_METADATA, getSiteStructuredData, serializeJsonLd } from "@/lib/seo";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { PublicSupportAssistant } from "@/components/support/PublicSupportAssistant";
import { PublicAnalytics } from "@/components/analytics/PublicAnalytics";
import { GuideDownloadHost } from "@/components/guides/GuideDownload";
import { NewsletterPrompt } from "@/components/newsletter/NewsletterPrompt";
import { FrenchRequired } from "@/components/forms/french-required";
import { GoogleAds } from "@/components/analytics/GoogleAds";
import { googleAdsConsentSource } from "@/lib/analytics/google-ads";
import Script from "next/script";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Charte v2 : Alexandria pour la darija / l'arabe (dir="rtl"). Pas de préchargement
// sur les pages françaises ; le fichier n'est téléchargé que si du texte arabe s'affiche.
const alexandria = Alexandria({
  variable: "--font-alexandria",
  subsets: ["arabic", "latin"],
  weight: ["500", "700"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = ROOT_METADATA;
const siteStructuredData = serializeJsonLd(getSiteStructuredData());

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${geistSans.variable} ${geistMono.variable} ${alexandria.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Script id="google-ads-consent" strategy="beforeInteractive">{googleAdsConsentSource()}</Script>
        <Suspense fallback={null}><GoogleAds /></Suspense>
        <script id="felexia-site-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteStructuredData }} />
        <ThemeProvider><FrenchRequired />{children}<PublicSupportAssistant /><Suspense fallback={null}><PublicAnalytics /></Suspense><Suspense fallback={null}><NewsletterPrompt /></Suspense><GuideDownloadHost /></ThemeProvider>
      </body>
    </html>
  );
}
