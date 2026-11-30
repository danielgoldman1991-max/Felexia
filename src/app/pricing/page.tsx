import Link from "next/link";
import { Plus } from "lucide-react";
import { LandingContact } from "@/components/landing/LandingContact";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { JsonLd } from "@/components/seo/JsonLd";
import { PRICING_FAQS } from "@/lib/content/public-faq";
import { createPublicMetadata, getFaqPageStructuredData, getSoftwareApplicationStructuredData } from "@/lib/seo";
import "@/components/landing/landing-story.css";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import "@/styles/landing.css";
import "@/styles/landing-motion.css";

const essential = getPlanDefinition("essentiel");
export const metadata = createPublicMetadata({
  title: "Tarifs logiciel de facturation Maroc | Felexia",
  description: `ESSENTIEL à ${essential.monthlyPrice} MAD HT/mois ou ${essential.yearlyPrice.toLocaleString("fr-FR")} MAD HT/an, essai 15 jours sans carte : facturation, journaux et déclaration TVA. Felexia PRO sur devis.`,
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <div id="top" className="landing marketing-site">
      <JsonLd id="felexia-pricing-software" data={getSoftwareApplicationStructuredData()} />
      <JsonLd id="felexia-pricing-faq" data={getFaqPageStructuredData(PRICING_FAQS, "/pricing")} />
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <LandingPricing standalone />
        <section id="faq" className="story-faq-section" aria-labelledby="pricing-faq-title">
          <div className="marketing-container story-faq-grid">
            <div>
              <p className="marketing-eyebrow">TARIFS</p>
              <h2 id="pricing-faq-title" className="marketing-section-title">Questions fréquentes{" "}<br />sur le tarif.</h2>
              <p className="marketing-copy story-faq-intro">ESSENTIEL affiche un prix public, avec la déclaration TVA. PRO reste sur devis, sans tarif inventé. Le détail des fonctions est sur la page <Link href="/logiciel-facturation-maroc">logiciel de facturation pour PME au Maroc</Link>.</p>
            </div>
            <div className="story-faq-list">
              {PRICING_FAQS.map((item) => (
                <details key={item.question} className="story-faq-item">
                  <summary>{item.question}<Plus className="story-faq-plus" size={19} aria-hidden="true" /></summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <LandingContact />
      </main>
      <LandingFooter />
      <LandingEffects />
    </div>
  );
}
