import { z } from "zod";

/** Same rule as password recovery, and the minimum to set in Supabase Auth. */
export const PASSWORD_POLICY_MESSAGE =
  "Choisissez un mot de passe de 12 à 128 caractères, avec au moins une lettre et un chiffre.";

export const passwordSchema = z
  .string()
  .min(12, PASSWORD_POLICY_MESSAGE)
  .max(128, PASSWORD_POLICY_MESSAGE)
  .regex(/[A-Za-z]/, PASSWORD_POLICY_MESSAGE)
  .regex(/[0-9]/, PASSWORD_POLICY_MESSAGE);

export function passwordPolicyError(value: string): string | null {
  const parsed = passwordSchema.safeParse(value);
  return parsed.success ? null : PASSWORD_POLICY_MESSAGE;
}
