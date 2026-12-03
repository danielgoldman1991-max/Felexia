"use client";

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent } from "react";
import { trackPublicMarketingEvent } from "@/lib/analytics/public-analytics";
import { PRO_QUOTE_TEAM_SIZES } from "@/lib/pro-quote/validate";
import styles from "@/components/newsletter/newsletter.module.css";

type Props = { whatsappHref: string; mailtoHref: string; email: string };
type State = { kind: "idle" } | { kind: "sent" } | { kind: "error"; text: string; fallback: boolean };

/**
 * Sends the PRO quote request to /api/pro-quote. If the server cannot store it
 * (table not yet created, outage, rate limit), the previous behaviour stays
 * available: a prefilled WhatsApp message or e-mail draft.
 */
export function ProQuoteForm({ whatsappHref, mailtoHref, email }: Props) {
  const id = useId();
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [mail, setMail] = useState("");
  const [teamSize, setTeamSize] = useState("");
  const [needs, setNeeds] = useState("");
  const [fax, setFax] = useState("");
  const [wish, setWish] = useState<"demo" | "devis">("demo");
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });

  // Prefill the company when the link comes from the app (?entreprise=…).
  useEffect(() => {
    const prefill = new URLSearchParams(window.location.search).get("entreprise")?.trim();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off read of the URL after hydration (the page stays static)
    if (prefill) setCompany((current) => current || prefill.slice(0, 160));
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setState({ kind: "idle" });
    try {
      const response = await fetch("/api/pro-quote", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ fullName, company, phone, email: mail, teamSize, needs: [wish === "demo" ? "Souhaite une démonstration de PRO." : "Souhaite un devis PRO.", needs.trim()].filter(Boolean).join("\n").slice(0, 2000), fax_number: fax }),
      });
      const data = await response.json().catch(() => null) as { ok?: boolean; error?: string; fallback?: boolean } | null;
      if (response.ok && data?.ok) {
        setState({ kind: "sent" });
        trackPublicMarketingEvent("pro_quote_click");
        return;
      }
      setState({ kind: "error", text: data?.error || "L’envoi n’a pas abouti.", fallback: data?.fallback !== false });
    } catch {
      setState({ kind: "error", text: "L’envoi n’a pas abouti.", fallback: true });
    } finally {
      setPending(false);
    }
  }

  if (state.kind === "sent") {
    return (
      <div className={styles.status} role="status">
        <p><strong>Merci, votre demande est bien transmise à l’équipe Felexia.</strong></p>
        <p>Nous vous recontactons au numéro indiqué pour organiser la démonstration ou préparer votre proposition PRO. En attendant, vous pouvez{" "}
          <Link href="/login?mode=register">démarrer l’essai gratuit ESSENTIEL</Link> : vos données sont conservées à l’activation de PRO.</p>
      </div>
    );
  }

  const fallbackLinks = (
    <p className={styles.status}>
      Transmettez-nous votre demande directement :{" "}
      <a className={styles.inlineLink} href={whatsappHref} target="_blank" rel="noopener noreferrer">sur WhatsApp</a>{" "}
      ou <a className={styles.inlineLink} href={mailtoHref}>par e-mail ({email})</a>.
    </p>
  );

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <fieldset className={styles.choice}>
        <legend>Vous souhaitez</legend>
        <label><input type="radio" name="wish" value="demo" checked={wish === "demo"} onChange={() => setWish("demo")} /> Une démonstration de PRO</label>{" "}
        <label><input type="radio" name="wish" value="devis" checked={wish === "devis"} onChange={() => setWish("devis")} /> Un devis directement</label>
      </fieldset>
      <div className={`${styles.grid} ${styles.two}`}>
        <label className={styles.field} htmlFor={`${id}-name`}>Nom et prénom
          <input id={`${id}-name`} name="fullName" autoComplete="name" required value={fullName} onChange={(event) => setFullName(event.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${id}-company`}>Entreprise
          <input id={`${id}-company`} name="company" autoComplete="organization" required value={company} onChange={(event) => setCompany(event.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${id}-phone`}>Téléphone ou WhatsApp
          <input id={`${id}-phone`} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="06 00 00 00 00" required value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${id}-email`}><span>E-mail <span className={styles.optional}>(facultatif)</span></span>
          <input id={`${id}-email`} name="email" type="email" autoComplete="email" value={mail} onChange={(event) => setMail(event.target.value)} />
        </label>
        <label className={styles.field} htmlFor={`${id}-team`}><span>Taille de l’équipe <span className={styles.optional}>(facultatif)</span></span>
          <select id={`${id}-team`} name="teamSize" value={teamSize} onChange={(event) => setTeamSize(event.target.value)}>
            <option value="">—</option>
            {PRO_QUOTE_TEAM_SIZES.map((size) => <option key={size} value={size}>{size} personnes</option>)}
          </select>
        </label>
      </div>
      <label className={styles.field} htmlFor={`${id}-needs`}><span>Vos besoins <span className={styles.optional}>(facultatif)</span></span>
        <textarea id={`${id}-needs`} name="needs" rows={4} maxLength={2000} placeholder="Ex. : stock sur deux dépôts, inventaire physique, paie de 12 salariés…" value={needs} onChange={(event) => setNeeds(event.target.value)} />
      </label>
      <div className={styles.trap} aria-hidden="true">
        <label>Fax<input tabIndex={-1} autoComplete="off" value={fax} onChange={(event) => setFax(event.target.value)} /></label>
      </div>
      <p className={styles.note}>Ne joignez pas de données sensibles. Vos coordonnées servent uniquement à vous recontacter pour ce devis. <Link href="/confidentialite">Politique de confidentialité</Link></p>
      {state.kind === "error" ? <p className={styles.alert} role="alert">{state.text}</p> : null}
      {state.kind === "error" && state.fallback ? fallbackLinks : null}
      <button className={styles.submit} type="submit" disabled={pending}>{pending ? "Envoi…" : wish === "demo" ? "Demander ma démo" : "Envoyer ma demande de devis"}</button>
      {state.kind === "error" && state.fallback ? null : fallbackLinks}
    </form>
  );
}
