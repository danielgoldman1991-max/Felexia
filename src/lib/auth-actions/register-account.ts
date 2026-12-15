"use server";

import { createClient } from "@/lib/supabase/server";
import { getAppUrl } from "@/lib/app-url";
import { getCompanyOnboardingPath } from "@/lib/auth/onboarding-continuation";
import { mapSignupAuthError, type SignupLocale } from "@/lib/auth/signup-errors";
import { recordLoginEvent } from "@/lib/auth/login-journal";
import { passwordPolicyError } from "@/lib/security/password-policy";
import { clientAddress } from "@/lib/security/client-address";
import { consumeRateLimit, rateLimitIdentity, rateLimitMessage } from "@/lib/security/rate-limit-store";

export type RegisterAccountResult = {
  error: string | null;
  fieldErrors?: Record<string, string>;
  alreadyExists?: boolean;
  userId?: string;
  needsConfirmation?: boolean;
};

export async function registerAccountAction(input: {
  email: string;
  password: string;
  nextPath?: string;
  locale?: SignupLocale;
}): Promise<RegisterAccountResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const fieldErrors: Record<string, string> = {};
  if (!email || !email.includes("@")) fieldErrors.email = "Email valide requis";
  const passwordError = passwordPolicyError(password);
  if (passwordError) fieldErrors.password = passwordError;
  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Veuillez corriger les champs en erreur.", fieldErrors };
  }

  const { ip } = await clientAddress();
  const limit = await consumeRateLimit(`auth-signup:ip:${rateLimitIdentity(ip)}`, 5, 60 * 60);
  if (!limit.allowed) return { error: rateLimitMessage() };

  const supabase = await createClient();
  const destination = input.nextPath || getCompanyOnboardingPath();
  const callback = new URL("/auth/callback", getAppUrl());
  callback.searchParams.set("next", destination);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: callback.toString() },
  });
  if (error) {
    const mapped = mapSignupAuthError(error, input.locale ?? "fr");
    return { error: mapped.message, alreadyExists: mapped.alreadyExists };
  }
  if (!data.user) return { error: "Impossible de créer le compte utilisateur." };
  if (!data.session) return { error: null, userId: data.user.id, needsConfirmation: true };
  await recordLoginEvent({ event: "sign_in", userId: data.user.id });
  return { error: null, userId: data.user.id, needsConfirmation: false };
}
