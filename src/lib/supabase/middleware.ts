import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";
import { issueWorkspaceContext, WORKSPACE_CONTEXT_HEADER, WORKSPACE_CONTEXT_HEADERS, WORKSPACE_CONTEXT_SIG_HEADER } from "@/lib/workspace-context";
import { getLaunchDestination } from "@/lib/launch-profile";
import { hasFullErpAccess } from "@/lib/launch-access";
import { isReadOnlyRole } from "@/lib/auth/roles";
import { getOperatorDestination, isOperatorPathAllowed, isOperatorRole, OPERATOR_ACCESS_ERROR } from "@/lib/auth/operator-access";
import { isCashierPathAllowed, isShopCashierRole } from "@shop/core";
import { hasValidSubscriptionAccess, SUBSCRIPTION_READ_ONLY_MESSAGE } from "@/lib/subscriptions/subscription-access";
import { isShopEnabled, isShopFixturePath, isShopPlatformPublicPath, isShopPublicPreviewPath, isShopStaticAssetPath, isShopSurfacePath, readShopDatabaseAccess, shopAccessDecision, shopCompanyMustLeaveErp, shopOnlyDestination, type ShopDatabaseAccess } from "@/lib/feature-flags/shop";

const SESSION_CACHE_HEADERS = ["cache-control", "expires", "pragma"] as const;

const MUTATION_FORM_PATH = /\/(?:new|nouveau|edit|modifier|paiement|affecter|affectations?)(?:\/|$)/i;

export function isMutationRequest(method: string): boolean {
  const verb = method.toUpperCase();
  return verb !== "GET" && verb !== "HEAD";
}

export function isMutationFormPath(pathname: string): boolean {
  return MUTATION_FORM_PATH.test(pathname);
}

/**
 * Membership (role + company) is required when the request can write, when a
 * shop-only company must leave the ERP, or when a GET still depends on the role
 * or the launch gate. A plain GET that none of those rules touch skips the query.
 */
export function needsMembershipLookup(method: string, pathname: string, search = ""): boolean {
  if (isMutationRequest(method) || isMutationFormPath(pathname)) return true;
  if (shopOnlyDestination(pathname)) return true;
  if (isShopSurfacePath(pathname)) return true;
  const requestedPath = `${pathname}${search}`;
  if (!pathname.startsWith("/api/") && getLaunchDestination(requestedPath)) return true;
  if (!isCashierPathAllowed(requestedPath, method) || !isOperatorPathAllowed(requestedPath, method)) return true;
  return false;
}

/** Subscription gating stays on forms and writes; other GET pages skip the query. */
export function needsSubscriptionLookup(method: string, pathname: string): boolean {
  return isMutationRequest(method) || isMutationFormPath(pathname);
}

function membershipRoleName(role: { name: string } | { name: string }[] | null | undefined): string | undefined {
  const value = Array.isArray(role) ? role[0] : role;
  return value?.name;
}

type MembershipOrganization = { id?: string; name?: string; slug?: string; product?: unknown; shop_addon?: boolean | null };

function membershipOrganization(
  organization: MembershipOrganization | MembershipOrganization[] | null | undefined,
): MembershipOrganization | null {
  if (!organization) return null;
  return Array.isArray(organization) ? organization[0] ?? null : organization;
}

function shopOnlyRedirectFromOrganization(
  organization: { product?: unknown; shop_addon?: boolean | null } | null,
  pathname: string,
): string | null {
  // A missing product column or an unreadable company row must not send ERP users away.
  if (!organization || !shopCompanyMustLeaveErp({ product: organization.product, shopAddon: organization.shop_addon })) return null;
  return shopOnlyDestination(pathname);
}

function redirectWithSession(
  url: URL,
  sessionResponse: NextResponse,
): NextResponse {
  const response = NextResponse.redirect(url);

  sessionResponse.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie);
  });

  SESSION_CACHE_HEADERS.forEach((headerName) => {
    const value = sessionResponse.headers.get(headerName);
    if (value) response.headers.set(headerName, value);
  });

  return response;
}

function hiddenShopResponse(
  request: NextRequest,
  sessionResponse: NextResponse,
  decision: "not_found" | "dashboard",
): NextResponse {
  if (decision === "dashboard") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectWithSession(url, sessionResponse);
  }
  const api = request.nextUrl.pathname.startsWith("/api/");
  const response = api
    ? NextResponse.json({ error: "Introuvable." }, { status: 404, headers: { "Cache-Control": "no-store" } })
    : new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  sessionResponse.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie);
  });
  SESSION_CACHE_HEADERS.forEach((headerName) => {
    const value = sessionResponse.headers.get(headerName);
    if (value) response.headers.set(headerName, value);
  });
  return response;
}

/** Public offer pages: visitors without a session read them; a signed-in shop-only company still leaves the ERP. */
export function isPublicOfferPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/essentiel" || path === "/pro";
}

function shopEntry(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  return path === "/shop" || path.startsWith("/shop/");
}

function shopPrintFixture(): boolean {
  return typeof process !== "undefined" && process.env.SHOP_PRINT_FIXTURE === "1";
}

/** Public previews, the print fixture, static shop files and the open marketing pages stay session-free. */
function shopSkipsSession(pathname: string): boolean {
  if (isShopStaticAssetPath(pathname)) return true;
  if (shopAccessDecision({ pathname, organizationId: null }) !== "allow") return false;
  if (isShopPublicPreviewPath(pathname) || isShopFixturePath(pathname) || isShopPlatformPublicPath(pathname)) return true;
  const path = pathname.replace(/\/+$/, "") || "/";
  return shopPrintFixture() && (path === "/shop/app" || path.startsWith("/shop/app/") || path === "/shop/onboarding");
}

/** Anonymous shop pages use the normal missing-page screen. APIs and mutations stop first. */
function hiddenAnonymousShop(
  request: NextRequest,
  sessionResponse: NextResponse,
  access: Pick<ShopDatabaseAccess, "publicEnabled"> = { publicEnabled: false },
): NextResponse | null {
  const hidden = shopAccessDecision({
    pathname: request.nextUrl.pathname,
    method: request.method,
    organizationId: null,
    publicEnabled: access.publicEnabled,
  });
  if (hidden !== "not_found") return null;
  const method = request.method.toUpperCase();
  if (request.nextUrl.pathname.startsWith("/api/") || (method !== "GET" && method !== "HEAD")) {
    return hiddenShopResponse(request, sessionResponse, "not_found");
  }
  const url = request.nextUrl.clone();
  url.pathname = "/__felexia-shop-hidden";
  url.search = "";
  const response = NextResponse.rewrite(url);
  sessionResponse.cookies.getAll().forEach((cookie) => {
    response.cookies.set(cookie);
  });
  SESSION_CACHE_HEADERS.forEach((headerName) => {
    const value = sessionResponse.headers.get(headerName);
    if (value) response.headers.set(headerName, value);
  });
  return response;
}

function withShopDocumentCache(response: NextResponse, pathname: string): NextResponse {
  if (!shopEntry(pathname)) return response;
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  return response;
}

export async function updateSession(request: NextRequest) {
  // The public home must not initialize Auth: an expired cookie can otherwise
  // start a background token refresh even without calling getUser().
  const pathname = request.nextUrl.pathname;
  request.headers.set("x-felexia-path", pathname);
  // Never trust a client-supplied identity header: drop them before anything is forwarded.
  WORKSPACE_CONTEXT_HEADERS.forEach((name) => request.headers.delete(name));
  let supabaseResponse = NextResponse.next({ request });
  if (pathname === "/") return withShopDocumentCache(supabaseResponse, pathname);
  // The print fixture normally skips the session. This cookie makes /shop/app
  // take the same request-cookie rebuild a signed-in production session does.
  if (shopPrintFixture() && request.cookies.get("felexia-shop-test-session")?.value === "1") {
    request.cookies.set("sb-access-token", "refreshed-token");
    const refreshed = NextResponse.next({ request });
    refreshed.cookies.set("sb-access-token", "refreshed-token", { path: "/", httpOnly: true, sameSite: "lax" });
    return withShopDocumentCache(refreshed, pathname);
  }
  if (shopSkipsSession(pathname)) return withShopDocumentCache(supabaseResponse, pathname);
  const env = getEnv();

  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    // Without a session there is no company to allow, so the unfinished shop stays hidden.
    if (isShopSurfacePath(pathname)) return hiddenAnonymousShop(request, supabaseResponse) ?? supabaseResponse;
    return supabaseResponse;
  }

  const supabase = createServerClient(
    env.supabaseUrl,
    env.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([name, value]) => {
            supabaseResponse.headers.set(name, value);
          });
        },
      },
    },
  );

  try {
    const { data: claimsData } = await supabase.auth.getClaims();
    const userId = typeof claimsData?.claims?.sub === "string" && claimsData.claims.sub ? claimsData.claims.sub : null;
    const user = userId ? { id: userId } : null;
    const database = isShopSurfacePath(pathname) ? await readShopDatabaseAccess(supabase) : { enabled: false, publicEnabled: false };
    if (!user && shopAccessDecision({
      pathname,
      method: request.method,
      organizationId: null,
      publicEnabled: database.publicEnabled,
    }) === "allow" && (isShopPlatformPublicPath(pathname) || isShopStaticAssetPath(pathname))) {
      return supabaseResponse;
    }

    if (!user && isPublicOfferPath(pathname)) return supabaseResponse;

    if (!user && pathname !== "/login") {
      const hiddenShop = hiddenAnonymousShop(request, supabaseResponse, database);
      if (hiddenShop) return hiddenShop;
      if (pathname.startsWith("/api/")) {
        const response = NextResponse.json({ error: "Non authentifié." }, { status: 401, headers: { "Cache-Control": "no-store" } });
        supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
        return response;
      }
      const url = request.nextUrl.clone();
      url.pathname = shopEntry(pathname) ? "/shop/connexion" : "/login";
      url.search = `?next=${encodeURIComponent(`${pathname}${request.nextUrl.search}`)}`;
      return redirectWithSession(url, supabaseResponse);
    }

    const requestedPath = `${pathname}${request.nextUrl.search}`;
    const loadMembership = Boolean(user) && needsMembershipLookup(request.method, pathname, request.nextUrl.search);
    const { data: activeMembership, error: membershipError } = user && loadMembership
      ? await supabase.from("organization_members")
        .select("organization_id, role:roles(name), organization:organizations(id, name, slug, product, shop_addon)")
        .eq("user_id", user.id).eq("status", "active")
        .limit(1).maybeSingle()
      : { data: null, error: null };
    const membership = activeMembership as {
      organization_id?: string;
      role?: { name: string } | { name: string }[] | null;
      organization?: MembershipOrganization | MembershipOrganization[] | null;
    } | null;
    const activeRoleName = membershipRoleName(membership?.role);
    const memberOrganization = membershipOrganization(membership?.organization);
    const shopEnabled = Boolean(user) && isShopEnabled({
      organizationId: activeMembership?.organization_id ?? null,
      userId: user?.id ?? null,
      databaseEnabled: database.enabled,
    });
    if (user) {
      const hidden = shopAccessDecision({
        pathname,
        method: request.method,
        organizationId: activeMembership?.organization_id ?? null,
        userId: user.id,
        databaseEnabled: database.enabled,
        publicEnabled: database.publicEnabled,
      });
      if (hidden !== "allow") return hiddenShopResponse(request, supabaseResponse, hidden);
      const destination = shopOnlyRedirectFromOrganization(memberOrganization, pathname);
      if (destination) {
        const url = request.nextUrl.clone();
        url.pathname = destination;
        url.search = "";
        return redirectWithSession(url, supabaseResponse);
      }
    }
    if (shopEnabled && isShopCashierRole(activeRoleName) && !isCashierPathAllowed(requestedPath, request.method)) {
      if (request.method !== "GET" && request.method !== "HEAD" || pathname.startsWith("/api/")) {
        const response = NextResponse.json({ error: "Ce profil caissier reste sur la caisse.", code: "CASHIER_ACCESS_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store" } });
        supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
        return response;
      }
      const url = request.nextUrl.clone();
      url.pathname = shopEntry(pathname) ? "/shop/app" : "/boutique";
      url.search = "";
      return redirectWithSession(url, supabaseResponse);
    }
    if (user && isOperatorRole(activeRoleName) && !isOperatorPathAllowed(requestedPath, request.method)) {
      if (request.method !== "GET" && request.method !== "HEAD" || pathname.startsWith("/api/")) {
        const response = NextResponse.json({ error: OPERATOR_ACCESS_ERROR, code: "OPERATOR_ACCESS_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store" } });
        supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
        return response;
      }
      const url = request.nextUrl.clone();
      url.pathname = shopEntry(pathname) ? "/shop/app" : (getOperatorDestination(requestedPath) ?? "/dashboard");
      url.search = "";
      return redirectWithSession(url, supabaseResponse);
    }

    // Database RLS is the authority. This guard also keeps read-only members
    // out of forms that they cannot submit, including Server Action POSTs.
    const mutationRequest = isMutationRequest(request.method);
    const mutationForm = isMutationFormPath(pathname);
    const personalSettings = ["/parametres/profil", "/parametres/preferences", "/parametres/securite"]
      .includes(pathname.replace(/\/+$/, ""));
    if (user && (mutationRequest || mutationForm)) {
      if (membershipError || (isReadOnlyRole(activeRoleName) && !personalSettings)) {
        if (mutationRequest) {
          const response = NextResponse.json(
            { error: "Votre accès est en lecture seule. Contactez votre administrateur pour modifier ces données.", code: "READ_ONLY_ACCESS" },
            { status: 403, headers: { "Cache-Control": "no-store" } },
          );
          supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
          return response;
        }
        const url = request.nextUrl.clone();
        url.pathname = shopEntry(pathname) ? "/shop/app" : "/dashboard";
        url.search = "";
        return redirectWithSession(url, supabaseResponse);
      }
    }

    const businessPath = /^\/(?:facturation|achats|tiers|tresorerie|articles|vente|ventes|stock|rh|documents|agenda|outils|rapports|comptabilite|boutique)(?:\/|$)/.test(pathname);
    if (user && activeMembership?.organization_id && businessPath && needsSubscriptionLookup(request.method, pathname)) {
      const { data: subscription, error: subscriptionError } = await supabase
        .from("organization_subscriptions")
        .select("status, trial_ends_at, trial_end, current_period_end")
        .eq("organization_id", activeMembership.organization_id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (subscriptionError || !hasValidSubscriptionAccess(subscription)) {
        if (mutationRequest) {
          const response = NextResponse.json(
            { error: SUBSCRIPTION_READ_ONLY_MESSAGE, code: "SUBSCRIPTION_WRITE_REQUIRED" },
            { status: 403, headers: { "Cache-Control": "no-store" } },
          );
          supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
          return response;
        }
        const url = request.nextUrl.clone();
        url.pathname = "/dashboard";
        url.search = "?notice=subscription_read_only";
        return redirectWithSession(url, supabaseResponse);
      }
    }

    const launchDestination = pathname.startsWith("/api/") ? null : getLaunchDestination(requestedPath);
    if (user && launchDestination) {
      // The organisation comes from the authenticated membership, never a query
      // parameter, user metadata or a client-supplied interface preference.
      const membership = activeMembership;
      const fullAccess = membership?.organization_id
        ? await hasFullErpAccess(membership.organization_id, supabase)
        : false;
      if (!fullAccess) {
        if (request.method !== "GET" && request.method !== "HEAD") {
          const response = NextResponse.json(
            { error: "Ce module est inclus dans l’offre PRO.", code: "PRO_PLAN_REQUIRED" },
            { status: 403 },
          );
          supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
          return response;
        }
        const url = request.nextUrl.clone();
        url.pathname = membership ? launchDestination : "/onboarding/entreprise";
        url.search = "";
        return redirectWithSession(url, supabaseResponse);
      }
    }

    // Hand the already-resolved identity to the page (signed, see workspace-context.ts).
    if (user && activeMembership?.organization_id && memberOrganization?.id && !pathname.startsWith("/api/")) {
      const issued = issueWorkspaceContext({
        uid: user.id,
        email: typeof claimsData?.claims?.email === "string" ? claimsData.claims.email : null,
        orgId: memberOrganization.id,
        orgName: memberOrganization.name ?? "",
        orgSlug: memberOrganization.slug ?? "",
        role: activeRoleName ?? null,
        product: memberOrganization.product,
        shopAddon: memberOrganization.shop_addon ?? null,
      });
      if (issued) {
        request.headers.set(WORKSPACE_CONTEXT_HEADER, issued.payload);
        request.headers.set(WORKSPACE_CONTEXT_SIG_HEADER, issued.sig);
        // NextResponse.next({ request }) snapshots the headers: rebuild it and keep the session cookies.
        const forwarded = NextResponse.next({ request });
        supabaseResponse.cookies.getAll().forEach((cookie) => forwarded.cookies.set(cookie));
        SESSION_CACHE_HEADERS.forEach((headerName) => {
          const value = supabaseResponse.headers.get(headerName);
          if (value) forwarded.headers.set(headerName, value);
        });
        supabaseResponse = forwarded;
      }
    }

    return withShopDocumentCache(supabaseResponse, pathname);
  } catch {
    if (isPublicOfferPath(pathname)) return supabaseResponse;
    if (pathname !== "/login") {
      const hiddenShop = hiddenAnonymousShop(request, supabaseResponse);
      if (hiddenShop) return hiddenShop;
      const url = request.nextUrl.clone();
      url.pathname = shopEntry(pathname) ? "/shop/connexion" : "/login";
      url.search = `?next=${encodeURIComponent(`${pathname}${request.nextUrl.search}`)}`;
      return redirectWithSession(url, supabaseResponse);
    }
    return supabaseResponse;
  }
}
