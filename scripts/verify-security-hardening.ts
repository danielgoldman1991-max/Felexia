import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { issueWorkspaceContext, readWorkspaceContext } from "../src/lib/workspace-context";
import { signDownloadToken, verifyDownloadToken } from "../src/lib/guides/download-token";
import { passwordPolicyError } from "../src/lib/security/password-policy";
import { assertPreviewStripeSecret, planPreviewEmail, warnIfPreviewUsesProductionSupabase } from "../src/lib/security/preview-environment";
import { isOrganizationOwnedObjectPath, organizationLogoObjectPath } from "../src/lib/storage/organization-object-path";
import { isRateLimited } from "../src/lib/rate-limit";

const saved = { ...process.env };
const orgId = "11111111-1111-4111-8111-111111111111";

function restoreEnv() {
  process.env = { ...saved };
}

try {
  process.env.FELEXIA_HMAC_SECRET = "dedicated-hmac-secret-value";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "legacy-service-role-secret";
  const issued = issueWorkspaceContext({
    uid: "user-1",
    email: null,
    orgId,
    orgName: "Fixture",
    orgSlug: "fixture",
    role: "admin",
    product: "erp",
    shopAddon: false,
  });
  assert.ok(issued);
  assert.equal(readWorkspaceContext(issued.payload, issued.sig)?.uid, "user-1");
  const legacyKey = createHmac("sha256", "legacy-service-role-secret").update("felexia-workspace-context-v1").digest();
  const legacySig = createHmac("sha256", legacyKey).update(issued.payload).digest("base64url");
  assert.equal(readWorkspaceContext(issued.payload, legacySig)?.uid, "user-1", "tokens signed with the previous key still verify");

  const now = Date.now();
  const claims = { v: 1 as const, slug: "facture", gid: "22222222-2222-4222-8222-222222222222", exp: now + 60_000 };
  const dedicated = signDownloadToken(claims, "dedicated-hmac-secret-value", now);
  const legacyDownload = signDownloadToken(claims, "legacy-service-role-secret", now);
  assert.ok(verifyDownloadToken(dedicated, "dedicated-hmac-secret-value", now));
  assert.ok(verifyDownloadToken(legacyDownload, "legacy-service-role-secret", now));

  assert.equal(passwordPolicyError("short1"), "Choisissez un mot de passe de 12 à 128 caractères, avec au moins une lettre et un chiffre.");
  assert.equal(passwordPolicyError("seulementdeslettres"), "Choisissez un mot de passe de 12 à 128 caractères, avec au moins une lettre et un chiffre.");
  assert.equal(passwordPolicyError("Qa-mot-de-passe-9"), null);

  process.env.VERCEL_ENV = "preview";
  assert.throws(() => assertPreviewStripeSecret("sk_live_example"), /sk_test_/);
  assert.throws(() => assertPreviewStripeSecret("rk_live_example"), /sk_test_/);
  assert.doesNotThrow(() => assertPreviewStripeSecret("sk_test_example"));
  process.env.VERCEL_ENV = "production";
  assert.doesNotThrow(() => assertPreviewStripeSecret("sk_live_example"));

  process.env.VERCEL_ENV = "preview";
  delete process.env.RESEND_ALLOW_PREVIEW;
  delete process.env.RESEND_PREVIEW_ALLOWLIST;
  assert.equal(planPreviewEmail(["client@example.com"]).deliver, false);
  process.env.RESEND_PREVIEW_ALLOWLIST = "equipe@felexia.pro, autre@felexia.pro";
  assert.deepEqual(planPreviewEmail(["client@example.com"]).to, ["equipe@felexia.pro", "autre@felexia.pro"]);
  process.env.RESEND_ALLOW_PREVIEW = "1";
  assert.deepEqual(planPreviewEmail(["client@example.com"]).to, ["client@example.com"]);

  const warnings: string[] = [];
  const originalWarn = console.warn;
  console.warn = (message?: unknown) => { warnings.push(String(message)); };
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ljpeidkggogwafyvqcrz.supabase.co/";
  warnIfPreviewUsesProductionSupabase();
  warnIfPreviewUsesProductionSupabase();
  console.warn = originalWarn;
  assert.equal(warnings.length, 1);

  const logo = organizationLogoObjectPath(orgId, "logo-1.png");
  assert.equal(logo.startsWith(`${orgId}/`), true);
  assert.equal(isOrganizationOwnedObjectPath(logo, orgId), true);
  assert.equal(isOrganizationOwnedObjectPath(`organizations/${orgId}/logo-old.png`, orgId), true);
  assert.equal(isOrganizationOwnedObjectPath(`organizations/other/logo.png`, orgId), false);

  const bucket = `security-test:${Date.now()}`;
  assert.equal(isRateLimited(bucket, 1, 60_000).allowed, true);
  assert.equal(isRateLimited(bucket, 1, 60_000).allowed, false);

  console.log("Security hardening checks passed.");
} finally {
  restoreEnv();
}
