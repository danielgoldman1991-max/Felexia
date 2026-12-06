import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Plus } from "lucide-react";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { NewsletterBand } from "@/components/newsletter/NewsletterForm";
import { LandingHeader } from "@/components/landing/LandingHeader";
import styles from "@/components/marketing/blog.module.css";
import { AuthorBox } from "@/components/marketing/AuthorBox";
import { InvoiceTemplateOffer } from "@/components/marketing/InvoiceTemplateOffer";
import { GuideDownloadButton } from "@/components/guides/GuideDownload";
import { JsonLd } from "@/components/seo/JsonLd";
import { BLOG_ARTICLES, blogCategoryLabel } from "@/lib/content/blog/index";
import type { BlogArticle as BlogArticleData, TextRun } from "@/lib/content/blog/types";
import { formatBlogDate, headings, leadMagnetInsertIndex, readingMinutes } from "@/lib/content/blog/text";
import { getBlogPostingStructuredData, getBreadcrumbStructuredData, getFaqPageStructuredData } from "@/lib/seo";
import "@/styles/landing.css";
import "@/components/landing/landing-conversion.css";

/** Articles read by people who may not have a company yet: point them to the group's company-creation firm. */
/** Articles ICE : encart vers l’outil gratuit /verifier-ice, placé haut dans la page (trafic ICE, audit du 30/11). */
const ICE_TOOL_SLUGS = new Set(["ice-facture-maroc", "modele-facture-maroc-ice", "if-ice-rc-tp-facture-maroc", "mentions-obligatoires-facture-maroc", "facture-auto-entrepreneur-maroc"]);
const CONSEILS_CROSS_LINK_SLUGS = new Set(["ice-facture-maroc", "facture-auto-entrepreneur-maroc", "modele-facture-maroc-ice", "mentions-obligatoires-facture-maroc"]);

function Rich({ runs }: { runs: readonly TextRun[] }) {
  return runs.map((run, index) => {
    if (typeof run === "string") return <span key={index}>{run}</span>;
    const external = run.href.startsWith("http");
    return external
      ? <a key={index} href={run.href} target="_blank" rel="noopener noreferrer">{run.label}</a>
      : <Link key={index} href={run.href}>{run.label}</Link>;
  });
}

function Toc({ article }: { article: BlogArticleData }) {
  return (
    <nav className={styles.toc} aria-label="Sommaire de l’article">
      <p>Sommaire</p>
      <ol>
        {headings(article).map((heading) => (
          <li key={heading.id} data-level={heading.level}><a href={`#${heading.id}`}>{heading.text}</a></li>
        ))}
      </ol>
    </nav>
  );
}

export function BlogArticle({ article }: { article: BlogArticleData }) {
  const minutes = readingMinutes(article);
  const magnetAt = leadMagnetInsertIndex(article.blocks);
  return (
    <div id="top" className={"landing marketing-site " + styles.page}>
      <JsonLd id="felexia-article" data={getBlogPostingStructuredData(article)} />
      <JsonLd id="felexia-article-faq" data={getFaqPageStructuredData(article.questions, article.path)} />
      <JsonLd id="felexia-article-breadcrumb" data={getBreadcrumbStructuredData([{ name: "Accueil", path: "/" }, { name: "Articles", path: "/blog" }, { name: article.h1, path: article.path }])} />
      <LandingEffects />
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <header className={styles.hero + " " + styles.articleHero}>
          <div className="marketing-container">
            <nav className={styles.breadcrumb} aria-label="Fil d’Ariane">
              <ol>
                <li><Link href="/">Accueil</Link></li>
                <li aria-hidden="true">/</li>
                <li><Link href="/blog">Articles</Link></li>
                <li aria-hidden="true">/</li>
                <li><span aria-current="page">{article.h1}</span></li>
              </ol>
            </nav>
            <p className={styles.categoryRow}><Link href={`/blog?categorie=${article.category}`} className={styles.pill}>{blogCategoryLabel(article.category)}</Link></p>
            <h1 className={styles.title + " " + styles.articleTitle}>{article.h1}</h1>
            <ul className={styles.meta}>
              <li>Par {article.author}</li>
              <li>Publié le <time dateTime={article.publishedAt}>{formatBlogDate(article.publishedAt)}</time></li>
              <li>Mis à jour le <time dateTime={article.updatedAt}>{formatBlogDate(article.updatedAt)}</time></li>
              <li>{minutes} min de lecture</li>
            </ul>
            <AuthorBox />
            <figure className={styles.cover + " " + styles.media}>
              <picture>
                <source srcSet={article.cover.avif} type="image/avif" />
                <source srcSet={article.cover.webp} type="image/webp" />
                <img src={article.cover.webp} width={article.cover.width} height={article.cover.height} alt={article.cover.alt} fetchPriority="high" decoding="async" />
              </picture>
            </figure>
            <details className={styles.tocMobile}>
              <summary>Sommaire <Plus size={16} aria-hidden="true" /></summary>
              <Toc article={article} />
            </details>
          </div>
        </header>
        <div className="marketing-container">
          <div className={styles.layout}>
            <article className={styles.prose} data-reading-body>
              <section className={styles.essentials} aria-labelledby="essentiel-titre">
                <h2 id="essentiel-titre">L’essentiel</h2>
                <ul>
                  {article.essentials.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </section>
              <p><Rich runs={article.introduction} /></p>
              {ICE_TOOL_SLUGS.has(article.slug) ? (
                <aside className={styles.callout + " " + styles.calloutNote} aria-labelledby="outil-ice-titre">
                  <h3 id="outil-ice-titre">Vérifiez un ICE en une seconde</h3>
                  <p>
                    Collez le numéro : l’outil gratuit contrôle les 15 chiffres et montre le découpage entreprise, établissement, contrôle. Sans compte.{" "}
                    <Link href="/verifier-ice">Vérifier un ICE</Link>{" · "}<Link href="/login?mode=register">Créer ma première facture avec ICE</Link>
                  </p>
                </aside>
              ) : null}
              {article.blocks.map((block, index) => {
                const offer = index === magnetAt ? <InvoiceTemplateOffer /> : null;
                let body: ReactNode;
                if (block.type === "h2") body = <h2 id={block.id}>{block.text}</h2>;
                else if (block.type === "h3") body = <h3 id={block.id}>{block.text}</h3>;
                else if (block.type === "p") body = <p><Rich runs={block.runs} /></p>;
                else if (block.type === "ul") {
                  body = (
                    <ul>
                      {block.items.map((item, itemIndex) => <li key={itemIndex}><Rich runs={item} /></li>)}
                    </ul>
                  );
                } else if (block.type === "table") {
                  body = (
                    <div className={styles.tableWrap} role="region" aria-label={block.caption} tabIndex={0}>
                      <table>
                        <caption>{block.caption}</caption>
                        <thead>
                          <tr>{block.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
                        </thead>
                        <tbody>
                          {block.rows.map((row) => (
                            <tr key={row.join("|")}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                } else if (block.type === "checklist") {
                  body = (
                    <section className={styles.checklist} aria-label={block.title}>
                      <h3>{block.title}</h3>
                      <ul>
                        {block.items.map((item) => <li key={item}><Check size={16} aria-hidden="true" /><span>{item}</span></li>)}
                      </ul>
                    </section>
                  );
                } else if (block.type === "figure") {
                  body = (
                    <figure className={styles.figure}>
                      <img src={block.src} width={block.width} height={block.height} alt={block.alt} loading="lazy" decoding="async" />
                      <figcaption>{block.caption}</figcaption>
                    </figure>
                  );
                } else if (block.type === "example") {
                  body = (
                    <section className={styles.example} aria-label={block.title}>
                      <p className={styles.exampleKicker}>{block.kicker}</p>
                      <h3>{block.title}</h3>
                      <p className={styles.exampleNote}>{block.note}</p>
                      <dl>
                        {block.rows.map((row) => (
                          <div key={row.label}>
                            <dt>{row.label}</dt>
                            <dd>{row.value}<br /><small>{row.annotation}</small></dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  );
                } else {
                  const tone = block.tone === "accountant" ? styles.calloutAccountant : block.tone === "product" ? styles.calloutProduct : styles.calloutNote;
                  body = (
                    <aside className={styles.callout + " " + tone}>
                      <h3>{block.title}</h3>
                      {block.paragraphs?.map((paragraph, paragraphIndex) => <p key={paragraphIndex}><Rich runs={paragraph} /></p>)}
                      {block.items ? <ul>{block.items.map((item) => <li key={item}>{item}</li>)}</ul> : null}
                    </aside>
                  );
                }
                return <Fragment key={block.type === "h2" || block.type === "h3" ? block.id : index}>{offer}{body}</Fragment>;
              })}
              {magnetAt >= article.blocks.length ? <InvoiceTemplateOffer /> : null}
              <section className={styles.faq} aria-labelledby="faq-titre">
                <h2 id="faq-titre">Questions fréquentes</h2>
                <div className={styles.questions}>
                  {article.questions.map((item) => (
                    <details key={item.question}>
                      <summary>{item.question} <Plus size={16} aria-hidden="true" /></summary>
                      <p>{item.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
              <section className={styles.sources} aria-labelledby="sources-titre">
                <h2 id="sources-titre">Sources</h2>
                <ol>
                  {article.sources.map((source) => (
                    <li key={source.href}>
                      {source.href.startsWith("http")
                        ? <a href={source.href} target="_blank" rel="noopener noreferrer">{source.label}</a>
                        : <Link href={source.href}>{source.label}</Link>}
                      <small>Consulté le {source.consulted}</small>
                    </li>
                  ))}
                </ol>
              </section>
              <section className={styles.related} aria-labelledby="suite-titre">
                <h2 id="suite-titre">Pour aller plus loin</h2>
                <ul className={styles.relatedGrid}>
                  {article.related.map((link) => {
                    const relatedArticle = BLOG_ARTICLES.find((item) => item.path === link.href);
                    return (
                      <li key={link.href}>
                        <Link href={link.href} className={styles.relatedCard}>
                          {relatedArticle ? <span className={styles.pill}>{blogCategoryLabel(relatedArticle.category)}</span> : null}
                          <h3>{link.label}</h3>
                          {relatedArticle ? <p>{formatBlogDate(relatedArticle.publishedAt)} · {readingMinutes(relatedArticle)} min de lecture</p> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <aside className={styles.cta} aria-labelledby="article-cta-title">
                <div>
                  <h2 id="article-cta-title">{article.cta.label}</h2>
                  <p>{article.cta.note}</p>
                </div>
                <Link href={article.cta.href} className="marketing-button marketing-button-primary">{article.cta.label} <ArrowUpRight size={16} aria-hidden="true" /></Link>
              </aside>
              {CONSEILS_CROSS_LINK_SLUGS.has(article.slug) ? (
                <aside className={styles.callout + " " + styles.calloutNote} aria-labelledby="conseils-titre">
                  <h3 id="conseils-titre">Vous n’avez pas encore de société, ni d’ICE ?</h3>
                  <p>
                    Felexia Conseils, cabinet de conseil juridique, social et fiscal à Marrakech, accompagne la création de votre société et sa domiciliation, au Maroc ou depuis l’étranger.{" "}
                    <a href="https://www.felexiaconseils.com/fr/?utm_source=felexia.pro&utm_medium=referral&utm_campaign=blog" target="_blank" rel="noopener">Découvrir Felexia Conseils<span className="sr-only"> (nouvel onglet)</span></a>
                  </p>
                </aside>
              ) : null}
              {article.guideSlug ? (
                <aside className={styles.guidePdf} aria-labelledby="tutoriel-pdf-titre">
                  <h2 id="tutoriel-pdf-titre">Tutoriel PDF</h2>
                  <p>Le même parcours est repris dans un PDF. Le formulaire demande votre e-mail, puis un lien signé sert le fichier depuis l’espace privé. Le dépôt sur le portail SIMPL reste le vôtre.</p>
                  <GuideDownloadButton slug={article.guideSlug} className="marketing-button marketing-button-primary">Télécharger le tutoriel</GuideDownloadButton>
                </aside>
              ) : null}
              <p className={styles.disclaimer}>{article.disclaimer}</p>
            </article>
            <div className={styles.tocDesktop}><Toc article={article} /></div>
          </div>
        </div>
        <div className="marketing-container">
          <NewsletterBand source="blog" title="Recevoir les prochains guides" text="Un e-mail lorsque nous publions un article utile pour votre gestion. Vous pouvez vous désinscrire à tout moment." />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
