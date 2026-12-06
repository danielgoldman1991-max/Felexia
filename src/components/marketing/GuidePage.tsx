import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { MobileTrialBar } from "@/components/landing/MobileTrialBar";
import { TrialHeroCta } from "@/components/landing/TrialHeroCta";
import styles from "@/components/landing/product-offer-page.module.css";
import { AuthorBox } from "@/components/marketing/AuthorBox";
import { JsonLd } from "@/components/seo/JsonLd";
import type { PublicGuide } from "@/lib/content/guides";
import { getBlogPostingStructuredData, getBreadcrumbStructuredData, getFaqPageStructuredData, getGuideWebPageStructuredData, getSoftwareApplicationStructuredData } from "@/lib/seo";
import "@/styles/landing.css";
import "@/components/landing/landing-conversion.css";

export function GuidePage({ guide }: { guide: PublicGuide }) {
  const crumbs = guide.kind === "article"
    ? [{ href: "/", label: "Accueil" }, { href: "/blog", label: "Articles" }, { href: guide.path, label: guide.h1 }]
    : [{ href: "/", label: "Accueil" }, { href: guide.path, label: guide.h1 }];

  return (
    <div id="top" className={"landing marketing-site " + styles.page}>
      <JsonLd id="felexia-guide-webpage" data={getGuideWebPageStructuredData(guide)} />
      <JsonLd id="felexia-guide-faq" data={getFaqPageStructuredData(guide.questions, guide.path)} />
      <JsonLd id="felexia-guide-breadcrumb" data={getBreadcrumbStructuredData(crumbs.map((crumb) => ({ name: crumb.label, path: crumb.href })))} />
      {guide.kind === "landing" ? <JsonLd id="felexia-guide-software" data={getSoftwareApplicationStructuredData()} /> : null}
      {guide.kind === "article" ? <JsonLd id="felexia-guide-article" data={getBlogPostingStructuredData(guide)} /> : null}
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="guide-title">
          <div className="marketing-container">
            <nav className={styles.breadcrumb} aria-label="Fil d’Ariane">
              <ol>
                {crumbs.map((crumb, index) => (
                  <li key={crumb.href}>
                    {index > 0 ? <span aria-hidden="true">/ </span> : null}
                    {index === crumbs.length - 1 ? <span aria-current="page">{crumb.label}</span> : <Link href={crumb.href}>{crumb.label}</Link>}
                  </li>
                ))}
              </ol>
            </nav>
            <p className="marketing-eyebrow">{guide.eyebrow}</p>
            <h1 id="guide-title" className={styles.title + (guide.h1.length > 55 ? " " + styles.titleLong : "")}>{guide.h1}</h1>
            {guide.cta.facts ? (
              <>
                <TrialHeroCta id="guide-trial-cta" href={guide.cta.href} label={guide.cta.label} facts={guide.cta.facts} />
                <p className={styles.introduction}>{guide.introduction}</p>
                <p className={styles.ctaNote}>{guide.cta.note}</p>
              </>
            ) : (
              <>
                <p className={styles.introduction}>{guide.introduction}</p>
                <div className={styles.actions}>
                  <Link href={guide.cta.href} className={`marketing-button ${guide.cta.href === "/pro" ? "fx-pro-quote" : "marketing-button-primary"}`}>{guide.cta.label} <ArrowUpRight size={17} aria-hidden="true" /></Link>
                </div>
                <p className={styles.ctaNote}>{guide.cta.note}</p>
              </>
            )}
            <AuthorBox />
          </div>
        </section>
        {guide.sections.map((section) => (
          <Fragment key={section.heading}>
            <section className={styles.section}>
              <div className="marketing-container">
                <div className={styles.sectionHeading}>
                  <h2>{section.heading}</h2>
                  {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
                {section.points ? (
                  <div className={styles.feature + " " + styles.pointList}>
                    <ul>
                      {section.points.map((point) => <li key={point}><Check size={16} aria-hidden="true" /><span>{point}</span></li>)}
                    </ul>
                  </div>
                ) : null}
                {section.table ? (
                  <div className={styles.tableWrap} role="region" aria-label={section.table.caption} tabIndex={0}>
                    <table className={styles.table}>
                      <caption>{section.table.caption}</caption>
                      <thead>
                        <tr>{section.table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row[0]}>
                            {row.map((cell, index) => index === 0 ? <th key={index} scope="row">{cell}</th> : <td key={index}>{cell}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                {section.figures ? (
                  <div className={styles.figures}>
                    {section.figures.map((figure) => (
                      <figure key={figure.src} className={styles.figure}>
                        <Image src={figure.src} alt={figure.alt} width={figure.width} height={figure.height} sizes="(max-width: 760px) 100vw, 560px" />
                        <figcaption>{figure.caption}</figcaption>
                      </figure>
                    ))}
                  </div>
                ) : null}
                {section.links ? (
                  <ul className={styles.inlineLinks} aria-label={"À lire : " + section.heading}>
                    {section.links.map((link) => (
                      <li key={link.href}><Link href={link.href} className={styles.textLink}>{link.label} <ArrowUpRight size={16} aria-hidden="true" /></Link></li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
            {section.cta && guide.cta.bandTitle ? (
              <section className={styles.nextSection} aria-label={guide.cta.bandTitle}>
                <div className="marketing-container">
                  <div className={styles.nextPanel}>
                    <div>
                      <p className={styles.bandTitle}>{guide.cta.bandTitle}</p>
                      {guide.cta.bandText ? <p>{guide.cta.bandText}</p> : null}
                    </div>
                    <div className={styles.nextActions}>
                      <Link href={guide.cta.href} className={`marketing-button ${guide.cta.href === "/pro" ? "fx-pro-quote" : "marketing-button-primary"}`}>{guide.cta.label} <ArrowUpRight size={17} aria-hidden="true" /></Link>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}
          </Fragment>
        ))}
        <section className={styles.section + " " + styles.faqSection} aria-labelledby="guide-faq-title">
          <div className="marketing-container">
            <div className={styles.sectionHeading}>
              <h2 id="guide-faq-title">Questions fréquentes</h2>
            </div>
            <div className={styles.questions}>
              {guide.questions.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}<Plus size={18} aria-hidden="true" /></summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className={styles.section}>
          <div className="marketing-container">
            <div className={styles.sectionHeading}>
              <h2>Continuer la lecture</h2>
              <p>Ces pages décrivent les mêmes offres, avec le tarif ESSENTIEL affiché et PRO sur devis.</p>
            </div>
            <ul className={styles.relatedList}>
              {guide.related.map((link) => (
                <li key={link.href}><Link href={link.href} className={styles.textLink}>{link.label} <ArrowUpRight size={16} aria-hidden="true" /></Link></li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      {guide.cta.facts ? <MobileTrialBar watchId="guide-trial-cta" href={guide.cta.href} label={guide.cta.label} facts={guide.cta.facts} /> : null}
      <LandingFooter />
    </div>
  );
}
