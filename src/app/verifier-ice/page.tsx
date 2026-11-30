import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { IceChecker } from "@/components/marketing/ice-checker/IceChecker";
import { JsonLd } from "@/components/seo/JsonLd";
import { createPublicMetadata, getFaqPageStructuredData } from "@/lib/seo";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import "@/components/landing/landing-story.css";
import "@/styles/landing.css";
import "@/styles/landing-motion.css";
import "./verifier-ice.css";

export const metadata = createPublicMetadata({
  title: "Vérifier un ICE Maroc : outil gratuit | Felexia",
  description: "Vérifiez gratuitement le format d’un numéro ICE marocain : 15 chiffres, découpage entreprise, établissement et contrôle. Sans compte, rien n’est envoyé.",
  path: "/verifier-ice",
});

/** Faits repris du guide /blog/ice-facture-maroc (sources : dépliant ice.gov.ma d’août 2015, CGI 2026). */
const FAQS = [
  {
    question: "Combien de chiffres compte un ICE ?",
    answer: "15. Le dépliant officiel d’août 2015 publié sur ice.gov.ma décrit 15 positions : 9 pour l’entreprise, 4 pour ses établissements et 2 caractères de contrôle.",
  },
  {
    question: "Cet outil confirme-t-il que l’ICE existe ?",
    answer: "Non. Il contrôle uniquement le format. La formule des caractères de contrôle n’est pas publiée, et l’outil n’interroge aucune base. Pour confirmer un numéro, consultez le portail ice.gov.ma.",
  },
  {
    question: "Où trouver l’ICE de mon entreprise ?",
    answer: "Sur le certificat négatif pour une personne morale, ou sur le bulletin IF/TP pour une personne physique. S’il y figure déjà, le portail ice.gov.ma indique de reprendre ce numéro.",
  },
  {
    question: "Le numéro saisi est-il enregistré ?",
    answer: "Non. La vérification se fait dans votre navigateur : le numéro n’est ni envoyé ni conservé.",
  },
] as const;

export default function VerifierIcePage() {
  return (
    <div id="top" className="landing marketing-site">
      <JsonLd id="felexia-ice-faq" data={getFaqPageStructuredData(FAQS, "/verifier-ice")} />
      <a className="marketing-skip-link" href="#main-content">Aller au contenu</a>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <section className="fx-ice" aria-labelledby="ice-title">
          <div className="marketing-container fx-ice__grid">
            <div>
              <p className="marketing-eyebrow">OUTIL GRATUIT · SANS COMPTE</p>
              <h1 id="ice-title">Vérifier le format d’un numéro ICE</h1>
              <p className="fx-ice__lead">Avant d’envoyer une facture, contrôlez en une seconde que l’ICE de votre entreprise ou de votre client a bien ses 15 chiffres, et voyez comment il se découpe.</p>
              <ul className="fx-ice__points">
                <li>15 chiffres exactement</li>
                <li>9 pour l’entreprise, 4 pour l’établissement, 2 de contrôle</li>
                <li>Rien n’est envoyé ni conservé</li>
              </ul>
              <p className="fx-ice__more">Le guide complet : <Link href="/blog/ice-facture-maroc">où trouver l’ICE et pourquoi vos clients le demandent</Link>.</p>
            </div>
            <IceChecker />
          </div>
        </section>
        <section className="fx-ice-faq" aria-labelledby="ice-faq-title">
          <div className="marketing-container">
            <h2 id="ice-faq-title" className="marketing-section-title">Questions sur l’ICE</h2>
            <div className="fx-ice-faq__list">
              {FAQS.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
        <section className="fx-close" aria-labelledby="ice-close-title">
          <div className="marketing-container">
            <div className="fx-close__panel fx-dark-zone">
              <div>
                <h2 id="ice-close-title">Vos factures avec l’ICE, sans le recopier à chaque fois</h2>
                <p>Saisissez l’ICE de votre entreprise et de vos clients une fois : Felexia le reprend sur chaque facture PDF. {DEFAULT_TRIAL_DURATION_LABEL} d’essai, sans carte bancaire.</p>
              </div>
              <div className="fx-close__actions">
                <Link href="/login?mode=register" className="marketing-button marketing-button-primary">Créer ma première facture gratuitement<ArrowRight size={17} aria-hidden="true" /></Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter />
      <LandingEffects />
    </div>
  );
}
