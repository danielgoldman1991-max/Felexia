// Workspace load: one load per request, trusted proxy context, same security decisions as before.
import assert from "node:assert/strict";
import Module from "node:module";
import { createHmac } from "node:crypto";

const USER = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";
const SECRET = "fixture-secret-not-real";

type Scenario = {
  claims: { sub: string; email?: string } | null;
  membership: null | { role: string | null; product: string; shopAddon?: boolean };
  subscription?: Record<string, unknown> | null;
  permissionCodes?: string[] | null; // null = no role row
};

const state = {
  scenario: { claims: null, membership: null } as Scenario,
  headers: {} as Record<string, string>,
  queries: [] as { table: string; op: string; depth: number }[],
  getClaims: 0,
  getUser: 0,
  completedDepth: 0,
  scope: 0,
};

function builder(table: string) {
  let op = "select";
  const run = async () => {
    const depth = state.completedDepth + 1;
    state.queries.push({ table, op, depth });
    await new Promise((resolve) => setTimeout(resolve, 5));
    state.completedDepth = Math.max(state.completedDepth, depth);
    const s = state.scenario;
    if (op !== "select") return { data: null, error: null };
    if (table === "profiles") return { data: { full_name: "Fixture", email: "f@example.invalid" }, error: null };
    if (table === "organization_members") {
      if (!s.membership) return { data: null, error: null };
      return { data: {
        organization: { id: ORG, name: "Fixture SARL", slug: "fixture", product: s.membership.product, shop_addon: s.membership.shopAddon ?? false },
        role: s.membership.role === null ? null : { name: s.membership.role },
        role_id: s.permissionCodes === null ? null : "role-1",
      }, error: null };
    }
    if (table === "organization_subscriptions") return { data: s.subscription === undefined ? { status: "active", plan_code: "pro", current_period_end: "2099-01-01T00:00:00Z" } : s.subscription, error: null };
    if (table === "organization_modules") return { data: [{ module_key: "ventes" }], error: null };
    if (table === "role_permissions") return { data: (s.permissionCodes ?? []).map((code) => ({ permission: { code } })), error: null };
    if (table === "organizations") return { data: { product: s.membership?.product ?? "erp", shop_addon: false }, error: null };
    return { data: null, error: null };
  };
  const q: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "limit", "or", "is"]) q[name] = () => q;
  for (const verb of ["insert", "update", "upsert", "delete"]) q[verb] = () => { op = verb; return q; };
  q.maybeSingle = run;
  q.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => run().then(resolve, reject);
  return q;
}

const loader = Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown };
const originalLoad = loader._load;
let tracked: <T extends object>(client: T) => T;
loader._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === "server-only") return {};
  if (request === "react") {
    const scopes = new Map<number, Map<unknown, unknown>>();
    return { cache: <A extends unknown[], R>(fn: (...args: A) => R) => (...args: A): R => {
      const scope = scopes.get(state.scope) ?? new Map();
      scopes.set(state.scope, scope);
      if (!scope.has(fn)) scope.set(fn, fn(...args));
      return scope.get(fn) as R;
    } };
  }
  if (request === "next/headers") return { headers: async () => ({ get: (name: string) => state.headers[name] ?? null }) };
  if (request === "next/navigation") return { redirect: (to: string) => { throw Object.assign(new Error(`NEXT_REDIRECT:${to}`), { digest: `NEXT_REDIRECT;replace;${to}` }); } };
  if (request === "@/lib/supabase/server") {
    return { createClient: async () => tracked({
      auth: {
        getClaims: async () => { state.getClaims += 1; return { data: { claims: state.scenario.claims }, error: null }; },
        getUser: async () => { state.getUser += 1; return { data: { user: state.scenario.claims ? { id: state.scenario.claims.sub } : null } }; },
      },
      from: (table: string) => builder(table),
      rpc: async () => ({ data: null, error: null }),
    }) };
  }
  return originalLoad.call(this, request, parent, isMain);
};

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "build-only-placeholder";

let checks = 0;
function ok(condition: boolean, label: string) {
  assert.equal(condition, true, label);
  checks += 1;
  console.log(`ok - ${label}`);
}

function newRequest(scenario: Scenario, headers: Record<string, string> = {}) {
  state.scenario = scenario;
  state.headers = headers;
  state.queries = [];
  state.getClaims = 0;
  state.getUser = 0;
  state.completedDepth = 0;
  state.scope += 1;
}

function signedContext(overrides: Record<string, unknown> = {}, secret = SECRET) {
  const payload = Buffer.from(JSON.stringify({ v: 1, uid: USER, email: "u@example.invalid", orgId: ORG, orgName: "Fixture SARL", orgSlug: "fixture", role: "admin", product: "erp", shopAddon: false, iat: Date.now(), ...overrides })).toString("base64url");
  const key = createHmac("sha256", secret).update("felexia-workspace-context-v1").digest();
  return { "x-felexia-ctx": payload, "x-felexia-ctx-sig": createHmac("sha256", key).update(payload).digest("base64url") };
}

async function redirectOf(promise: Promise<unknown>) {
  try { await promise; return null; } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return message.startsWith("NEXT_REDIRECT:") ? message.slice("NEXT_REDIRECT:".length) : `error:${message}`;
  }
}

const count = (table: string) => state.queries.filter((query) => query.table === table && query.op === "select").length;
const depth = () => Math.max(0, ...state.queries.map((query) => query.depth));

async function main() {
  process.env.SUPABASE_SERVICE_ROLE_KEY = SECRET;
  const memo = await import("../src/lib/workspace-memo");
  tracked = memo.trackWorkspaceMutations;
  const auth = await import("../src/lib/auth");
  const erp = { claims: { sub: USER, email: "u@example.invalid" }, membership: { role: "admin", product: "erp" } } satisfies Scenario;

  // 1. Without the proxy context: claims (no getUser) + 2 sequential waves, once per request.
  newRequest(erp, { "x-felexia-path": "/dashboard" });
  const [a, b, c] = await Promise.all([auth.requireActiveWorkspace(), auth.requireActiveWorkspace(), auth.getActiveWorkspace()]);
  ok(a === b && b === c, "layout, page and helpers of one request share one workspace object");
  ok(count("organization_members") === 1 && count("profiles") === 1 && count("organization_subscriptions") === 1 && count("organization_modules") === 1, "the workspace tables are read once per request, not once per call");
  ok(state.getUser === 0 && state.getClaims === 1, "identity comes from getClaims() once, never getUser()");
  ok(!state.queries.some((query) => query.table === "organizations"), "the shop-only check reuses the joined company row (no organizations query)");
  ok(depth() <= 2, `fallback load costs at most 2 sequential round trips (got ${depth()})`);
  await auth.requireActiveWorkspace();
  ok(state.queries.length === 4, "a later call in the same request adds no query");
  newRequest(erp, { "x-felexia-path": "/dashboard" });
  await auth.requireActiveWorkspace();
  ok(state.queries.length === 4, "a new request loads again (no cross-request cache)");

  // 2. With the signed proxy context: 1 round trip, no membership read, no claims.
  newRequest(erp, { "x-felexia-path": "/dashboard", ...signedContext({ role: "accountant" }) });
  const withContext = await auth.requireActiveWorkspace();
  ok(withContext.userId === USER && withContext.organization.id === ORG && withContext.role === "accountant", "the proxy's user, company and role are used");
  ok(count("organization_members") === 0 && state.getClaims === 0 && state.getUser === 0, "no membership read and no auth call when the proxy already resolved them");
  ok(depth() === 1, `trusted-context load costs 1 round trip (got ${depth()})`);
  ok(withContext.subscription?.status === "active" && withContext.enabledModules.includes("ventes"), "subscription and enabled modules are still loaded from the database");

  // 3. Forged, tampered, expired or wrongly signed context is ignored.
  for (const [label, headers] of [
    ["forged signature", { ...signedContext(), "x-felexia-ctx-sig": "forged" }],
    ["signed with another secret", signedContext({}, "other-secret")],
    ["expired", signedContext({ iat: Date.now() - 600_000 })],
    ["payload without signature", { "x-felexia-ctx": signedContext()["x-felexia-ctx"] }],
  ] as const) {
    newRequest({ ...erp, membership: { role: "viewer", product: "erp" } }, { "x-felexia-path": "/dashboard", ...headers });
    const workspace = await auth.requireActiveWorkspace();
    ok(workspace.role === "viewer" && count("organization_members") === 1, `a ${label} context is ignored: role comes from the database`);
  }
  process.env.SUPABASE_SERVICE_ROLE_KEY = "";
  newRequest({ ...erp, membership: { role: "viewer", product: "erp" } }, { "x-felexia-path": "/dashboard", ...signedContext() });
  ok((await auth.requireActiveWorkspace()).role === "viewer", "without the server secret no context is trusted");
  process.env.SUPABASE_SERVICE_ROLE_KEY = SECRET;

  // 4. Session and onboarding redirects are unchanged.
  newRequest({ claims: null, membership: null }, { "x-felexia-path": "/dashboard" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === "/login", "no session goes to /login");
  newRequest({ claims: null, membership: null }, { "x-felexia-path": "/shop/app" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === "/shop/connexion", "no session on /shop goes to /shop/connexion");
  newRequest({ claims: { sub: USER }, membership: null }, { "x-felexia-path": "/dashboard" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === "/onboarding/entreprise", "a session without company goes to onboarding");
  ok(state.getUser === 0, "the no-company branch does not add a getUser() call");
  newRequest({ claims: { sub: USER }, membership: null }, { "x-felexia-path": "/shop/app" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === "/shop/onboarding", "a session without company on /shop goes to /shop/onboarding");

  // 5. Shop-only, unchanged.
  newRequest({ ...erp, membership: { role: "admin", product: "shop" } }, { "x-felexia-path": "/dashboard" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === "/shop/app", "a shop-only company leaves the ERP (database path)");
  ok(!state.queries.some((query) => query.table === "organizations"), "…without an extra organizations query");
  newRequest(erp, { "x-felexia-path": "/dashboard", ...signedContext({ product: "shop" }) });
  ok(await redirectOf(auth.requireActiveWorkspace()) === "/shop/app", "a shop-only company leaves the ERP (proxy context path)");
  newRequest({ ...erp, membership: { role: "admin", product: "erp", shopAddon: true } }, { "x-felexia-path": "/dashboard" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === null, "an ERP company with the shop add-on stays in the ERP");
  newRequest({ ...erp, membership: { role: "admin", product: "shop" } }, { "x-felexia-path": "/shop/app" });
  ok(await redirectOf(auth.requireActiveWorkspace()) === null, "a shop-only company may open /shop");
  newRequest({ ...erp, membership: { role: "admin", product: "shop" } }, { "x-felexia-path": "/dashboard" });
  const standalone = auth.redirectShopOnlyCompany(ORG);
  ok(await redirectOf(standalone) === "/shop/app" && count("organizations") === 1, "redirectShopOnlyCompany without known flags reads the company once");
  await redirectOf(auth.redirectShopOnlyCompany(ORG));
  ok(count("organizations") === 1, "…and not again in the same request");

  // 6. Roles and module permissions, unchanged and read once.
  const restricted = { ...erp, membership: { role: "viewer", product: "erp" }, permissionCodes: ["achats.read"] } satisfies Scenario;
  newRequest(restricted, { "x-felexia-path": "/facturation/factures" });
  const denied = await redirectOf(auth.requireActiveWorkspace({ module: "ventes", level: "write" }));
  ok(denied !== null && denied.startsWith("error:Votre rôle ne permet pas de modifier"), `a role without the module right is refused (${denied})`);
  const deniedAgain = await redirectOf(auth.requireActiveWorkspace({ module: "ventes", level: "write" }));
  ok(deniedAgain === denied && count("role_permissions") === 1, "the same guard twice in a request is refused twice but reads the matrix once");
  newRequest({ ...erp, membership: { role: "admin", product: "erp" }, permissionCodes: [] }, { "x-felexia-path": "/facturation/factures" });
  ok(await redirectOf(auth.requireActiveWorkspace({ module: "ventes", level: "write" })) === null && count("role_permissions") === 0, "an administrator passes without a matrix read");
  newRequest({ ...erp, membership: { role: "viewer", product: "erp" }, permissionCodes: ["ventes.read"] }, { "x-felexia-path": "/facturation/factures" });
  ok(await redirectOf(auth.requireActiveWorkspace({ module: "ventes", level: "read" })) === null, "a role with the module right is allowed");

  // 7. Subscription data is passed through untouched (gating decisions stay in subscription-access).
  newRequest({ ...erp, subscription: { status: "expired", plan_code: "essentiel", trial_ends_at: "2020-01-01T00:00:00Z", current_period_end: "2020-01-01T00:00:00Z" } }, { "x-felexia-path": "/dashboard", ...signedContext() });
  const expired = await auth.requireActiveWorkspace();
  ok(expired.subscription?.status === "expired" && expired.subscription.planCode === "essentiel" && expired.subscription.trialEndsAt === "2020-01-01T00:00:00Z", "an expired subscription is reported as expired");
  newRequest({ ...erp, subscription: null }, { "x-felexia-path": "/dashboard" });
  ok((await auth.requireActiveWorkspace()).subscription === null, "no subscription row stays null (writes fail closed)");

  // 8. A write to a workspace table clears the request memo.
  newRequest(erp, { "x-felexia-path": "/dashboard" });
  const client = await (loader._load("@/lib/supabase/server", null, false) as { createClient: () => Promise<{ from: (t: string) => any; rpc: (n: string, a: object) => Promise<unknown> }> }).createClient(); // eslint-disable-line @typescript-eslint/no-explicit-any
  await auth.getActiveWorkspace();
  const before = count("organization_members");
  await client.from("organization_subscriptions").update({ plan_code: "pro" }).eq("organization_id", ORG);
  await auth.getActiveWorkspace();
  ok(count("organization_members") === before + 1, "a subscription write makes the next read in the same request reload the workspace");
  const afterReload = count("organization_members");
  await client.from("tiers").update({ name: "x" });
  await auth.getActiveWorkspace();
  ok(count("organization_members") === afterReload, "a write to an unrelated table keeps the memo");
  await client.from("organizations").select("name");
  await auth.getActiveWorkspace();
  ok(count("organization_members") === afterReload, "reads never clear the memo");
  await client.rpc("set_organization_logo", {});
  await auth.getActiveWorkspace();
  ok(count("organization_members") === afterReload + 1, "a company RPC clears the memo");

  // 9. Source-level guards.
  const { readFileSync } = await import("node:fs");
  const authSource = readFileSync("src/lib/auth.ts", "utf8");
  ok(!/auth\.getUser\(/.test(authSource), "auth.ts no longer calls the Auth server (getUser) for the workspace");
  const middleware = readFileSync("src/lib/supabase/middleware.ts", "utf8");
  ok(middleware.includes("WORKSPACE_CONTEXT_HEADERS.forEach((name) => request.headers.delete(name))"), "the proxy strips client-supplied identity headers first");

  console.log(`${checks} checks passed`);
}

main().catch((error) => { console.error(error); process.exit(1); });
