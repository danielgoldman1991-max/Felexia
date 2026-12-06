"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { trackPublicMarketingEvent } from "@/lib/analytics/public-analytics";
import { normalizeEmail } from "@/lib/newsletter/validate";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import styles from "./invoice-template.module.css";

const XLSX = "/modeles/modele-facture-maroc.xlsx";
const PDF = "/modeles/modele-facture-maroc.pdf";

export function InvoiceTemplateOffer() {
  const titleId = useId();
  const errorId = useId();
  const noteId = useId();
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [email, setEmail] = useState("");
  const [fax, setFax] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) statusRef.current?.focus();
  }, [ready]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    const normalized = normalizeEmail(email);
    if (!normalized) {
      setError("Indiquez une adresse e-mail valide.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/newsletter/modele-facture", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: normalized, fax_number: fax }),
      });
      const data = await response.json().catch(() => null) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) {
        setError(data?.error || "L’enregistrement n’a pas abouti. Réessayez dans un instant.");
        return;
      }
      trackPublicMarketingEvent("guide_download");
      setReady(true);
    } catch {
      setError("L’enregistrement n’a pas abouti. Réessayez dans un instant.");
    } finally {
      setPending(false);
    }
  }

  return (
    <aside className={styles.card} data-felexia-lead aria-labelledby={titleId}>
      <p id={titleId} className={styles.title}>Modèle de facture Maroc</p>
      {ready ? (
        <div className={styles.ready}>
          <p ref={statusRef} className={styles.status} tabIndex={-1} role="status">Le modèle est prêt. Les deux fichiers restent sur cette page.</p>
          <a className={styles.download} href={XLSX} download="modele-facture-maroc.xlsx">Télécharger l’Excel</a>
          <a className={styles.download} href={PDF} download="modele-facture-maroc.pdf">Télécharger le PDF</a>
          <Link className={styles.trial} href="/login?mode=register">Essai {DEFAULT_TRIAL_DURATION_LABEL} sans carte</Link>
        </div>
      ) : (
        <>
          <p className={styles.lead} id={noteId}>Excel avec formules HT, TVA et TTC, et un PDF vierge à imprimer. Exemple fictif.</p>
          <form className={styles.form} onSubmit={onSubmit} noValidate aria-busy={pending}>
            <label className={styles.field} htmlFor={`${titleId}-email`}>E-mail
              <input
                id={`${titleId}-email`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${noteId} ${errorId}` : noteId}
                onChange={(event) => { setEmail(event.target.value); if (error) setError(""); }}
              />
            </label>
            <div className={styles.trap} aria-hidden="true">
              <label>Fax<input tabIndex={-1} autoComplete="off" name="fax_number" value={fax} onChange={(event) => setFax(event.target.value)} /></label>
            </div>
            {error ? <p id={errorId} className={styles.alert} role="alert">{error}</p> : null}
            <button className={styles.submit} type="submit" disabled={pending}>{pending ? "Enregistrement…" : "Recevoir le modèle"}</button>
            <p className={styles.note}>Votre adresse est enregistrée pour ce téléchargement. Aucun message n’est envoyé. <Link href="/confidentialite">Politique de confidentialité</Link></p>
          </form>
        </>
      )}
    </aside>
  );
}
