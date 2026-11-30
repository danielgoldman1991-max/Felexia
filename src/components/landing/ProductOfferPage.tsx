import Link from "next/link";
import { ArrowUpRight, Check, FileCheck2, Plus } from "lucide-react";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { ProGuideCta } from "@/components/marketing/ProGuideCta";
import { ProQuoteForm } from "@/components/marketing/ProQuoteForm";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { MobileTrialBar } from "@/components/landing/MobileTrialBar";
import { TrialHeroCta } from "@/components/landing/TrialHeroCta";
import { JsonLd } from "@/components/seo/JsonLd";
import { getBreadcrumbStructuredData, getFaqPageStructuredData, getSoftwareApplicationStructuredData } from "@/lib/seo";
import "@/styles/landing.css";
import "./landing-conversion.css";
import styles from "./product-offer-page.module.css";

type TextItem = { title: string; description: string };

export type ProductOfferContent = {
  name: "ESSENTIEL" | "PRO";
  eyebrow: string;
  title: string;
  introduction: string;
  price: string;
  priceUnit?: string;
  priceDetail: string;
  priceNote: string;
  facts: readonly { label: string; value: string }[];
  ctaLabel: string;
  ctaHref: string;
  ctaNote: string;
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
                <li><span aria-current="page">{content.name}</span></li>
              </ol>
            </nav>
            <div className={styles.heroGrid}>
              <div>
                <p className="marketing-eyebrow">{content.eyebrow}</p>
                <h1 id="offer-title" className={styles.title}>{content.title}</h1>
                {content.ctaFacts ? <TrialHeroCta id="offer-trial-cta" href={content.ctaHref} label={content.ctaLabel} facts={content.ctaFacts} /> : null}
                <p className={styles.introduction}>{content.introduction}</p>
                {content.ctaFacts ? null : <div className={styles.actions}>
                  <a href={content.ctaHref} aria-describedby="offer-cta-note" className={`marketing-button ${content.name === "PRO" ? "fx-pro-quote" : "marketing-button-primary"}`}>
                    {content.ctaLabel}<ArrowUpRight size={17} aria-hidden="true" />
                  </a>
                  <a href="#offer-features" className={styles.textLink}>Découvrir les usages<ArrowUpRight size={16} aria-hidden="true" /></a>
                </div>}
                <p id="offer-cta-note" className={styles.ctaNote}>{content.ctaNote}</p>
                {content.contactEmail ? <p className={styles.contactEmail}>Vous pouvez aussi écrire à <span>{content.contactEmail}</span>.</p> : null}
              </div>
              <aside className={styles.priceCard} aria-label={"L’offre " + content.name}>
                <p className={styles.planName}>Felexia {content.name}</p>
                <p className={styles.price}>{content.price}{content.priceUnit ? <span>{content.priceUnit}</span> : null}</p>
                <p className={styles.priceDetail}>{content.priceDetail}</p>
                <dl className={styles.facts}>
                  {content.facts.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
                </dl>
                <p className={styles.priceNote}>{content.priceNote}</p>
                <Link href="/pricing" className={styles.textLink}>Comparer les offres<ArrowUpRight size={15} aria-hidden="true" /></Link>
              </aside>
            </div>
          </div>
        </section>

        <section id="offer-features" className={styles.section} aria-labelledby="offer-features-title">
          <div className="marketing-container">
            <div className={styles.sectionHeading}>
              <p className="marketing-eyebrow">Des usages concrets</p>
              <h2 id="offer-features-title">{content.featureHeading}</h2>
              <p>{content.featureIntroduction}</p>
            </div>
            <div className={styles.featureGrid}>
              {content.features.map((feature, index) => (
                <article className={styles.feature} key={feature.title}>
                  <span className={styles.number} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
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
              <p className="marketing-eyebrow">Dans votre entreprise</p>
              <h2 id="offer-workflow-title">{content.workflowHeading}</h2>
              <p>{content.workflowIntroduction}</p>
            </div>
            <ol className={styles.workflow}>
              {content.workflow.map((step, index) => (
                <li key={step.title}>
                  <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="offer-scope-title">
          <div className="marketing-container">
            <div className={styles.electronicNote}>
              <FileCheck2 size={25} aria-hidden="true" />
              <div><h2>Facture électronique : PDF, XML et archivage, déjà en place</h2><p>{content.electronicInvoicing}</p><Link href="/facturation-electronique-maroc" className={styles.textLink}>Facture électronique au Maroc <ArrowUpRight size={16} aria-hidden="true" /></Link>{content.reading?.map((link) => <Link key={link.href} href={link.href} className={styles.textLink}>{link.label}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}</div>
            </div>
            <div className={styles.scopeGrid}>
              <div className={styles.sectionHeading}>
                <p className="marketing-eyebrow">Choisir en connaissance de cause</p>
                <h2 id="offer-scope-title">{content.scopeHeading}</h2>
                <p>{content.scopeIntroduction}</p>
                <Link href={content.related.href} className={styles.textLink}>{content.related.label}<ArrowUpRight size={16} aria-hidden="true" /></Link>
              </div>
              <div className={styles.scopeItems}>
                {content.scope.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.description}</p></article>)}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section + " " + styles.faqSection} aria-labelledby="offer-faq-title">
          <div className="marketing-container">
            <div className={styles.faqGrid}>
              <div className={styles.sectionHeading}><p className="marketing-eyebrow">Avant de commencer</p><h2 id="offer-faq-title">Vos questions sur {content.name}</h2></div>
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
          <section id="demande-devis" className={styles.section} aria-labelledby="demande-devis-titre" style={{ scrollMarginTop: 96 }}>
            <div className="marketing-container">
              <div className={styles.sectionHeading}>
                <p className="marketing-eyebrow">Demande de devis PRO</p>
                <h2 id="demande-devis-titre">Décrivez votre entreprise, nous préparons votre proposition.</h2>
                <p>Votre demande arrive directement à l’équipe Felexia. Nous vous recontactons pour préciser le périmètre de PRO.</p>
              </div>
              <div style={{ maxWidth: 760 }}>
                <ProQuoteForm whatsappHref={content.quoteForm.whatsappHref} mailtoHref={content.quoteForm.mailtoHref} email={content.quoteForm.email} />
              </div>
            </div>
          </section>
        ) : null}
        {content.name === "PRO" ? <div className="marketing-container"><ProGuideCta /></div> : null}
        <section className={styles.nextSection} aria-labelledby="offer-next-title">
          <div className="marketing-container">
            <div className={`${styles.nextPanel} fx-dark-zone`}>
              <div><h2 id="offer-next-title">{content.nextHeading}</h2><p>{content.nextDescription}</p></div>
              <div className={styles.nextActions}>
                <a href={content.ctaHref} aria-describedby="offer-next-cta-note" className={`marketing-button ${content.name === "PRO" ? "fx-pro-quote" : "marketing-button-primary"}`}>{content.ctaLabel}<ArrowUpRight size={17} aria-hidden="true" /></a>
                <p id="offer-next-cta-note">{content.ctaNote}</p>
              </div>
            </div>
          </div>
        </section>
      </main>
      {content.ctaFacts ? <MobileTrialBar watchId="offer-trial-cta" href={content.ctaHref} label={content.ctaLabel} facts={content.ctaFacts} /> : null}
      <LandingFooter />
    </div>
  );
}
