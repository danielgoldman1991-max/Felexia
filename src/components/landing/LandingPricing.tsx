"use client";

import { ArrowRight, Check, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ProGuideCta } from "@/components/marketing/ProGuideCta";
import { SUBSCRIPTION_PLANS } from "@/lib/subscriptions/plans";
import { filterPubliclyAvailablePlans, isPlanQuoteOnly } from "@/lib/subscriptions/commercial-offers";
import { LEGAL_CONFIG } from "@/lib/legal/legal-config";
import { PRO_QUOTE_FORM_PATH, getProWhatsAppHref } from "@/lib/subscriptions/quote-contact";
import { DEFAULT_TRIAL_DURATION_LABEL } from "@/lib/subscriptions/trial-config";
import { GUARANTEE_SHORT } from "@/lib/subscriptions/guarantee";
import { ESSENTIEL_ANNUAL_OFFER_ACTIVE } from "@/lib/subscriptions/annual-offer";
import "./offer-pricing.css";

const formatPrice = (value: number) => value.toLocaleString("fr-FR").replace(/\s/g, "\u00a0");
const essentialFeatures = [
  "Factures, avoirs et règlements, PDF avec votre logo et votre ICE",
  "Factures et avoirs fournisseurs, reste à payer",
  "Banque et caisse : comptes, mouvements, soldes",
  "Journaux de vente, d’achat, de banque et de caisse",
  "Déclaration de TVA et export XML SIMPL-TVA",
  "Factures PDF/XML et archivage, prêt pour la facture électronique",
];
const proFeatures = [
  "Prospects, commandes clients, livraisons et retours",
  "Bons de livraison et retours clients",
  "Commandes fournisseurs et réceptions",
  "Stock par emplacement et mouvements",
  "Plan comptable, grand livre et balance",
  "Rapprochement bancaire et prévisions de trésorerie",
  "Fiches salariés, contrats et préparation de paie CNSS",
  "Gestion documentaire et tableaux de bord",
];
const homeEssentialFeatures = [
  "Factures et avoirs PDF, avec votre logo et votre ICE",
  "Règlements clients et fournisseurs",
  "Journaux de vente, d’achat, de banque et de caisse",
  "Déclaration de TVA et export XML SIMPL-TVA",
  "PDF, XML et archivage des factures",
];
const homeProFeatures = [
  "Stock par emplacement et mouvements",
  "Inventaire physique",
  "Commandes, livraisons et réceptions",
  "Plan comptable, grand livre et balance",
  "Préparation de paie CNSS",
];

/**
 * Offer cards, shared by the homepage (#pricing) and /pricing (`standalone`, where the title is the H1).
 * PRO never shows an amount: it is quote-only. The ESSENTIEL toggle only changes the displayed cadence.
 */
export function LandingPricing({ standalone = false, trialLabel }: { standalone?: boolean; trialLabel?: string }) {
  const [yearly, setYearly] = useState(false);
  const plans = [...filterPubliclyAvailablePlans(SUBSCRIPTION_PLANS)].sort((a, b) => a.sortOrder - b.sortOrder);
  const Heading = standalone ? "h1" : "h2";
  const PlanHeading = standalone ? "h2" : "h3";
  const essentialPlan = plans.find((plan) => !isPlanQuoteOnly(plan.code)) ?? plans[0];

  return (
    <section id="pricing" aria-labelledby="conversion-pricing-title" className={"fx-offers" + (standalone ? " fx-offers--page" : "")}>
      <div className="marketing-container">
        <div className="fx-offers__head">
          <Heading id="conversion-pricing-title" className="fx-offers__title">{standalone ? "Tarifs du logiciel de facturation au Maroc" : `ESSENTIEL à ${formatPrice(essentialPlan.monthlyPrice)}\u00a0MAD\u00a0HT/mois, PRO sur devis`}</Heading>
          <p className="fx-offers__lead">{standalone ? "ESSENTIEL pour facturer, encaisser et déclarer la TVA. PRO ajoute le stock multi-emplacements, l’inventaire physique, la préparation de paie et les tableaux de bord." : "ESSENTIEL pour facturer et déclarer la TVA. PRO ajoute le stock et la paie, sur devis."}</p>
        </div>
        <div className="fx-offers__grid">
          {plans.map((plan) => {
            const isPro = isPlanQuoteOnly(plan.code);
            const features = standalone ? (isPro ? proFeatures : essentialFeatures) : (isPro ? homeProFeatures : homeEssentialFeatures);
            const headingId = `conversion-plan-${plan.code}`;
            return (
              <article key={plan.code} className={"fx-plan" + (isPro ? " fx-plan--pro" : " fx-plan--main")} aria-labelledby={headingId}>
                <div className="fx-plan__top">
                  <PlanHeading id={headingId} className="fx-plan__name">{isPro ? "PRO" : "ESSENTIEL"}</PlanHeading>
                  <span className="fx-plan__tag">{isPro ? `Jusqu’à ${plan.limits.users} utilisateurs` : `Essai ${DEFAULT_TRIAL_DURATION_LABEL} sans carte`}</span>
                </div>
                <p className="fx-plan__for">{isPro ? "Pour les PME qui gèrent le stock, une équipe ou plusieurs utilisateurs." : "Pour facturer, suivre les règlements et préparer la TVA."}</p>
                {isPro ? null : (
                  <div className="fx-plan__cycle" data-yearly={yearly} role="group" aria-label="Période de facturation ESSENTIEL">
                    <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>Mensuel</button>
                    <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>Annuel{ESSENTIEL_ANNUAL_OFFER_ACTIVE ? " · 2 mois offerts" : ""}</button>
                  </div>
                )}
                <p className="fx-plan__price" aria-live="polite" aria-atomic="true">
                  {isPro ? <strong>Sur devis</strong> : <><strong>{formatPrice(yearly ? plan.yearlyPrice : plan.monthlyPrice)}</strong><span> MAD HT/{yearly ? "an" : "mois"}</span></>}
                </p>
                <p className="fx-plan__price-note">
                  {isPro ? "Proposition selon vos métiers et le nombre d’utilisateurs." : yearly ? (ESSENTIEL_ANNUAL_OFFER_ACTIVE ? `Payé en une fois : 2 mois offerts au lieu de 12 × ${formatPrice(plan.monthlyPrice)}.` : `Payé en une fois : 12 × ${formatPrice(plan.monthlyPrice)}, sans remise.`) : (ESSENTIEL_ANNUAL_OFFER_ACTIVE ? `Ou ${formatPrice(plan.yearlyPrice)} MAD HT par an : 2 mois offerts.` : `Ou ${formatPrice(plan.yearlyPrice)} MAD HT par an, payé en une fois.`)}
                </p>
                <Link
                  id={!isPro && standalone ? "pricing-trial-cta" : undefined}
                  href={isPro ? PRO_QUOTE_FORM_PATH : "/login?mode=register"}
                  className={"marketing-button fx-plan__cta " + (isPro ? "fx-pro-quote" : "marketing-button-primary")}
                >
                  {isPro ? "Demander un devis PRO" : (trialLabel ?? `Essai gratuit ${DEFAULT_TRIAL_DURATION_LABEL}`)}{trialLabel ? null : <ArrowRight size={17} aria-hidden="true" />}
                </Link>
                {isPro
                  ? <a className="fx-plan__secondary" href={getProWhatsAppHref()}><MessageCircle size={16} aria-hidden="true" />Demander sur WhatsApp</a>
                  : <><p className="fx-plan__reassure">Sans carte bancaire. 1 entreprise, {plan.limits.users} utilisateurs.</p><p className="fx-plan__guarantee">{GUARANTEE_SHORT} après votre premier paiement.</p></>}
                <p className="fx-plan__list-title">{isPro ? "Tout ESSENTIEL, plus :" : "Inclus"}</p>
                <ul className="fx-plan__list">{features.map((feature) => <li key={feature}><Check size={16} aria-hidden="true" /><span>{feature}</span></li>)}</ul>
                <p className="fx-plan__limits">{plan.limits.commercialDocumentsPerMonth === null ? "Documents commerciaux sans plafond mensuel" : `${formatPrice(plan.limits.commercialDocumentsPerMonth)} documents commerciaux par mois`} · {formatPrice(plan.limits.storageMb / 1024)}{"\u00a0"}Go de stockage</p>
              </article>
            );
          })}
        </div>
        <p className="fx-offers__help">Vous hésitez entre les deux ? <a href={getProWhatsAppHref("Bonjour, j’hésite entre ESSENTIEL et PRO pour mon entreprise.")}>Posez la question sur WhatsApp</a> ou écrivez à <a href={"mailto:" + LEGAL_CONFIG.supportEmail}>{LEGAL_CONFIG.supportEmail}</a>.</p>
        {standalone ? <ProGuideCta /> : null}
      </div>
    </section>
  );
}
