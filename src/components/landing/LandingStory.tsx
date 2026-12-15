import { Plus } from "lucide-react";
import { HOME_FAQS } from "@/lib/content/public-faq";
import styles from "./landing-story.module.css";

const localDetails = [
  { mark: "MAD", title: "Dirhams", copy: "Factures et règlements en dirhams." },
  { mark: "TVA", title: "TVA et SIMPL", copy: "Vous préparez le fichier, puis vous le déposez." },
  { mark: "ICE", title: "ICE, IF et RC", copy: "Sur la facture, quand vous les avez renseignés." },
];

export function LandingLocalContext() {
  return (
    <section id="why" className={styles.local} aria-labelledby="story-context-title">
      <div className={`marketing-container ${styles.localGrid}`}>
        <div className={styles.localIntro}>
          <h2 id="story-context-title" className="marketing-section-title">Pensé pour le Maroc</h2>
        </div>
        <div className={styles.localDetails}>
          {localDetails.map((item) => (
            <div className={styles.localRow} key={item.mark}>
              <span className={styles.localMark} aria-hidden="true">{item.mark}</span>
              <div><h3>{item.title}</h3><p>{item.copy}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function LandingStory() {
  return (
    <section id="resources" className={styles.faq} aria-labelledby="story-faq-title">
      <div className={`marketing-container ${styles.faqGrid}`}>
        <div className={styles.faqIntro}>
          <h2 id="story-faq-title" className="marketing-section-title">Questions fréquentes</h2>
        </div>
        <div className={styles.faqList}>
          {HOME_FAQS.map((item) => (
            <details key={item.question} className={styles.faqItem}>
              <summary>{item.question}<Plus className={styles.faqPlus} size={18} aria-hidden="true" /></summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
