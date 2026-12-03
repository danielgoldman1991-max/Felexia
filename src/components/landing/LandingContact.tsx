import Link from "next/link";
import { ArrowRight, ArrowUpRight, Mail } from "lucide-react";
import { LEGAL_CONFIG } from "@/lib/legal/legal-config";
import { getPlanDefinition } from "@/lib/subscriptions/plans";
import { PRO_QUOTE_FORM_PATH, getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import styles from "./landing-contact.module.css";

export function LandingContact() {
  const email = LEGAL_CONFIG.legalEmail.trim() || "contact@felexia.pro";
  return (
    <section id="contact" aria-labelledby="conversion-contact-title" className={styles.section}>
      <div className="marketing-container">
        <div className={styles.heading} data-reveal>
          <div>
            <h2 id="conversion-contact-title">Essayer ESSENTIEL ou demander un devis PRO</h2>
          </div>
          <p className={styles.intro}>ESSENTIEL s’essaie {DEFAULT_TRIAL_DURATION_LABEL} sans carte bancaire. PRO se prépare avec vous, sur devis.</p>
        </div>

        <div className={styles.paths}>
          <article className={styles.path} data-reveal>
            <span className={styles.pathLabel}>ESSAI</span>
            <h3>ESSENTIEL, {getPlanDefinition("essentiel").monthlyPrice}{"\u00a0"}MAD{"\u00a0"}HT/mois</h3>
            <p>Factures avec ICE, règlements, journaux et déclaration de TVA, prêts dès le premier jour.</p>
            <Link href="/login?mode=register" className={styles.primary}>Essayer gratuitement <ArrowRight size={18} aria-hidden="true" /></Link>
            <span className={styles.note}>{DEFAULT_TRIAL_DURATION_LABEL} · sans carte bancaire</span>
          </article>
          <article className={styles.path} data-reveal>
            <span className={styles.pathLabel}>PRO</span>
            <h3>PRO, sur devis</h3>
            <p>Stock multi-emplacements, inventaire physique, livraisons et préparation de paie, en plus de tout ESSENTIEL.</p>
            <a href={PRO_QUOTE_FORM_PATH} className={`${styles.secondary} fx-pro-quote`}>Demander un devis PRO <ArrowRight size={18} aria-hidden="true" /></a>
            <a className={styles.whatsapp} href={getProWhatsAppHref()} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a>
          </article>
        </div>

        <div className={styles.contact} data-reveal>
          <p><Mail size={18} aria-hidden="true" /><span>Une question sur les offres ? Écrivez-nous sur WhatsApp ou par e-mail.</span></p>
          <a href={getProWhatsAppHref("Bonjour, j’ai une question sur Felexia.")} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp<ArrowUpRight size={16} aria-hidden="true" /></a>
          <a href={`mailto:${email}?subject=${encodeURIComponent("Felexia — offres ESSENTIEL et PRO")}`}>{email}<ArrowUpRight size={16} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}
