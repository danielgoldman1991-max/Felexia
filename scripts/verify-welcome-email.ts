// Welcome e-mail: content rules, idempotent single send, no retroactive send, no password.
// npx tsx scripts/verify-welcome-email.ts
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildWelcomeEmail, whatsappSupportHref } from "../src/lib/welcome-email/template";
import { isNewAccount, readWelcomeConfig, sendWelcomeEmail, type WelcomeDeps } from "../src/lib/welcome-email/send";
import { FELEXIA_WHATSAPP_NUMBER } from "../src/lib/subscriptions/quote-contact";

let checks = 0;
const ok = (value: unknown, name: string) => { assert.ok(value, name); checks++; };
const eq = (actual: unknown, expected: unknown, name: string) => { assert.deepEqual(actual, expected, name); checks++; };
const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");

const base = { appUrl: "https://felexia.pro", email: "bwtdmbq9+bienvenue@mail.grokbot.com", firstName: "Samira", organizationName: "Atelier Fictif" };
const mail = buildWelcomeEmail(base);
const all = `${mail.subject}\n${mail.preheader}\n${mail.html}\n${mail.text}`;

// 1. Content.
ok(/Bienvenue sur FelexiaERP/.test(mail.subject) && mail.subject.includes("Samira"), "subject welcomes the user");
ok(mail.text.includes("bwtdmbq9+bienvenue@mail.grokbot.com") && mail.html.includes("bwtdmbq9+bienvenue@mail.grokbot.com"), "sign-in e-mail is recalled (text and HTML)");
for (const url of ["https://felexia.pro/login", "https://felexia.pro/mot-de-passe-oublie", "https://felexia.pro/dashboard", "https://felexia.pro/tiers/new?type=customer", "https://felexia.pro/facturation/factures/new", "https://felexia.pro/parametres/documents", "https://felexia.pro/parametres/numerotation"]) {
  ok(mail.text.includes(url) && mail.html.includes(url.replace(/&/g, "&amp;")), `link ${url}`);
}
ok(mail.text.includes("15 jours") && /sans carte|Aucune carte bancaire/.test(mail.text), "15-day trial without card is recalled");
eq(FELEXIA_WHATSAPP_NUMBER, "212614505090", "support number is the one already published on the site");
ok(whatsappSupportHref().startsWith("https://wa.me/212614505090?text=") && mail.html.includes("https://wa.me/212614505090?text=") && mail.text.includes("+212 6 14 50 50 90"), "WhatsApp support link and number");
ok(mail.html.includes("#2454D8") && mail.html.includes("https://felexia.pro/brand/felexiaerp-logo-email.png"), "Felexia blue and hosted email logo");
ok(/alt="FelexiaERP"/.test(mail.html) && mail.html.includes('width="200"') && mail.html.includes('height="73"'), "logo has alt, width and height");
ok(mail.html.includes("logo-header") && mail.html.includes("background-color:#ffffff") && mail.html.includes("data-ogsc") && mail.html.includes("prefers-color-scheme"), "logo sits on a light plate with dark-mode fallbacks");
ok(mail.html.includes('content="light dark"') && mail.html.includes("data-ogsb") && mail.html.includes("#1e1e22") && mail.html.includes("#e4e4e7"), "dark-mode styles set explicit dark surfaces and light text");
ok(mail.html.includes('class="card"') && mail.html.includes('bgcolor="#ffffff"') && mail.html.includes("background-color:#ffffff") && !mail.html.includes("linear-gradient"), "card uses a solid bgcolor so Gmail can invert background and text together");
ok(mail.html.includes("#8EB0FF") && mail.html.includes("#2454D8"), "brand blue kept, lighter blue only for dark-mode links");
ok(/<html lang="fr">/.test(mail.html) && !/<script|javascript:/i.test(mail.html), "plain HTML e-mail, no script");

// 2. Never a password, banned wording, no invented figure.
ok(!/password=|mdp\s*:|mot de passe\s*:\s*[^\s]*[0-9]/i.test(all), "no password value in the e-mail");
ok(/jamais par e-mail/.test(mail.text), "tells that the password is never sent by e-mail");
ok(!/automatique|automatiquement|conforme DGI|\bOCR\b/i.test(all), "no forbidden wording");
const visible = `${mail.subject}\n${mail.text}`.replace(/https?:\/\/\S+/g, "");
ok(!/\d+\s?%|\d[\d\s]*\s?(clients|entreprises|utilisateurs|factures)|témoign/i.test(visible), "no invented figure or testimonial");
const google = buildWelcomeEmail({ ...base, usesGoogle: true });
ok(/Google/.test(google.text) && !/mot-de-passe-oublie/.test(google.text), "Google accounts: no password reminder");
const hostile = buildWelcomeEmail({ ...base, firstName: "<img src=x onerror=alert(1)>", organizationName: "A & \"B\" <b>" });
ok(!/<img src=x/.test(hostile.html) && hostile.html.includes("&lt;img") && hostile.html.includes("A &amp; &quot;B&quot; &lt;b&gt;"), "names are escaped in HTML");
ok(buildWelcomeEmail({ ...base, firstName: null, organizationName: null }).text.startsWith("Bonjour,\n"), "works without first name or company");

// 3. Account age and configuration.
const now = new Date("2026-12-04T12:00:00Z");
ok(isNewAccount("2026-12-04T11:00:00Z", now) && isNewAccount("2026-12-02T12:30:00Z", now), "recent accounts are welcomed");
ok(!isNewAccount("2026-11-20T10:00:00Z", now) && !isNewAccount(null, now) && !isNewAccount("not a date", now), "old or unknown accounts are never welcomed (no retroactive send)");
eq(readWelcomeConfig({}), null, "inactive without configuration");
eq(readWelcomeConfig({ RESEND_API_KEY: "k" }), null, "inactive without a verified sender");
eq(readWelcomeConfig({ RESEND_API_KEY: "k", WELCOME_EMAIL_FROM: "Felexia <a@felexia.pro>", WELCOME_EMAIL_DISABLED: "1" }), null, "kill switch");
ok(readWelcomeConfig({ RESEND_API_KEY: "k", WELCOME_EMAIL_FROM: "Felexia <a@felexia.pro>" }), "active with key and sender");

async function main() {
// 4. Idempotent send, with an in-memory claim table.
function harness(options: { claimError?: { code: string } | null; status?: number } = {}) {
  const rows = new Map<string, Record<string, unknown>>();
  const sent: Array<{ headers: Record<string, string>; body: Record<string, unknown> }> = [];
  const client = {
    from: () => ({
      insert: async (row: Record<string, unknown>) => {
        if (options.claimError) return { error: options.claimError };
        if (rows.has(String(row.user_id))) return { error: { code: "23505" } };
        rows.set(String(row.user_id), { ...row }); return { error: null };
      },
      update: (values: Record<string, unknown>) => ({ eq: async (_c: string, id: string) => { rows.set(id, { ...rows.get(id), ...values }); return { error: null }; } }),
    }),
  };
  const fetcher = (async (_url: string, init: RequestInit) => { sent.push({ headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) }); return new Response("{}", { status: options.status ?? 200 }); }) as unknown as typeof fetch;
  const deps: WelcomeDeps = { client, fetcher, now, appUrl: "https://felexia.pro", env: { RESEND_API_KEY: "test-key", WELCOME_EMAIL_FROM: "Felexia <bienvenue@felexia.pro>" } };
  return { rows, sent, deps };
}
const user = { id: "00000000-0000-4000-8000-000000000001", email: "bwtdmbq9+bienvenue@mail.grokbot.com", created_at: "2026-12-04T11:30:00Z", app_metadata: { provider: "email" } };
const input = { user, organizationId: "00000000-0000-4000-8000-0000000000a1", organizationName: "Atelier Fictif", firstName: "Samira" };
{
  const h = harness();
  eq(await sendWelcomeEmail(input, h.deps), "sent", "first call sends");
  eq(await sendWelcomeEmail(input, h.deps), "already_handled", "second call does not send");
  eq(await sendWelcomeEmail({ ...input, organizationId: "00000000-0000-4000-8000-0000000000a2" }, h.deps), "already_handled", "a second company of the same user does not send again");
  eq(h.sent.length, 1, "exactly one e-mail");
  eq(h.sent[0].body.to, ["bwtdmbq9+bienvenue@mail.grokbot.com"], "sent only to the account e-mail");
  eq(h.sent[0].headers["Idempotency-Key"], `welcome-${user.id}`, "the provider call carries an idempotency key");
  ok(!JSON.stringify(h.sent[0].body).includes("test-key"), "the key is never in the message");
  eq(h.rows.get(user.id)?.status, "sent", "status recorded as sent");
  const concurrent = harness();
  const results = await Promise.all([sendWelcomeEmail(input, concurrent.deps), sendWelcomeEmail(input, concurrent.deps), sendWelcomeEmail(input, concurrent.deps)]);
  eq([results.filter((value) => value === "sent").length, concurrent.sent.length], [1, 1], "three simultaneous calls send once");
}
{
  const h = harness({ status: 500 });
  eq(await sendWelcomeEmail(input, h.deps), "failed", "provider failure is reported");
  eq(h.rows.get(user.id)?.status, "failed", "failure recorded");
  eq(await sendWelcomeEmail(input, h.deps), "already_handled", "no automatic second attempt (no risk of a duplicate)");
}
{
  const h = harness({ claimError: { code: "42P01" } });
  eq(await sendWelcomeEmail(input, h.deps), "unavailable", "without the table nothing is sent");
  eq(h.sent.length, 0, "no e-mail without a claim");
  const old = harness();
  eq(await sendWelcomeEmail({ ...input, user: { ...user, created_at: "2026-10-01T00:00:00Z" } }, old.deps), "not_new_account", "existing account: no e-mail");
  eq([old.rows.size, old.sent.length], [0, 0], "existing account: nothing written, nothing sent");
  const off = harness(); off.deps.env = {};
  eq(await sendWelcomeEmail(input, off.deps), "not_configured", "not configured: no e-mail");
  eq([off.rows.size, off.sent.length], [0, 0], "not configured: no claim, so enabling later still works for new accounts");
  const none = harness();
  eq(await sendWelcomeEmail({ ...input, user: { ...user, email: null } }, none.deps), "no_email", "no address: no e-mail");
}

}

// 5. Wiring and migration.
const action = read("src/lib/actions/create-entreprise.ts");
ok(action.includes("sendWelcomeEmail") && action.includes("after(async () =>") && action.indexOf("startDefaultTrialAndEnableModules(orgId") < action.indexOf("sendWelcomeEmail(welcome"), "sent after the company and the trial exist, outside the response");
ok(action.includes("hasServiceRoleKey()") && action.includes("[WELCOME] unexpected error"), "service role only; unexpected errors are swallowed");
const migration = read("supabase/migrations/20261204170000_welcome_emails.sql");
ok(/create table if not exists public\.welcome_emails/.test(migration) && /user_id uuid primary key/.test(migration) && /enable row level security/.test(migration), "migration: one row per user, RLS on");
ok(!/\b(drop\s+(table|column)|truncate|delete\s+from|update\s+public\.|insert\s+into|alter\s+table\s+(?!public\.welcome_emails))/i.test(migration.replace(/^--.*$/gm, "")), "migration is additive: no backfill, nothing else touched");
ok(!/\bemail\b\s+text/i.test(migration.replace(/^--.*$/gm, "")), "no e-mail address stored");
ok(!existsSync(join(process.cwd(), ".github/workflows/welcome.yml")) && read("package.json").includes("tsx scripts/verify-welcome-email.ts"), "runs in the npm test chain");
main().then(() => console.log(`Welcome e-mail checks passed (${checks}).`), (error) => { console.error(error); process.exit(1); });
