"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight, FilePlus2, ShoppingCart, UserPlus } from "lucide-react";
import { trackOnboardingEvent } from "@/lib/onboarding-events-client";

const choices = [
  {
    label: "Ma première facture",
    description: "Facturez un client en quelques lignes.",
    href: "/facturation/factures/new",
    icon: FilePlus2,
    primary: true,
    event: "welcome_click_invoice",
  },
  {
    label: "Ajouter un client",
    description: "Son nom suffit pour commencer. Les autres informations sont facultatives.",
    href: "/tiers/new?type=customer",
    icon: UserPlus,
    primary: false,
    event: "welcome_click_customer",
  },
  {
    label: "Saisir une facture d’achat",
    description: "Enregistrez une facture reçue d’un fournisseur.",
    href: "/achats/factures/new",
    icon: ShoppingCart,
    primary: false,
    event: "welcome_click_purchase",
  },
] as const;

/** First-login screen for ESSENTIEL companies that have not saved any document yet. */
export function FirstStepsWelcome({ firstName, organizationName }: { firstName?: string; organizationName: string }) {
  useEffect(() => { trackOnboardingEvent("welcome_shown"); }, []);

  return (
    <section aria-labelledby="first-steps-title" className="mx-auto w-full max-w-4xl space-y-6 py-2">
      <header className="text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">{organizationName}</p>
        <h1 id="first-steps-title" className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-[var(--foreground)] md:text-[2rem]">
          Bienvenue{firstName ? ` ${firstName}` : ""} ! Par quoi voulez-vous commencer ?
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">Choisissez une action. Vous pourrez faire les autres ensuite.</p>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        {choices.map(({ label, description, href, icon: Icon, primary, event }) => (
          <Link
            key={href}
            href={href}
            onClick={() => trackOnboardingEvent(event)}
            className={`group flex min-h-44 flex-col rounded-[var(--radius-lg)] border p-6 shadow-[var(--shadow-sm)] transition-[border-color,box-shadow,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${primary ? "border-[var(--primary)] bg-[var(--primary)] !text-white hover:bg-[color-mix(in_srgb,var(--primary)_90%,black)]" : "border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]"}`}
          >
            <span className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${primary ? "bg-white/15" : "bg-[var(--primary-soft)] text-[var(--primary)]"}`}>
              <Icon className={`h-6 w-6 ${primary ? "!text-white" : ""}`} />
            </span>
            <span className={`mt-5 block text-lg font-semibold ${primary ? "!text-white" : ""}`}>{label}</span>
            <span className={`mt-1 block flex-1 text-sm leading-6 ${primary ? "!text-white opacity-90" : "text-[var(--muted)]"}`}>{description}</span>
            <span className={`mt-4 inline-flex items-center gap-2 text-sm font-semibold ${primary ? "!text-white" : "text-[var(--primary)]"}`}>
              Commencer
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>

      <p className="text-center text-sm text-[var(--muted)] sm:text-left">
        <Link href="/dashboard?skipWelcome=1" className="font-medium text-[var(--primary)] hover:underline">Voir d’abord mon tableau de bord</Link>
      </p>
    </section>
  );
}
