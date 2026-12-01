"use client";

import { useState } from "react";
import Link from "next/link";
import { getAppUrl } from "@/lib/app-url";
import { useRouter } from "next/navigation";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { getCompanyOnboardingPath } from "@/lib/auth/onboarding-continuation";
import { rememberTrialConversion } from "@/lib/analytics/google-ads";
import { mapSignupAuthError } from "@/lib/auth/signup-errors";

function Field({ icon: Icon, children, error, id, label }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode; error?: string; id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-700">{label}</label>
      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-4">
          <Icon className="h-5 w-5 text-slate-400" />
        </div>
        {children}
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function RegisterAdminForm({ nextPath, onboardingPath, loginPath = "/login", forgotPath = "/mot-de-passe-oublie" }: { nextPath?: string; onboardingPath?: string; loginPath?: string; forgotPath?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountExists, setAccountExists] = useState(false);
  const [errorLocale, setErrorLocale] = useState<"fr" | "ar">("fr");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setAccountExists(false);
    setFieldErrors({});

    const formData = new FormData(e.currentTarget);
    // Signup asks only for the login pair. The administrator's name, the company,
    // its ICE and phone are collected afterwards by the company onboarding step.
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    const errors: Record<string, string> = {};
    if (!email || !email.includes("@")) errors.email = "Email valide requis";
    if (!password || password.length < 8) errors.password = "Minimum 8 caractères";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setPending(false);
      return;
    }

    try {
      const supabase = createClient();
      const destination = onboardingPath ?? getCompanyOnboardingPath(nextPath);
      const callback = new URL("/auth/callback", getAppUrl(window.location.origin));
      callback.searchParams.set("next", destination);
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callback.toString(),
        },
      });

      if (signUpError) {
        const locale = document.documentElement.lang === "ar" ? "ar" : "fr";
        const mapped = mapSignupAuthError(signUpError, locale);
        setErrorLocale(locale);
        setAccountExists(mapped.alreadyExists);
        setError(mapped.message);
        return;
      }
      if (!signUpData.user) {
        setError("Impossible de créer le compte utilisateur.");
        return;
      }
      if (!signUpData.session) {
        // Confirmation-required signups have no session yet. Keep the notice in
        // the destination URL instead of losing a local message on navigation.
        rememberTrialConversion(signUpData.user.id, window);
        router.replace(`${loginPath}?notice=confirm_email&next=${encodeURIComponent(destination)}`);
        return;
      }

      const response = await fetch("/api/auth/create-profile", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!response.ok) {
        setError("Votre compte est créé. Connectez-vous pour reprendre la configuration de votre entreprise.");
        return;
      }
      rememberTrialConversion(signUpData.user.id, window);
      router.replace(destination);
    } catch {
      setError("La connexion a été interrompue. Réessayez ou connectez-vous si votre compte a déjà été créé.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <Field icon={Mail} error={fieldErrors.email} id="register-email" label="E-mail *">
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "register-email-hint register-email-error" : "register-email-hint"}
            placeholder="nom@entreprise.ma"
            defaultValue=""
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2454D8] focus:ring-2 focus:ring-[#2454D8]/20"
            required
          />
        </Field>
        <p id="register-email-hint" className="-mt-2 text-xs text-slate-600">Votre e-mail sert d’identifiant pour vous connecter à Felexia.</p>
        <Field icon={Lock} error={fieldErrors.password} id="register-password" label="Mot de passe *">
          <div className="relative">
            <input
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "register-password-hint register-password-error" : "register-password-hint"}
              placeholder="8 caractères minimum"
              defaultValue=""
              className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2454D8] focus:ring-2 focus:ring-[#2454D8]/20"
              required
              minLength={8}
            />
            <button
              type="button"
              onClick={() => setShowPassword(value => !value)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              aria-pressed={showPassword}
              aria-controls="register-password"
              className="absolute inset-y-0 right-0 flex min-w-12 items-center justify-center rounded-r-xl text-slate-600 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2454D8]"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </Field>
        <p id="register-password-hint" className="-mt-2 text-xs text-slate-600">Minimum 8 caractères. Le bouton en forme d’œil affiche ce que vous tapez.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
          <p>{error}</p>
          {accountExists ? (
            <p className="mt-2 flex justify-center gap-4 font-semibold">
              <Link href={loginPath} className="underline">{errorLocale === "ar" ? "تسجيل الدخول" : "Se connecter"}</Link>
              <Link href={forgotPath} className="underline">{errorLocale === "ar" ? "نسيت كلمة السر" : "Mot de passe oublié"}</Link>
            </p>
          ) : null}
        </div>
      )}

      <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl text-base font-semibold">
        {pending ? "Création en cours..." : "Créer mon compte gratuit"}
      </Button>

      <div className="flex items-center justify-center gap-6 text-xs text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Données sécurisées
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          15 jours gratuits
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Sans carte bancaire
        </span>
      </div>
    </form>
  );
}
