import Link from "next/link";
import { ResponsiveImage } from "@/components/seo/ResponsiveImage";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import { LandingLaptopInterface } from "./LandingLaptopInterface";
import { LandingZoomPreference } from "./LandingZoomPreference";
import "./landing-horizon.css";
import "./landing-calm.css";

const rows = [
  { reference: "FAC-2611-00001", client: "Atelier Nord", amount: "1 200,00", status: "Émise", tone: "done" },
  { reference: "FAC-2611-00002", client: "Client B", amount: "3 600,00", status: "Partiel", tone: "partial" },
  { reference: "FAC-2611-00003", client: "Client C", amount: "1 800,00", status: "À recevoir", tone: "open" },
];

/** Forest, desk and scroll zoom. One headline, one line, one button. */
export function LandingHero() {
  return (
    <section className="horizon-hero" aria-labelledby="hero-title">
      <div className="horizon-window">
        <div className="horizon-landscape" aria-hidden="true">
          <div className="horizon-world">
            <ResponsiveImage
              pictureClassName="horizon-picture"
              className="horizon-image"
              avif="/images/felexia-horizon-v1.avif"
              webp="/images/felexia-horizon-v1.webp"
              alt="Paysage illustratif au-dessus d’un écran Felexia, aperçu du logiciel de gestion pour PME au Maroc. Données fictives."
              width={1672}
              height={941}
              priority
            />
          </div>
          <div className="horizon-immersion" />
          <div className="horizon-laptop">
            <div className="horizon-screen">
              <LandingLaptopInterface />
            </div>
          </div>
        </div>
        <div className="horizon-shade" aria-hidden="true" />
        <div className="horizon-copy">
          <h1 id="hero-title">La facturation simple des PME marocaines</h1>
          <p className="horizon-lead">Factures avec ICE, règlements et TVA : tout au même endroit, sans Excel.</p>
          <div className="horizon-actions">
            <Link className="marketing-button marketing-button-primary" href="/login?mode=register">Essayer gratuitement</Link>
          </div>
          <LandingZoomPreference />
        </div>
        <a className="horizon-scroll-cue" href="#suite" aria-label="Défiler pour découvrir la suite">
          <span className="horizon-cue-enter">Défiler pour découvrir</span>
          <span className="horizon-cue-next" aria-hidden="true">Découvrez la suite</span>
          <svg viewBox="0 0 16 24" width="12" height="19" fill="none" aria-hidden="true"><path d="M8 1v20m-6-6 6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </a>
      </div>
    </section>
  );
}

/** First calm section after the zoom. The page already has its only h1 above. */
export function LandingInvoiceBand() {
  return (
    <section id="suite" className="calm-hero" aria-labelledby="suite-title">
      <div className="marketing-container calm-hero-grid">
        <div className="calm-hero-copy">
          <h2 id="suite-title">Vos factures, en liste</h2>
          <p className="calm-hero-lead">ICE, règlements et TVA, sans tableur.</p>
          <div className="calm-hero-actions">
            <Link className="marketing-button marketing-button-primary" href="/login?mode=register">Essayer gratuitement</Link>
            <p>{DEFAULT_TRIAL_DURATION_LABEL} d’essai · sans carte bancaire</p>
          </div>
        </div>
        <figure className="calm-shot">
          <div className="calm-sheet" aria-hidden="true">
            <div className="calm-sheet-bar"><span>Factures clients</span></div>
            <ul>
              {rows.map((row) => (
                <li key={row.reference}>
                  <span><strong>{row.reference}</strong><small>{row.client}</small></span>
                  <span className="calm-amount">{row.amount} <small>MAD</small></span>
                  <span className={`calm-status calm-status-${row.tone}`}>{row.status}</span>
                </li>
              ))}
            </ul>
          </div>
          <figcaption>Aperçu illustratif · données fictives</figcaption>
        </figure>
      </div>
    </section>
  );
}
