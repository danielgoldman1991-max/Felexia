import { Download, MessageCircle, ShieldCheck, Star } from "lucide-react";
import { GUARANTEE_SHORT } from "@/lib/subscriptions/guarantee";
import { getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import "./landing-trust.css";

/** Fiche Google de Felexia Conseils (relevé du 30/11/2026 : 5,0, 16 avis). Ce ne sont pas des avis sur le logiciel. */
const CONSEILS_GOOGLE_URL = "https://www.google.com/maps/place/FELEXIA+CONSEILS+SARL+AU/@31.6608302,-8.0347941,17z/data=!3m1!4b1!4m6!3m5!1s0x82048370f5c487d:0xfa202a49c4ffcc30!8m2!3d31.6608302!4d-8.0347941!16s%2Fg%2F11p1hvs3zq";

const FACTS = [
  {
    icon: Star,
    title: "5,0 sur Google",
    copy: <a href={CONSEILS_GOOGLE_URL} target="_blank" rel="noopener noreferrer">16 avis pour Felexia Conseils</a>,
  },
  {
    icon: ShieldCheck,
    title: GUARANTEE_SHORT,
    copy: "Après le premier paiement, sur demande.",
  },
  {
    icon: MessageCircle,
    title: "Une personne vous répond",
    copy: <a href={getProWhatsAppHref("Bonjour, j’ai une question avant de commencer avec Felexia.")} target="_blank" rel="noopener noreferrer">WhatsApp ou e-mail</a>,
  },
  {
    icon: Download,
    title: "Vos données s’exportent",
    copy: "PDF, CSV et archive ZIP, depuis Paramètres.",
  },
];

export function LandingTrust() {
  return (
    <section className="fx-trust" aria-labelledby="fx-trust-title">
      <div className="marketing-container">
        <h2 id="fx-trust-title" className="marketing-section-title">Confiance</h2>
        <ul className="fx-trust__grid">
          {FACTS.map((fact) => (
            <li key={fact.title} className="fx-trust__item" id={fact.title === GUARANTEE_SHORT ? "garantie" : undefined}>
              <span className="fx-trust__icon"><fact.icon size={20} aria-hidden="true" /></span>
              <div><h3>{fact.title}</h3><p>{fact.copy}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
