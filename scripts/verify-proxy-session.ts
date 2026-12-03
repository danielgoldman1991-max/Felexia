// Proxy session: auth redirects, shop-only and subscription gates, fewer Supabase round-trips.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module from "node:module";
import { NextRequest } from "next/server";

const USER = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";

type Scenario = {
  claims: { sub: string } | null;
  role?: string;
  product?: string | null;
  shopAddon?: boolean | null;
  subscription?: { status: string; trial_ends_at?: string | null; current_period_end?: string | null } | null;
  planCode?: string;
};

const state: { scenario: Scenario; tables: string[]; getUser: number; getClaims: number } = {
  scenario: { claims: null },
  tables: [],
  getUser: 0,
  getClaims: 0,
};

function chain(table: string, result: unknown) {
  const query = {
    select() { return query; },
    eq() { return query; },
    order() { return query; },
    limit() { return query; },
    maybeSingle: async () => ({ data: result, error: null }),
  };
  return query;
}

const loader = Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown };
const originalLoad = loader._load;
loader._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === "server-only") return {};
  if (request === "@supabase/ssr") {
    return {
      createServerClient() {
        return {
          auth: {
            getClaims: async () => {
              state.getClaims += 1;
              return { data: { claims: state.scenario.claims }, error: null };
            },
            getUser: async () => {
              state.getUser += 1;
              throw new Error("getUser should not be called from the proxy");
            },
          },
          from(table: string) {
            state.tables.push(table);
            const scenario = state.scenario;
            if (table === "organization_members") {
              if (!scenario.claims) return chain(table, null);
              return chain(table, {
                organization_id: ORG,
                role: { name: scenario.role ?? "admin" },
                organization: { id: ORG, name: "Fixture SARL", slug: "fixture", product: scenario.product ?? "erp", shop_addon: scenario.shopAddon ?? false },
              });
            }
            if (table === "organizations") {
              throw new Error("organizations must be joined on organization_members, not queried separately");
            }
            if (table === "organization_subscriptions") {
              if (scenario.subscription === null) return chain(table, null);
              return chain(table, {
                status: scenario.subscription?.status ?? "trialing",
                trial_ends_at: scenario.subscription?.trial_ends_at ?? "2099-01-01T00:00:00.000Z",
                trial_end: scenario.subscription?.trial_ends_at ?? "2099-01-01T00:00:00.000Z",
                current_period_end: scenario.subscription?.current_period_end ?? "2099-01-01T00:00:00.000Z",
                plan_code: scenario.planCode ?? "essentiel",
              });
            }
            return chain(table, null);
          },
        };
      },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "build-only-placeholder";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "build-only-placeholder";

let checks = 0;
function ok(condition: boolean, label: string) {
  assert.equal(condition, true, label);
  checks += 1;
  console.log(`ok - ${label}`);
}

function reset(scenario: Scenario) {
  state.scenario = scenario;
  state.tables = [];
  state.getUser = 0;
  state.getClaims = 0;
}

let updateSession: (request: NextRequest) => Promise<Response>;

async function run(path: string, init?: { method?: string; headers?: Record<string, string> }) {
  return updateSession(new NextRequest(`https://www.felexia.pro${path}`, { method: init?.method ?? "GET", headers: init?.headers }));
}

/** Request headers the proxy forwards to the page (NextResponse.next({ request }) overrides). */
function forwarded(response: Response, name: string) {
  return response.headers.get(`x-middleware-request-${name}`);
}

function locationOf(response: Response) {
  return response.headers.get("location") ?? "";
}

async function main() {
  const session = await import("../src/lib/supabase/middleware");
  updateSession = session.updateSession;
  const { needsMembershipLookup, needsSubscriptionLookup, isPublicOfferPath } = session;
  const middleware = readFileSync("src/lib/supabase/middleware.ts", "utf8");
  const sidebar = readFileSync("src/components/layout/sidebar.tsx", "utf8");
  ok(middleware.includes("getClaims()") && !/auth\.getUser\(/.test(middleware), "the proxy authenticates with getClaims(), not getUser()");
  ok(middleware.includes("organization:organizations(id, name, slug, product, shop_addon)"), "membership and organization rows are loaded in one query");
  ok(middleware.includes("needsMembershipLookup") && middleware.includes("needsSubscriptionLookup"), "GET pages can skip membership or subscription when they are not needed");
  ok((sidebar.match(/<Link prefetch=\{false\}/g) ?? []).length >= 7, "sidebar links disable viewport prefetch");
  ok(readFileSync("src/components/layout/essential-create-menu.tsx", "utf8").includes("prefetch={false}"), "the create menu disables viewport prefetch");
  ok(readFileSync("src/components/layout/quick-create-menu.tsx", "utf8").includes("prefetch={false}"), "the quick-create menu disables viewport prefetch");

  ok(isPublicOfferPath("/pro") && isPublicOfferPath("/essentiel") && !isPublicOfferPath("/dashboard"), "public offer paths are /pro and /essentiel");
  ok(needsSubscriptionLookup("GET", "/tiers/clients") === false, "a clients list GET does not look up the subscription");
  ok(needsSubscriptionLookup("GET", "/tiers/new") === true, "the new-client form still looks up the subscription");
  ok(needsSubscriptionLookup("POST", "/tiers/clients") === true, "a write still looks up the subscription");
  ok(needsMembershipLookup("GET", "/dashboard") === true, "ERP pages still load membership so a shop-only company leaves the ERP");
  ok(needsMembershipLookup("GET", "/pro") === true, "a signed-in shop-only company still leaves /pro");
  ok(needsMembershipLookup("POST", "/tiers/new") === true, "writes still load membership");

  // Anonymous security
  reset({ claims: null });
  for (const path of ["/pro", "/essentiel"]) {
    const response = await run(path);
    ok(response.status === 200 && !locationOf(response), `anonymous ${path} stays on the page (status ${response.status})`);
    ok(state.getUser === 0, `anonymous ${path} does not call getUser()`);
  }
  for (const path of ["/dashboard", "/tiers/clients", "/facturation/factures"]) {
    reset({ claims: null });
    const response = await run(path);
    ok(response.status === 307 && locationOf(response).includes("/login"), `anonymous ${path} redirects to /login`);
    ok(state.tables.length === 0, `anonymous ${path} does not query membership or subscriptions`);
  }

  // Authenticated ERP user, list page: membership+org join, no subscription, no organizations table.
  reset({ claims: { sub: USER }, role: "admin", product: "erp" });
  const dashboard = await run("/dashboard");
  ok(dashboard.status === 200 && !locationOf(dashboard), "an authenticated ERP user reaches /dashboard");
  ok(state.getClaims >= 1 && state.getUser === 0, "an authenticated GET uses getClaims() only");
  ok(state.tables.filter((table) => table === "organization_members").length === 1, "the dashboard loads membership once");
  ok(!state.tables.includes("organizations"), "the dashboard does not query organizations separately");
  ok(!state.tables.includes("organization_subscriptions"), "the dashboard does not look up the subscription");

  reset({ claims: { sub: USER }, role: "admin", product: "erp" });
  const clients = await run("/tiers/clients");
  ok(clients.status === 200 && !locationOf(clients), "an authenticated ERP user reaches the clients list");
  ok(!state.tables.includes("organization_subscriptions"), "the clients list does not look up the subscription");

  // Shop-only company leaves the ERP, including public offer pages.
  reset({ claims: { sub: USER }, role: "admin", product: "shop" });
  const shopDashboard = await run("/dashboard");
  ok(shopDashboard.status === 307 && locationOf(shopDashboard).includes("/shop/app"), "a shop-only company leaves /dashboard for /shop/app");
  ok(!state.tables.includes("organizations"), "shop-only redirect uses the joined organization row");

  reset({ claims: { sub: USER }, role: "admin", product: "shop" });
  const shopOffer = await run("/pro");
  ok(shopOffer.status === 307 && locationOf(shopOffer).includes("/shop/app"), "a signed-in shop-only company leaves /pro for /shop/app");

  // Subscription gating: forms and writes only.
  const expired = { status: "trialing", trial_ends_at: "2020-01-01T00:00:00.000Z", current_period_end: "2020-01-01T00:00:00.000Z" };
  reset({ claims: { sub: USER }, role: "admin", product: "erp", subscription: expired });
  const expiredList = await run("/tiers/clients");
  ok(expiredList.status === 200 && !locationOf(expiredList), "an expired subscription still opens the clients list (GET, not a form)");
  ok(!state.tables.includes("organization_subscriptions"), "the clients list skipped the subscription query");

  reset({ claims: { sub: USER }, role: "admin", product: "erp", subscription: expired });
  const expiredForm = await run("/tiers/new");
  ok(expiredForm.status === 307 && locationOf(expiredForm).includes("notice=subscription_read_only"), "an expired subscription cannot open the new-client form");
  ok(state.tables.includes("organization_subscriptions"), "the new-client form looks up the subscription");

  reset({ claims: { sub: USER }, role: "admin", product: "erp", subscription: expired });
  const expiredWrite = await run("/tiers/new", { method: "POST" });
  ok(expiredWrite.status === 403, "an expired subscription cannot POST a form (status 403)");
  const expiredBody = await expiredWrite.json() as { code?: string };
  ok(expiredBody.code === "SUBSCRIPTION_WRITE_REQUIRED", "the write is rejected with SUBSCRIPTION_WRITE_REQUIRED");

  const active = { status: "trialing", trial_ends_at: "2099-01-01T00:00:00.000Z", current_period_end: "2099-01-01T00:00:00.000Z" };
  reset({ claims: { sub: USER }, role: "admin", product: "erp", subscription: active, planCode: "essentiel" });
  const activeForm = await run("/tiers/new");
  ok(activeForm.status === 200 && !locationOf(activeForm), "a valid subscription can open the new-client form");

  // Read-only role cannot open forms.
  reset({ claims: { sub: USER }, role: "viewer", product: "erp", subscription: active });
  const viewerForm = await run("/tiers/new");
  ok(viewerForm.status === 307 && locationOf(viewerForm).includes("/dashboard"), "a read-only member cannot open a form");

  // Operator kept off a disallowed GET page.
  reset({ claims: { sub: USER }, role: "operator", product: "erp" });
  const operatorSettings = await run("/parametres/entreprise");
  ok(operatorSettings.status === 307 && locationOf(operatorSettings).includes("/dashboard"), "an operator is redirected away from company settings");

  // Signed identity handed to the page, and never taken from the client.
  const { readWorkspaceContext, issueWorkspaceContext } = await import("../src/lib/workspace-context");
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  reset({ claims: { sub: USER }, role: "admin", product: "erp" });
  const noSecret = await run("/dashboard");
  ok(forwarded(noSecret, "x-felexia-ctx") === null, "without the server secret the proxy forwards no identity (the page keeps its DB path)");
  ok(issueWorkspaceContext({ uid: USER, email: null, orgId: ORG, orgName: "x", orgSlug: "x", role: "admin", product: "erp", shopAddon: false }) === null, "no secret, no signed context");

  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-secret-not-real";
  reset({ claims: { sub: USER }, role: "accountant", product: "erp" });
  const withCtx = await run("/dashboard");
  const ctx = readWorkspaceContext(forwarded(withCtx, "x-felexia-ctx"), forwarded(withCtx, "x-felexia-ctx-sig"));
  ok(ctx?.uid === USER && ctx.orgId === ORG && ctx.role === "accountant" && ctx.orgName === "Fixture SARL", "the page receives the user, company and role the proxy resolved");
  ok(state.getUser === 0 && !state.tables.includes("organizations"), "building the context adds no getUser() and no extra table read");

  const forgedPayload = Buffer.from(JSON.stringify({ v: 1, uid: "99999999-9999-4999-8999-999999999999", email: null, orgId: "88888888-8888-4888-8888-888888888888", orgName: "Evil", orgSlug: "evil", role: "owner", product: "erp", shopAddon: false, iat: Date.now() })).toString("base64url");
  reset({ claims: { sub: USER }, role: "viewer", product: "erp" });
  const spoofed = await run("/dashboard", { headers: { "x-felexia-ctx": forgedPayload, "x-felexia-ctx-sig": "forged" } });
  const spoofedCtx = readWorkspaceContext(forwarded(spoofed, "x-felexia-ctx"), forwarded(spoofed, "x-felexia-ctx-sig"));
  ok(spoofedCtx?.uid === USER && spoofedCtx.role === "viewer" && forwarded(spoofed, "x-felexia-ctx") !== forgedPayload, "a client-supplied identity header is replaced by the proxy's own, never forwarded");

  reset({ claims: null });
  const anonSpoof = await run("/dashboard", { headers: { "x-felexia-ctx": forgedPayload, "x-felexia-ctx-sig": "forged" } });
  ok(anonSpoof.status === 307 && locationOf(anonSpoof).includes("/login"), "an anonymous request with forged identity headers still goes to /login");
  reset({ claims: null });
  const publicSpoof = await run("/pro", { headers: { "x-felexia-ctx": forgedPayload, "x-felexia-ctx-sig": "forged" } });
  ok(publicSpoof.status === 200 && forwarded(publicSpoof, "x-felexia-ctx") === null, "a forged header on a public page is dropped, not forwarded");

  const now = Date.now();
  const issued = issueWorkspaceContext({ uid: USER, email: null, orgId: ORG, orgName: "x", orgSlug: "x", role: "admin", product: "erp", shopAddon: false }, now)!;
  ok(readWorkspaceContext(issued.payload, issued.sig, now + 1000) !== null, "a fresh signed context is accepted");
  ok(readWorkspaceContext(issued.payload, issued.sig, now + 121_000) === null, "an expired context (over 2 minutes) is refused");
  ok(readWorkspaceContext(issued.payload, `${issued.sig.slice(0, -2)}xx`, now) === null, "a context with a wrong signature is refused");
  const tampered = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(issued.payload, "base64url").toString()), role: "owner" })).toString("base64url");
  ok(readWorkspaceContext(tampered, issued.sig, now) === null, "a tampered payload with the original signature is refused");
  process.env.SUPABASE_SERVICE_ROLE_KEY = "another-secret";
  ok(readWorkspaceContext(issued.payload, issued.sig, now) === null, "a context signed with another secret is refused");
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  console.log(`${checks} checks passed`);
}

main().catch((error) => { console.error(error); process.exit(1); });
