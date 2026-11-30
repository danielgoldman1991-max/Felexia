import { Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { ESSENTIEL_MONTHLY_LABEL, OFFER_COMPARISON, type OfferCell } from "@/lib/content/offer-comparison";
import "./offer-pricing.css";

function Cell({ value }: { value: OfferCell }) {
  if (typeof value === "string") return <span className="fx-compare__value">{value}</span>;
  return value
    ? <><Check className="fx-compare__yes" size={18} aria-hidden="true" /><span className="fx-sr-only">Inclus</span></>
    : <><Minus className="fx-compare__no" size={18} aria-hidden="true" /><span className="fx-sr-only">Non inclus</span></>;
}

/** ESSENTIEL / PRO table. `highlight` tints the column of the page the visitor is on. */
export function OfferComparison({ id, title, intro, highlight, children }: {
  id: string;
  title: string;
  intro?: string;
  highlight?: "essentiel" | "pro";
  children?: ReactNode;
}) {
  return (
    <section className="fx-compare" aria-labelledby={id}>
      <div className="marketing-container">
        <div className="fx-compare__head">
          <h2 id={id}>{title}</h2>
          {intro ? <p>{intro}</p> : null}
        </div>
        <table className="fx-compare__table" data-highlight={highlight}>
          <caption className="fx-sr-only">Fonctions incluses dans ESSENTIEL et dans PRO</caption>
          <thead>
            <tr>
              <th scope="col"><span className="fx-sr-only">Fonction</span></th>
              <th scope="col" className="fx-compare__plan" data-plan="essentiel">ESSENTIEL<span>{ESSENTIEL_MONTHLY_LABEL}</span></th>
              <th scope="col" className="fx-compare__plan" data-plan="pro">PRO<span>Sur devis</span></th>
            </tr>
          </thead>
          {OFFER_COMPARISON.map((group) => (
            <tbody key={group.title}>
              <tr className="fx-compare__group"><th scope="colgroup" colSpan={3}>{group.title}</th></tr>
              {group.rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td data-plan="essentiel"><Cell value={row.essentiel} /></td>
                  <td data-plan="pro"><Cell value={row.pro} /></td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {children}
      </div>
    </section>
  );
}
