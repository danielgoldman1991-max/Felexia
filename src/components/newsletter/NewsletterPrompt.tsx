"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ANALYTICS_CHOICE_KEY, parseAnalyticsChoice, validMeasurementId } from "@/lib/analytics/public-analytics";
import { isPublicSitePath } from "@/lib/public-site";
import { NEWSLETTER_PROMPT_KEY, promptHidden, promptRecord } from "@/lib/newsletter/prompt-storage";
import { NewsletterForm } from "./NewsletterForm";
import styles from "./newsletter.module.css";

function analyticsBlocking(): boolean {
  if (!validMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID)) return false;
  try {
    return parseAnalyticsChoice(localStorage.getItem(ANALYTICS_CHOICE_KEY), Date.now()) === null;
  } catch {
    return true;
  }
}

function footerNewsletterVisible(): boolean {
  const form = document.querySelector("footer form");
  if (!form) return false;
  const box = form.getBoundingClientRect();
  return box.top < window.innerHeight - 40 && box.bottom > 80;
}

/* The prompt never interrupts reading: it waits for the end of the article
   (or the last part of the page when there is no article body). */
function readingFinished(progress: number): boolean {
  const article = document.querySelector("article[data-reading-body]");
  if (article) return article.getBoundingClientRect().bottom <= window.innerHeight;
  return progress >= 0.85;
}

function rememberDismissal() {
  try {
    localStorage.setItem(NEWSLETTER_PROMPT_KEY, JSON.stringify(promptRecord(Date.now())));
  } catch {
    /* Private mode can reject storage. The prompt simply will not persist. */
  }
}

let audienceRequest: Promise<boolean> | null = null;

function visitorIsSignedIn(): Promise<boolean> {
  audienceRequest ??= fetch("/api/newsletter/audience", { headers: { accept: "application/json" } })
    .then((response) => response.json())
    .then((data: { signedIn?: boolean }) => Boolean(data?.signedIn))
    .catch(() => false);
  return audienceRequest;
}

export function NewsletterPrompt() {
  const pathname = usePathname();
  const promptPage = Boolean(pathname && pathname !== "/" && isPublicSitePath(pathname));
  const [open, setOpen] = useState(false);
  // Sur mobile, l’invitation s’ouvre repliée (titre + bouton) pour rester sous 25 % de l’écran.
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!promptPage) return;
    let cancelled = false;
    let shown = false;
    const progress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      if (scrollable <= 80) return 0;
      return window.scrollY / scrollable;
    };
    const canShow = async () => {
      if (cancelled || shown) return;
      try {
        if (promptHidden(localStorage.getItem(NEWSLETTER_PROMPT_KEY), Date.now())) { shown = true; return; }
      } catch {
        return;
      }
      if (document.documentElement.dataset.guideDialogOpen === "true" || analyticsBlocking() || footerNewsletterVisible()) return;
      if (!readingFinished(progress())) return;
      const signedIn = await visitorIsSignedIn();
      if (cancelled || signedIn) { shown = true; return; }
      if (document.documentElement.dataset.guideDialogOpen === "true" || analyticsBlocking() || footerNewsletterVisible()) return;
      shown = true;
      setOpen(true);
    };
    const onScroll = () => {
      if (footerNewsletterVisible()) { setOpen(false); shown = true; return; }
      if (readingFinished(progress())) void canShow();
    };
    const onJoined = (event: Event) => {
      rememberDismissal();
      shown = true;
      const source = (event as CustomEvent<{ source?: string }>).detail?.source;
      if (source !== "popup") setOpen(false);
    };
    const retry = window.setInterval(() => { void canShow(); }, 5_000);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("felexia:newsletter-joined", onJoined);
    onScroll();
    return () => {
      cancelled = true;
      window.clearInterval(retry);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("felexia:newsletter-joined", onJoined);
    };
  }, [promptPage, pathname]);

  if (!promptPage || !open) return null;

  return (
    <aside className={styles.prompt} data-expanded={expanded ? "true" : "false"} role="region" aria-label="Inscription à la lettre d’information">
      <div className={styles.promptHeader}>
        <div>
          <h2>Les actualités Felexia</h2>
          <p>Un e-mail lorsque nous publions un guide utile. Pas de relance déguisée.</p>
        </div>
        <button type="button" className={styles.close} aria-label="Fermer" onClick={() => { rememberDismissal(); setOpen(false); }}>×</button>
      </div>
      <button type="button" className={styles.expand} aria-expanded={expanded} onClick={() => setExpanded(true)}>M’inscrire</button>
      <div className={styles.promptBody}>
        <NewsletterForm source="popup" compact />
      </div>
    </aside>
  );
}
