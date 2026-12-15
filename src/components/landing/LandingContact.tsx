import Link from "next/link";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";

export function LandingContact() {
  return (
    <section id="contact" className="calm-close" aria-labelledby="close-title">
      <div className="marketing-container">
        <h2 id="close-title">Essayez avec vos factures</h2>
        <p>L’essai ouvre l’offre Essentiel. PRO reste sur devis.</p>
        <Link className="marketing-button marketing-button-primary" href="/login?mode=register">Essayer gratuitement</Link>
        <p className="calm-close-note">{DEFAULT_TRIAL_DURATION_LABEL} · sans carte bancaire</p>
        <p><Link className="calm-close-quiet" href="/pro">ERP PRO, sur devis</Link></p>
      </div>
    </section>
  );
}
