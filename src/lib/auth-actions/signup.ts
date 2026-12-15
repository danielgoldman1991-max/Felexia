"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/auth";
import { getCompanyOnboardingPath } from "@/lib/auth/onboarding-continuation";
import { getAppUrl } from "@/lib/app-url";
import { passwordPolicyError } from "@/lib/security/password-policy";
import { clientAddress } from "@/lib/security/client-address";
import { consumeRateLimit, rateLimitIdentity, rateLimitMessage } from "@/lib/security/rate-limit-store";

export type SignUpState = {
  error: string | null;
};

export async function signUpAction(
  _previousState: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  if (!hasSupabaseConfig()) {
    return { error: "Configuration Supabase manquante." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("fullName") ?? "").trim();

  if (!email || !password || !fullName) {
    return { error: "Tous les champs sont obligatoires." };
  }

  const { ip } = await clientAddress();
  const limit = await consumeRateLimit(`auth-signup:ip:${rateLimitIdentity(ip)}`, 5, 60 * 60);
  if (!limit.allowed) return { error: rateLimitMessage() };

  const passwordError = passwordPolicyError(password);
  if (passwordError) return { error: passwordError };

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { error: "Impossible d'initialiser la connexion." };
  }

  const onboardingPath = getCompanyOnboardingPath(String(formData.get("next") ?? ""));
  const callback = new URL("/auth/callback", getAppUrl());
  callback.searchParams.set("next", onboardingPath);
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: callback.toString(), data: { full_name: fullName } },
  });

  if (error) {
    return { error: error.message };
  }

  redirect(data?.session ? onboardingPath : `/login?notice=confirm_email&next=${encodeURIComponent(onboardingPath)}`);
}
