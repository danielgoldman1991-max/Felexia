"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { checkIceFormat } from "@/lib/ice/ice-format";
import styles from "./ice-checker.module.css";

export function IceChecker() {
  const id = useId();
  const [value, setValue] = useState("");
  const result = checkIceFormat(value);

  return (
    <div className={styles.card}>
      <label className={styles.label} htmlFor={`${id}-ice`}>Numéro ICE à vérifier</label>
      <input
        id={`${id}-ice`}
        className={styles.input}
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        maxLength={40}
        placeholder="15 chiffres, espaces acceptés"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-describedby={`${id}-result`}
      />
      <div id={`${id}-result`} className={styles.result} role="status" aria-live="polite">
        {result.status === "empty" ? <p className={styles.hint}>Collez l’ICE tel qu’il figure sur le document. Rien n’est envoyé : la vérification se fait dans votre navigateur.</p> : null}
        {result.status === "invalid" ? <p className={styles.bad}><strong>Format incorrect.</strong> {result.message}</p> : null}
        {result.status === "demo" ? <p className={styles.warn}><strong>Identifiant de démonstration.</strong> 000000000000000 sert d’exemple dans les modèles : ne le recopiez pas sur une vraie facture.</p> : null}
        {result.status === "valid" ? (
          <>
            <p className={styles.good}><strong>Format correct : 15 chiffres.</strong> Voici comment il se découpe :</p>
            <dl className={styles.groups}>
              <div><dt>Entreprise</dt><dd>{result.groups.company}</dd></div>
              <div><dt>Établissement</dt><dd>{result.groups.establishment}</dd></div>
              <div><dt>Contrôle</dt><dd>{result.groups.control}</dd></div>
            </dl>
            <p className={styles.hint}>Un format correct ne prouve pas que le numéro existe : la formule des 2 caractères de contrôle n’est pas publiée. Pour confirmer un ICE, consultez <a href="https://www.ice.gov.ma" target="_blank" rel="noopener noreferrer">ice.gov.ma</a>.</p>
          </>
        ) : null}
      </div>
      {result.status === "valid" ? (
        <div className={styles.next}>
          <p>Cet ICE va sur vos factures ? Dans Felexia, il se saisit une fois et apparaît sur chaque facture PDF, pour vous et pour vos clients.</p>
          <Link className="marketing-button marketing-button-primary" href="/login?mode=register">Créer ma première facture gratuitement</Link>
        </div>
      ) : null}
    </div>
  );
}
