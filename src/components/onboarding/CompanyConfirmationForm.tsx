"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Building2, FileText, Globe2, Mail, MapPin, Phone, Search, Upload, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { createEntrepriseAction, type CreateEntrepriseState } from "@/lib/actions/create-entreprise";
import type { CompanyOnboardingPrefill } from "@/lib/company-lookup/types";
import { normalizeIce, normalizeMoroccanPhone } from "@/lib/ice/ice";
import { trackOnboardingEvent } from "@/lib/onboarding-events-client";

const initialState: CreateEntrepriseState = { error: null };
const MAX_LOGO_SIZE = 5 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];

function Field({
  label,
  name,
  defaultValue = "",
  error,
  type = "text",
  required = false,
  icon: Icon,
  placeholder,
  onChange,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  error?: string;
  type?: string;
  required?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  placeholder?: string;
  onChange?: (value: string) => string;
}) {
  const [value, setValue] = useState(defaultValue);

  return (
    <div>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
        {label}{required ? " *" : ""}
      </label>
      <div className="relative">
        {Icon ? <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" /> : null}
        <input
          name={name}
          type={type}
          value={value}
          onChange={(event) => setValue(onChange ? onChange(event.target.value) : event.target.value)}
          placeholder={placeholder}
          required={required}
          className={`h-12 w-full rounded-2xl border border-[var(--border)] bg-[var(--card)] ${Icon ? "pl-11" : "pl-4"} pr-4 text-sm text-[var(--foreground)] outline-none transition placeholder:text-[var(--muted-2)] focus:border-[var(--primary)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_15%,transparent)]`}
        />
      </div>
      {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}
    </div>
  );
}

export function CompanyConfirmationForm({
  initialEmail,
  initialFirstName,
  initialLastName,
  initialAvatarUrl,
  prefill,
  onBack,
  nextPath,
}: {
  initialEmail: string;
  initialFirstName?: string;
  initialLastName?: string;
  initialAvatarUrl?: string | null;
  prefill?: CompanyOnboardingPrefill | null;
  onBack: () => void;
  nextPath?: string;
}) {
  const [state, formAction, pending] = useActionState(createEntrepriseAction, initialState);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const showLoadingOverlay = isSubmitting || pending;
  // Open the optional block when the ICE lookup prefilled it or when one of its fields has an error.
  const optionalErrorKeys = ["ice", "adresse", "emailEnt", "logo"];
  const hasOptionalDetails = Boolean(
    prefill?.ice || prefill?.adresse || prefill?.rc || prefill?.identifiantFiscal
    || logoError || optionalErrorKeys.some((key) => state.fieldErrors?.[key]),
  );

  // Anonymous funnel measurement (user id + step only); silent if anything fails.
  useEffect(() => { trackOnboardingEvent("company_form_shown"); }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (state.error || state.fieldErrors) {
      const timeoutId = window.setTimeout(() => setIsSubmitting(false), 0);
      return () => window.clearTimeout(timeoutId);
    }
  }, [state.error, state.fieldErrors]);

  function handleLogoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setLogoError(null);

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;

    if (!file) {
      setLogoPreview(null);
      return;
    }

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoError("Format accepté : PNG, JPG, WEBP");
      setLogoPreview(null);
      event.target.value = "";
      return;
    }

    if (file.size > MAX_LOGO_SIZE) {
      setLogoError("Logo trop volumineux (max 5 Mo)");
      setLogoPreview(null);
      event.target.value = "";
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    previewUrlRef.current = previewUrl;
    setLogoPreview(previewUrl);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const file = logoInputRef.current?.files?.[0];
    if (file && !ALLOWED_LOGO_TYPES.includes(file.type)) {
      event.preventDefault();
      setLogoError("Format accepté : PNG, JPG, WEBP");
      return;
    }
    if (file && file.size > MAX_LOGO_SIZE) {
      event.preventDefault();
      setLogoError("Logo trop volumineux (max 5 Mo)");
      return;
    }
    setIsSubmitting(true);
  }

  return (
    <>
      <LoadingOverlay open={showLoadingOverlay} />
      <form action={formAction} onSubmit={handleSubmit} className="space-y-6" aria-busy={showLoadingOverlay}>
        <input type="hidden" name="next" value={nextPath ?? ""} />
        <fieldset disabled={showLoadingOverlay} className="space-y-6 disabled:opacity-75">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] md:text-3xl">Créez votre espace en 1 minute</h1>
              <p className="mt-2 text-sm text-[var(--muted)]">Trois informations suffisent pour commencer. Le reste pourra être complété plus tard dans « Mon entreprise ».</p>
            </div>
          </div>

          <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--card)] p-5 shadow-[var(--shadow-sm)]">
            <div className="grid gap-4">
              <Field label="Nom de votre entreprise" name="raisonSociale" defaultValue={prefill?.raisonSociale ?? ""} error={state.fieldErrors?.raisonSociale} icon={Building2} placeholder="Ex. : Atelier Exemple" required />
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Ville" name="ville" defaultValue={prefill?.ville ?? ""} error={state.fieldErrors?.ville} icon={MapPin} placeholder="Ex. : Casablanca" required />
                <Field label="Téléphone" name="telephone" type="tel" defaultValue="+212 " error={state.fieldErrors?.telephone} icon={Phone} required onChange={normalizeMoroccanPhone} />
              </div>
            </div>
            <p className="mt-4 border-t border-[var(--border-subtle)] pt-4 text-sm text-[var(--muted)]">
              Vous connaissez votre ICE ?{" "}
              <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 font-semibold text-[var(--primary)] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]">
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                Retrouver mon entreprise avec l’ICE
              </button>
              <span className="block text-xs">Facultatif : remplit le formulaire pour vous.</span>
            </p>
          </section>

          <details open={hasOptionalDetails} className="group rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--card)] p-5 shadow-[var(--shadow-sm)]">
            <summary className="cursor-pointer list-none text-sm font-semibold text-[var(--foreground)] [&::-webkit-details-marker]:hidden">
              <span className="text-[var(--primary)]">+ Compléter maintenant (facultatif)</span>
              <span className="mt-1 block text-xs font-normal text-[var(--muted)]">ICE, adresse, RC, IF, logo… Ces mentions seront rappelées avant votre première facture validée.</span>
            </summary>
            <div className="mt-5 space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="ICE" name="ice" defaultValue={prefill?.ice ?? ""} error={state.fieldErrors?.ice} icon={FileText} onChange={normalizeIce} />
                <Field label="Forme juridique" name="formeJuridique" defaultValue={prefill?.formeJuridique ?? ""} placeholder="SARL, SA, personne physique..." />
                <div className="md:col-span-2">
                  <Field label="Adresse" name="adresse" defaultValue={prefill?.adresse ?? ""} error={state.fieldErrors?.adresse} icon={MapPin} />
                </div>
                <Field label="Identifiant fiscal (IF)" name="identifiantFiscal" defaultValue={prefill?.identifiantFiscal ?? ""} />
                <Field label="RC" name="rc" defaultValue={prefill?.rc ?? ""} />
                <Field label="Ville RC" name="villeRc" defaultValue={prefill?.villeRc ?? ""} />
                <Field label="CNSS" name="cnss" defaultValue={prefill?.cnss ?? ""} />
                <Field label="Email de l’entreprise" name="emailEnt" type="email" defaultValue={initialEmail} error={state.fieldErrors?.emailEnt} icon={Mail} />
                <Field label="Site web" name="website" defaultValue="" icon={Globe2} placeholder="https://..." />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {initialAvatarUrl ? (
                  <div className="flex items-center gap-3 md:col-span-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={initialAvatarUrl}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-full border border-[var(--border)] object-cover"
                    />
                    <p className="text-xs text-[var(--muted)]">
                      Votre photo de profil Google sera utilisée pour votre compte.
                    </p>
                  </div>
                ) : null}
                <Field label="Votre prénom" name="adminFirstName" defaultValue={initialFirstName ?? ""} icon={User} />
                <Field label="Votre nom" name="adminLastName" defaultValue={initialLastName ?? ""} icon={User} />
                <Field label="Activité principale" name="activite" defaultValue={prefill?.activite ?? ""} />
                <Field label="Secteur d’activité" name="secteur" defaultValue="" />
                <div className="md:col-span-2">
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">Logo</label>
                  <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-soft)]/50 p-6 transition hover:border-[var(--primary)]">
                    <input ref={logoInputRef} id="company-logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleLogoChange} />
                    {logoPreview ? (
                      <div className="flex flex-col items-center gap-4">
                        <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={logoPreview} alt="Aperçu logo" className="h-full w-full object-contain p-2" />
                        </div>
                        <label htmlFor="company-logo" className="cursor-pointer text-sm font-medium text-[var(--primary)] transition hover:underline">Changer le logo</label>
                      </div>
                    ) : (
                      <label htmlFor="company-logo" className="flex cursor-pointer flex-col items-center gap-3 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] ring-1 ring-[var(--border)]">
                          <Upload className="h-5 w-5" />
                        </span>
                        <span className="text-sm font-medium text-[var(--foreground)]">Ajouter un logo</span>
                        <span className="text-xs text-[var(--muted)]">PNG, JPG ou WEBP - Max 5 Mo</span>
                      </label>
                    )}
                    {(logoError || state.fieldErrors?.logo) ? <p className="mt-3 text-center text-xs text-[var(--danger)]">{logoError ?? state.fieldErrors?.logo}</p> : null}
                  </div>
                </div>
              </div>
            </div>
          </details>

          <p className="rounded-2xl border border-[color-mix(in_srgb,var(--accent)_22%,transparent)] bg-[var(--accent-soft)] px-4 py-3 text-xs leading-5 text-[var(--accent)]">
            Les données proposées sont indicatives. Veuillez vérifier les informations auprès des sources officielles avant validation.
          </p>

          {state.error ? (
            <p className="rounded-2xl border border-[color-mix(in_srgb,var(--danger)_22%,transparent)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]">
              {state.error}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button type="submit" disabled={showLoadingOverlay || Boolean(logoError)}>
              {showLoadingOverlay ? "Création en cours..." : "Créer mon entreprise"}
            </Button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
