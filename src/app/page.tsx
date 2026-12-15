import { JsonLd } from "@/components/seo/JsonLd";
import { HOME_FAQS } from "@/lib/content/public-faq";
import { createPublicMetadata, getFaqPageStructuredData, getSoftwareApplicationStructuredData, SEO_DEFAULT_DESCRIPTION, SEO_DEFAULT_TITLE } from "@/lib/seo";
import { LandingContact } from "@/components/landing/LandingContact";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { LandingHero, LandingInvoiceBand } from "@/components/landing/LandingHero";
import { LandingMoments } from "@/components/landing/LandingMoments";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { LandingLocalContext, LandingStory } from "@/components/landing/LandingStory";
import { LandingTrust } from "@/components/landing/LandingTrust";
import "@/styles/landing.css";
import "@/styles/landing-motion.css";
import "@/styles/homepage.css";

export const metadata = createPublicMetadata({ title: SEO_DEFAULT_TITLE, description: SEO_DEFAULT_DESCRIPTION, path: "/" });

export default function LandingPage() {
  return (
    <div id="top" className="landing marketing-site marketing-horizon-site felexia-home">
      <JsonLd id="felexia-software-schema" data={getSoftwareApplicationStructuredData()} />
      <JsonLd id="felexia-home-faq" data={getFaqPageStructuredData(HOME_FAQS, "/")} />
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader overlay registerLabel="Essayer gratuitement" />
      <main id="main-content" tabIndex={-1}>
        <LandingHero />
        <LandingInvoiceBand />
        <LandingMoments />
        <LandingLocalContext />
        <LandingPricing trialLabel="Essayer gratuitement" />
        <LandingTrust />
        <LandingStory />
        <LandingContact />
      </main>
      <LandingFooter />
      <LandingEffects />
    </div>
  );
}
