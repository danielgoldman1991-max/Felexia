import Link from "next/link";
import { BadgeCheck, Database, Download, MessageCircle, ShieldCheck } from "lucide-react";
import { TESTIMONIALS } from "@/lib/content/testimonials";
import { GUARANTEE_DETAIL, GUARANTEE_SHORT } from "@/lib/subscriptions/guarantee";
import { getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import "./landing-trust.css";

/** Fiche Google de Felexia Conseils (relevé du 30/11/2026 : 5,0, 16 avis). Ce ne sont pas des avis sur le logiciel. */
const CONSEILS_GOOGLE_URL = "https://www.google.com/maps/place/FELEXIA+CONSEILS+SARL+AU/@31.6608302,-8.0347941,17z/data=!3m1!4b1!4m6!3m5!1s0x82048370f5c487d:0xfa202a49c4ffcc30!8m2!3d31.6608302!4d-8.0347941!16s%2Fg%2F11p1hvs3zq";

/** Faits vérifiables uniquement (code, hébergement, décision du propriétaire). Aucun chiffre ni client inventé. */
const FACTS = [
  {
    icon: BadgeCheck,
    title: "Conçu au Maroc, avec un ancien Inspecteur Divisionnaire des Impôts",
    copy: "Les mentions ICE, IF et RC, la TVA et l’export SIMPL-TVA sont pensés à partir de la pratique fiscale marocaine.",
  },
  {
    icon: Database,
    title: "Vos données cloisonnées par entreprise",
    copy: "Base PostgreSQL Supabase en région eu-west-1, accès par compte et par rôle, communications chiffrées en transit.",
  },
  {
    icon: Download,
    title: "Vos données vous appartiennent",
    copy: "PDF de chaque facture, exports CSV et archive ZIP complète de votre entreprise, téléchargeables depuis Paramètres.",
  },
  {
    icon: MessageCircle,
    title: "Une personne vous répond",
    copy: "Sur WhatsApp ou par e-mail. Pour votre première facture, nous pouvons la créer avec vous, pas à pas.",
  },
] as const;

export function LandingTrust() {
  return (
    <section className="fx-trust" aria-labelledby="fx-trust-title">
      <div className="marketing-container">
        <p className="marketing-eyebrow">POURQUOI NOUS FAIRE CONFIANCE</p>
        <h2 id="fx-trust-title" className="marketing-section-title">Un logiciel marocain, des engagements clairs.</h2>
        <p className="fx-trust__team">Par l’équipe de Felexia Conseils, <a href={CONSEILS_GOOGLE_URL} target="_blank" rel="noopener noreferrer">notée 5,0 sur Google (16 avis)</a>.</p>
        <ul className="fx-trust__grid">
          {FACTS.map((fact) => (
            <li key={fact.title} className="fx-trust__item">
              <span className="fx-trust__icon"><fact.icon size={20} aria-hidden="true" /></span>
              <div><h3>{fact.title}</h3><p>{fact.copy}</p></div>
            </li>
          ))}
        </ul>
        <div className="fx-trust__guarantee" id="garantie">
          <ShieldCheck size={26} aria-hidden="true" />
          <div>
            <h3>{GUARANTEE_SHORT}</h3>
            <p>{GUARANTEE_DETAIL}</p>
          </div>
          <div className="fx-trust__actions">
            <Link className="marketing-button marketing-button-primary" href="/login?mode=register">Commencer l’essai gratuit</Link>
            <a className="fx-trust__link" href={getProWhatsAppHref("Bonjour, j’ai une question avant de commencer avec Felexia.")}>Poser une question sur WhatsApp</a>
          </div>
        </div>
        {TESTIMONIALS.length > 0 ? (
          <ul className="fx-trust__quotes" aria-label="Témoignages de clients">
            {TESTIMONIALS.map((item) => (
              <li key={item.name + item.company}>
                <blockquote>« {item.quote} »</blockquote>
                <p><strong>{item.name}</strong>, {item.role} · {item.company}{item.city ? `, ${item.city}` : ""}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
