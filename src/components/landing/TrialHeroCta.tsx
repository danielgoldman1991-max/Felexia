import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import styles from "./product-offer-page.module.css";

/** Hero trial button with the price and card-free condition right next to it (first mobile screen). */
export function TrialHeroCta({ id, href, label, facts, note }: { id: string; href: string; label: string; facts: string; note?: string }) {
  return (
    <div className={styles.trialCta}>
      <Link id={id} href={href} className="marketing-button marketing-button-primary" aria-describedby={id + "-facts"}>{label} <ArrowUpRight size={17} aria-hidden="true" /></Link>
      <p id={id + "-facts"} className={styles.trialFacts}>{facts}</p>
      {note ? <p className={styles.ctaNote}>{note}</p> : null}
    </div>
  );
}
