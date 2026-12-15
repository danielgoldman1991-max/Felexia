import Link from "next/link";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import "./landing-calm.css";

const rows = [
  { reference: "FAC-2611-00001", client: "Atelier Nord", amount: "1 200,00", status: "Émise", tone: "done" },
  { reference: "FAC-2611-00002", client: "Client B", amount: "3 600,00", status: "Partiel", tone: "partial" },
  { reference: "FAC-2611-00003", client: "Client C", amount: "1 800,00", status: "À recevoir", tone: "open" },
];

export function LandingHero() {
  return (
    <section className="calm-hero" aria-labelledby="hero-title">
      <div className="marketing-container calm-hero-grid">
        <div className="calm-hero-copy">
          <h1 id="hero-title">La facturation simple des PME marocaines</h1>
          <p className="calm-hero-lead">Factures avec ICE, règlements et TVA : tout au même endroit, sans Excel.</p>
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
