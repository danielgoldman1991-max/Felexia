import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, FileCheck2, MessageCircle, Plus } from "lucide-react";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { ProGuideCta } from "@/components/marketing/ProGuideCta";
import { ProQuoteForm } from "@/components/marketing/ProQuoteForm";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { MobileTrialBar } from "@/components/landing/MobileTrialBar";
import { OfferComparison } from "@/components/landing/OfferComparison";
import { JsonLd } from "@/components/seo/JsonLd";
import { getBreadcrumbStructuredData, getFaqPageStructuredData, getSoftwareApplicationStructuredData } from "@/lib/seo";
import "@/styles/landing.css";
import "./landing-conversion.css";
import styles from "./offer-page.module.css";

type TextItem = { title: string; description: string };

export type ProductOfferContent = {
  name: "ESSENTIEL" | "PRO";
  title: string;
  introduction: string;
  /** Short checklist under the hero CTA: what the visitor gets, in a few words each. */
  highlights: readonly string[];
  price: string;
  priceUnit?: string;
  priceDetail: string;
  priceNote: string;
  facts: readonly { label: string; value: string }[];
  ctaLabel: string;
  ctaHref: string;
  ctaNote: string;
  /** PRO only: WhatsApp link shown beside the quote button and in the mobile bar. */
  whatsapp?: { href: string; label: string; barFacts: string };
  contactEmail?: string;
  /** PRO only: renders the quote request form (section #demande-devis). */
  quoteForm?: { whatsappHref: string; mailtoHref: string; email: string };
  featureHeading: string;
  featureIntroduction: string;
  features: readonly (TextItem & { points: readonly string[] })[];
  workflowHeading: string;
  workflowIntroduction: string;
  workflow: readonly TextItem[];
  electronicInvoicing: string;
  compareHeading: string;
  compareIntroduction: string;
  scopeHeading: string;
  scopeIntroduction: string;
  scope: readonly TextItem[];
  questions: readonly { question: string; answer: string }[];
  nextHeading: string;
  nextDescription: string;
  related: { href: "/essentiel" | "/pro"; label: string };
  /** ESSENTIEL only: price and card-free condition beside the hero trial button, reused by the mobile bar. */
  ctaFacts?: string;
  reading?: readonly { href: string; label: string }[];
};

export function ProductOfferPage({ content, path }: { content: ProductOfferContent; path: "/essentiel" | "/pro" }) {
  const isPro = content.name === "PRO";
  const ctaClass = "marketing-button " + (isPro ? "fx-pro-quote" : "marketing-button-primary");
  return (
    <div id="top" className={"landing marketing-site " + styles.page}>
      <JsonLd id="felexia-offer-software" data={getSoftwareApplicationStructuredData()} />
      <JsonLd id="felexia-offer-faq" data={getFaqPageStructuredData(content.questions, path)} />
      <JsonLd id="felexia-offer-breadcrumb" data={getBreadcrumbStructuredData([{ name: "Accueil", path: "/" }, { name: content.name, path }])} />
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="offer-title">
          <div className="marketing-container">
            <nav className={styles.breadcrumb} aria-label="Fil d’Ariane">
              <ol>
                <li><Link href="/">Accueil</Link></li>
                <li aria-hidden="true">/</li>
                <li><Link href="/pricing">Tarifs</Link></li>
                <li aria-hidden="true">/</li>
                <li><span aria-current="page">{content.name}</span></li>
              </ol>
            </nav>
            <div className={styles.heroGrid}>
              <div className={styles.heroCopy}>
                <h1 id="offer-title" className={styles.title}>{content.title}</h1>
                <p className={styles.introduction}>{content.introduction}</p>
                <div className={styles.cta}>
                  {content.ctaFacts ? (
                    <>
                      <Link id="offer-trial-cta" href={content.ctaHref} className={ctaClass} aria-describedby="offer-trial-cta-facts">{content.ctaLabel}<ArrowRight size={17} aria-hidden="true" /></Link>
                      <p id="offer-trial-cta-facts" className={styles.ctaFacts}>{content.ctaFacts}</p>
                    </>
                  ) : (
                    <>
                      <div className={styles.ctaRow}>
                        <a id="offer-trial-cta" href={content.ctaHref} aria-describedby="offer-cta-note" className={ctaClass}>{content.ctaLabel}{content.ctaHref.startsWith("#") ? <ArrowDown size={17} aria-hidden="true" /> : <ArrowUpRight size={17} aria-hidden="true" />}</a>
                        {content.whatsapp ? <a href={content.whatsapp.href} className={styles.secondary}><MessageCircle size={17} aria-hidden="true" />{content.whatsapp.label}</a> : null}
                      </div>
                      <p id="offer-cta-note" className={styles.ctaNote}>{content.ctaNote}{content.contactEmail ? <> Vous pouvez aussi écrire à <span className={styles.email}>{content.contactEmail}</span>.</> : null}</p>
                    </>
                  )}
                </div>
                <ul className={styles.highlights}>
                  {content.highlights.map((item) => <li key={item}><Check size={16} aria-hidden="true" /><span>{item}</span></li>)}
                </ul>
              </div>
              <aside className={styles.priceCard} aria-label={"L’offre " + content.name}>
                <p className={styles.planName}>Felexia {content.name}</p>
                <p className={styles.price}><strong>{content.price}</strong>{content.priceUnit ? <span>{content.priceUnit}</span> : null}</p>
                <p className={styles.priceDetail}>{content.priceDetail}</p>
                <dl className={styles.facts}>
                  {content.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
                </dl>
                <p className={styles.priceNote}>{content.priceNote}</p>
                <a href="#offer-compare-title" className={styles.textLink}>Comparer ESSENTIEL et PRO<ArrowRight size={15} aria-hidden="true" /></a>
              </aside>
            </div>
          </div>
        </section>

        <section id="offer-features" className={styles.section} aria-labelledby="offer-features-title">
          <div className="marketing-container">
            <div className={styles.sectionHeading}>
              <h2 id="offer-features-title">{content.featureHeading}</h2>
              <p>{content.featureIntroduction}</p>
            </div>
            <div className={styles.featureGrid}>
              {content.features.map((feature) => (
                <article className={styles.feature} key={feature.title}>
                  <h3>{feature.title}</h3>
                  <p>{feature.description}</p>
                  <ul>{feature.points.map((point) => <li key={point}><Check size={15} aria-hidden="true" /><span>{point}</span></li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section + " " + styles.workflowSection} aria-labelledby="offer-workflow-title">
          <div className="marketing-container">
            <div className={styles.sectionHeading}>
              <h2 id="offer-workflow-title">{content.workflowHeading}</h2>
              <p>{content.workflowIntroduction}</p>
            </div>
            <ol className={styles.workflow}>
              {content.workflow.map((step, index) => (
                <li key={step.title}>
                  <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
                  <div><h3>{step.title}</h3><p>{step.description}</p></div>
                </li>
              ))}
            </ol>
            <div className={styles.electronicNote}>
              <FileCheck2 size={24} aria-hidden="true" />
              <div>
                <h2>Prêt pour la facture électronique</h2>
                <p>{content.electronicInvoicing}</p>
                <p className={styles.inlineLinks}>
                  <Link href="/facturation-electronique-maroc" className={styles.textLink}>Facture électronique au Maroc<ArrowUpRight size={15} aria-hidden="true" /></Link>
                  {content.reading?.map((link) => <Link key={link.href} href={link.href} className={styles.textLink}>{link.label}<ArrowUpRight size={15} aria-hidden="true" /></Link>)}
                </p>
              </div>
            </div>
          </div>
        </section>

        <OfferComparison id="offer-compare-title" title={content.compareHeading} intro={content.compareIntroduction} highlight={isPro ? "pro" : "essentiel"}>
          <p className={styles.compareLink}><Link href={content.related.href} className={styles.textLink}>{content.related.label}<ArrowRight size={15} aria-hidden="true" /></Link><Link href="/pricing" className={styles.textLink}>Voir les tarifs<ArrowRight size={15} aria-hidden="true" /></Link></p>
        </OfferComparison>

        <section className={styles.section + " " + styles.scopeSection} aria-labelledby="offer-scope-title">
          <div className="marketing-container">
            <div className={styles.sectionHeading}>
              <h2 id="offer-scope-title">{content.scopeHeading}</h2>
              <p>{content.scopeIntroduction}</p>
            </div>
            <div className={styles.scopeItems}>
              {content.scope.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p></article>)}
            </div>
          </div>
        </section>

        <section className={styles.section + " " + styles.faqSection} aria-labelledby="offer-faq-title">
          <div className="marketing-container">
            <div className={styles.faqGrid}>
              <div className={styles.sectionHeading}><h2 id="offer-faq-title">Questions sur {content.name}</h2></div>
              <div className={styles.questions}>
                {content.questions.map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}<Plus size={18} aria-hidden="true" /></summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {content.quoteForm ? (
          <section id="demande-devis" className={styles.section + " " + styles.quoteSection} aria-labelledby="demande-devis-titre">
            <div className={"marketing-container " + styles.quoteGrid}>
              <div className={styles.sectionHeading}>
                <h2 id="demande-devis-titre">Démo ou devis PRO</h2>
                <p>Le formulaire arrive directement à l’équipe Felexia. Nom, entreprise et téléphone suffisent ; le reste est facultatif.</p>
                <ol className={styles.quoteSteps}>
                  <li>Vous envoyez votre demande.</li>
                  <li>Nous vous rappelons pour une démonstration sur vos métiers, vos utilisateurs et vos parcours prioritaires.</li>
                  <li>Vous recevez une proposition écrite pour PRO.</li>
                </ol>
              </div>
              <div className={styles.quoteCard}>
                <ProQuoteForm whatsappHref={content.quoteForm.whatsappHref} mailtoHref={content.quoteForm.mailtoHref} email={content.quoteForm.email} />
              </div>
            </div>
          </section>
        ) : null}
        {isPro ? <div className="marketing-container"><ProGuideCta /></div> : null}
        <section className={styles.nextSection} aria-labelledby="offer-next-title">
          <div className="marketing-container">
            <div className={`${styles.nextPanel} fx-dark-zone`}>
              <div><h2 id="offer-next-title">{content.nextHeading}</h2><p>{content.nextDescription}</p></div>
              <div className={styles.nextActions}>
                <a href={content.ctaHref} aria-describedby="offer-next-cta-note" className={ctaClass}>{content.ctaLabel}<ArrowRight size={17} aria-hidden="true" /></a>
                <p id="offer-next-cta-note">{content.ctaNote}</p>
              </div>
            </div>
          </div>
        </section>
      </main>
      {content.ctaFacts ? <MobileTrialBar watchId="offer-trial-cta" href={content.ctaHref} label={content.ctaLabel} facts={content.ctaFacts} /> : null}
      {content.whatsapp ? <MobileTrialBar watchId="offer-trial-cta" href={content.whatsapp.href} label={content.whatsapp.label} facts={content.whatsapp.barFacts} variant="pro" /> : null}
      <LandingFooter />
    </div>
  );
}
