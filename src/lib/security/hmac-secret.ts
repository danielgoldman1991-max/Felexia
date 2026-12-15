/**
 * Dedicated HMAC key. FELEXIA_HMAC_SECRET is the signing key when it is set.
 * During the transition, verification also accepts tokens signed with the
 * previous secret (a feature secret, then SUPABASE_SERVICE_ROLE_KEY).
 * New tokens are signed with the first secret in the list.
 */
const MIN_SECRET_LENGTH = 16;

export function hmacSecretCandidates(extra: Array<string | undefined> = []): string[] {
  const values = [
    process.env.FELEXIA_HMAC_SECRET,
    ...extra,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  ];
  const seen = new Set<string>();
  const secrets: string[] = [];
  for (const value of values) {
    const secret = value?.trim() ?? "";
    if (secret.length < MIN_SECRET_LENGTH || seen.has(secret)) continue;
    seen.add(secret);
    secrets.push(secret);
  }
  return secrets;
}

export function primaryHmacSecret(extra: Array<string | undefined> = []): string | null {
  return hmacSecretCandidates(extra)[0] ?? null;
}
