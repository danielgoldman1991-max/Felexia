"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getActiveWorkspace, hasSupabaseConfig } from "@/lib/auth";
import { getUserOnboardingStatus } from "@/lib/saas";
import { getCompanyOnboardingPath, getPostOnboardingPath } from "@/lib/auth/onboarding-continuation";
import { isShopOnlyProduct } from "@/lib/feature-flags/shop";
import { recordLoginEvent } from "@/lib/auth/login-journal";
import { clientAddress } from "@/lib/security/client-address";
import { consumeRateLimit, rateLimitIdentity, rateLimitMessage } from "@/lib/security/rate-limit-store";

export type LoginState = {
  error: string | null;
};

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  if (!hasSupabaseConfig()) {
    return {
      error:
        "Configuration Supabase manquante. Verifiez NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ou NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const safeNext = getPostOnboardingPath(String(formData.get("next") ?? ""));

  if (!email || !password) {
    return { error: "Veuillez saisir votre email et votre mot de passe." };
  }

  const { ip } = await clientAddress();
  const ipLimit = await consumeRateLimit(`auth-login:ip:${rateLimitIdentity(ip)}`, 10, 15 * 60);
  const emailLimit = await consumeRateLimit(`auth-login:email:${rateLimitIdentity(email)}`, 10, 15 * 60);
  if (!ipLimit.allowed || !emailLimit.allowed) return { error: rateLimitMessage() };

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { error: "Impossible d'initialiser la connexion. Veuillez reessayer." };
  }

  let signInError;
  let signedInUserId: string | null = null;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    signInError = error;
    signedInUserId = data.user?.id ?? null;
  } catch {
    return {
      error:
        "Impossible de contacter le serveur d'authentification. Verifiez votre connexion internet et reessayez.",
    };
  }

  if (signInError) {
    console.error("[auth] password sign-in failed", {
      code: signInError.code,
      status: signInError.status,
      message: signInError.message,
    });
    await recordLoginEvent({ event: "sign_in_failed", userId: signedInUserId });
    return { error: "Email ou mot de passe incorrect." };
  }

  try {
    await getActiveWorkspace();
  } catch {
    await recordLoginEvent({ event: "sign_in", userId: signedInUserId });
    await supabase.auth.signOut();
    return {
      error:
        "Erreur lors de la verification de votre compte. Veuillez reessayer.",
    };
  }

  const status = await getUserOnboardingStatus();
  await recordLoginEvent({ event: "sign_in", userId: signedInUserId, organizationId: status.organizationId });
  if (!status.hasOrganization) {
    redirect(getCompanyOnboardingPath(safeNext));
  }
  if (status.organizationId) {
    const { data: organization, error: productError } = await supabase.from("organizations").select("product").eq("id", status.organizationId).maybeSingle();
    if (!productError && isShopOnlyProduct(organization?.product)) redirect(safeNext.startsWith("/shop/") ? safeNext : "/shop/app");
  }
  if (safeNext !== "/dashboard") {
    redirect(safeNext);
  }
  redirect(status.nextPath);
}

export async function logoutAction() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  await recordLoginEvent({ event: "sign_out", userId: user?.id });
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw new Error("La déconnexion n'a pas pu être confirmée. Réessayez dans quelques instants.");
  redirect("/login");
}
