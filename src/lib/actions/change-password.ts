"use server";

import { createClient } from "@/lib/supabase/server";
import { passwordPolicyError } from "@/lib/security/password-policy";
import { clientAddress } from "@/lib/security/client-address";
import { consumeRateLimit, rateLimitIdentity, rateLimitMessage } from "@/lib/security/rate-limit-store";

export async function changePasswordAction(password: string, confirmation: string): Promise<{ error: string | null }> {
  const { ip } = await clientAddress();
  const limit = await consumeRateLimit(`auth-password:ip:${rateLimitIdentity(ip)}`, 5, 60 * 60);
  if (!limit.allowed) return { error: rateLimitMessage() };
  const policyError = passwordPolicyError(password);
  if (policyError) return { error: policyError };
  if (password !== confirmation) return { error: "La confirmation du mot de passe ne correspond pas." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Session expirée. Connectez-vous à nouveau." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { error: error.code === "same_password" ? "Choisissez un mot de passe différent du précédent." : "Le mot de passe n'a pas pu être enregistré." };
  }
  return { error: null };
}
