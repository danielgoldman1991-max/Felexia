import Link from "next/link";
import { ESSENTIEL_ANNUAL_OFFER_ACTIVE } from "@/lib/subscriptions/annual-offer";
import { ArrowRight, Plus } from "lucide-react";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { MobileTrialBar } from "@/components/landing/MobileTrialBar";
import { OfferComparison } from "@/components/landing/OfferComparison";
import { JsonLd } from "@/components/seo/JsonLd";
import { LEGAL_CONFIG } from "@/lib/legal/legal-config";
import { FURTHER_FAQS, PRICING_FAQS } from "@/lib/content/public-faq";
import { createPublicMetadata, getFaqPageStructuredData, getSoftwareApplicationStructuredData } from "@/lib/seo";
import "@/components/landing/landing-story.css";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { FELEXIA_WHATSAPP_NUMBER, PRO_QUOTE_FORM_PATH, getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import "@/styles/landing.css";
import "@/styles/landing-motion.css";

const pricingFaqs = [...PRICING_FAQS, ...FURTHER_FAQS];
const essential = getPlanDefinition("essentiel");
const yearlyLabel = essential.yearlyPrice.toLocaleString("fr-FR").replace(/\s/g, "\u00a0") + " MAD HT/an";
const whatsappDisplay = "+" + FELEXIA_WHATSAPP_NUMBER.replace(/^(\d{3})(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5 $6");
export const metadata = createPublicMetadata({
  title: "Tarifs logiciel de facturation Maroc | Felexia",
  description: `ESSENTIEL à ${essential.monthlyPrice} MAD HT/mois ou ${essential.yearlyPrice.toLocaleString("fr-FR")} MAD HT/an, essai 15 jours sans carte : facturation, journaux et déclaration TVA. Felexia PRO sur devis.`,
  path: "/pricing",
});

export default function PricingPage() {
  return (
    <div id="top" className="landing marketing-site">
      <JsonLd id="felexia-pricing-software" data={getSoftwareApplicationStructuredData()} />
      <JsonLd id="felexia-pricing-faq" data={getFaqPageStructuredData(pricingFaqs, "/pricing")} />
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <LandingPricing standalone />
        <OfferComparison
          id="pricing-compare-title"
          title="ESSENTIEL ou PRO, fonction par fonction"
          intro="La TVA et l’export SIMPL sont dans les deux offres. Le stock, l’inventaire physique et la paie sont réservés à PRO."
        />
        <section className="fx-facts" aria-labelledby="pricing-facts-title">
          <div className="marketing-container">
            <h2 id="pricing-facts-title" className="fx-sr-only">Avant de vous inscrire</h2>
            <ul className="fx-facts__list">
              <li><h3>Essai sans carte</h3><p>{DEFAULT_TRIAL_DURATION_LABEL} sur ESSENTIEL. Aucune carte bancaire à l’inscription.</p></li>
              <li><h3>Prix HT, en dirhams</h3><p>{essential.monthlyPrice} MAD HT/mois ou {yearlyLabel}. {ESSENTIEL_ANNUAL_OFFER_ACTIVE ? "Sur l’année, 2 mois offerts." : "Même tarif sur l’année, sans remise ni surcoût."}</p></li>
              <li><h3>Export de vos données</h3><p>Factures en PDF, listes en CSV et archive ZIP de votre entreprise depuis Paramètres.</p></li>
              <li><h3>Une question ?</h3><p>WhatsApp au <a href={getProWhatsAppHref("Bonjour, j’ai une question sur les offres Felexia.")}>{whatsappDisplay}</a> ou par e-mail à {LEGAL_CONFIG.supportEmail}.</p></li>
            </ul>
          </div>
        </section>
        <section id="faq" className="story-faq-section fx-offers-faq" aria-labelledby="pricing-faq-title">
          <div className="marketing-container story-faq-grid">
            <div>
              <h2 id="pricing-faq-title" className="marketing-section-title">Questions sur le tarif</h2>
              <p className="marketing-copy story-faq-intro">Engagement, fin d’essai, paiement, changement d’offre. Le détail des fonctions est sur la page <Link href="/logiciel-facturation-maroc">logiciel de facturation pour PME au Maroc</Link>.</p>
            </div>
            <div className="story-faq-list">
              {pricingFaqs.map((item) => (
                <details key={item.question} className="story-faq-item">
                  <summary>{item.question}<Plus className="story-faq-plus" size={19} aria-hidden="true" /></summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="fx-close" aria-labelledby="pricing-close-title">
          <div className="marketing-container">
            <div className="fx-close__panel fx-dark-zone">
              <div>
                <h2 id="pricing-close-title">Essayez ESSENTIEL {DEFAULT_TRIAL_DURATION_LABEL.replace(" ", "\u00a0")}, sans carte bancaire</h2>
                <p>Si vous passez ensuite à PRO, vous gardez la même entreprise et vos données.</p>
              </div>
              <div className="fx-close__actions">
                <Link href="/login?mode=register" className="marketing-button marketing-button-primary">Essai gratuit {DEFAULT_TRIAL_DURATION_LABEL}<ArrowRight size={17} aria-hidden="true" /></Link>
                <Link href={PRO_QUOTE_FORM_PATH} className="marketing-button fx-pro-quote">Demander un devis PRO</Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <MobileTrialBar watchId="pricing-trial-cta" href="/login?mode=register" label={"Essai gratuit " + DEFAULT_TRIAL_DURATION_LABEL} facts={essential.monthlyPrice + " MAD HT/mois · Sans carte bancaire"} />
      <LandingFooter />
      <LandingEffects />
    </div>
  );
}
