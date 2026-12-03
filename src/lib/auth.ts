import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEnv } from "@/lib/env";
import { getEnabledModulesForPlan, normalizePlanCode, type PlanCode } from "@/lib/subscriptions/plans";
import { shopCompanyMustLeaveErp, shopOnlyDestination } from "@/lib/feature-flags/shop";
import { memoizeForRequest } from "@/lib/workspace-memo";
import { readWorkspaceContext, WORKSPACE_CONTEXT_HEADER, WORKSPACE_CONTEXT_SIG_HEADER } from "@/lib/workspace-context";

export type ActiveWorkspace = {
  userId: string;
  email: string | null;
  profile: {
    full_name: string | null;
    email: string | null;
  } | null;
  organization: {
    id: string;
    name: string;
    slug: string;
    /** Present when the load already read them: lets the shop-only check skip a query. */
    product?: unknown;
    shopAddon?: boolean | null;
  };
  role: string | null;
  subscription: {
    status: string;
    planCode: PlanCode;
    planSlug: string;
    trialStartedAt: string | null;
    trialEndsAt: string | null;
    currentPeriodEnd: string | null;
  } | null;
  enabledModules: string[];
};

export function hasSupabaseConfig() {
  const env = getEnv();
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

export async function getCurrentUser() {
  if (!hasSupabaseConfig()) {
    return null;
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

/** One workspace load per request: layout, page and data helpers share it. */
export function getActiveWorkspace(): Promise<ActiveWorkspace | null> {
  return memoizeForRequest("workspace", loadActiveWorkspace);
}

async function trustedProxyContext() {
  try {
    const headerStore = await headers();
    return readWorkspaceContext(
      headerStore.get(WORKSPACE_CONTEXT_HEADER),
      headerStore.get(WORKSPACE_CONTEXT_SIG_HEADER),
    );
  } catch {
    return null;
  }
}

async function loadActiveWorkspace(): Promise<ActiveWorkspace | null> {
  if (!hasSupabaseConfig()) {
    return null;
  }

  const supabase = await createClient();
  const context = await trustedProxyContext();

  let userId: string;
  let email: string | null;
  let organization: ActiveWorkspace["organization"];
  let roleName: string | null;
  let profilePromise: PromiseLike<{ data: ActiveWorkspace["profile"] }>;

  if (context) {
    // The proxy already verified the session and read the membership for this very request.
    userId = context.uid;
    email = context.email;
    organization = {
      id: context.orgId,
      name: context.orgName,
      slug: context.orgSlug,
      product: context.product,
      shopAddon: context.shopAddon,
    };
    roleName = context.role;
    profilePromise = supabase.from("profiles").select("full_name,email").eq("id", userId).maybeSingle();
  } else {
    const { data: claimsData } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    if (typeof sub !== "string" || !sub) return null;
    userId = sub;
    email = typeof claimsData?.claims?.email === "string" ? claimsData.claims.email : null;

    const [{ data: profile }, { data: membership, error: membershipError }] =
      await Promise.all([
        supabase.from("profiles").select("full_name,email").eq("id", userId).maybeSingle(),
        supabase
          .from("organization_members")
          .select("organization:organizations(id,name,slug,product,shop_addon), role:roles(name)")
          .eq("user_id", userId)
          .eq("status", "active")
          .limit(1)
          .maybeSingle(),
      ]);
    if (membershipError || !membership?.organization) return null;
    const rawOrganization = (Array.isArray(membership.organization) ? membership.organization[0] : membership.organization) as
      { id: string; name: string; slug: string; product?: unknown; shop_addon?: boolean | null } | undefined;
    if (!rawOrganization) return null;
    const rawRole = Array.isArray(membership.role) ? membership.role[0] : membership.role;
    organization = {
      id: rawOrganization.id,
      name: rawOrganization.name,
      slug: rawOrganization.slug,
      product: rawOrganization.product,
      shopAddon: rawOrganization.shop_addon ?? null,
    };
    roleName = rawRole?.name ?? null;
    profilePromise = Promise.resolve({ data: profile as ActiveWorkspace["profile"] });
  }

  // Subscription and stored modules only depend on the organization: one
  // round trip instead of two. Each read keeps its own failure handling.
  const loadSubscription = async () => {
    try {
      const { data: sub, error: subscriptionError } = await supabase
        .from("organization_subscriptions")
        .select("status, plan_code, trial_started_at, trial_start, trial_ends_at, trial_end, current_period_end")
        .eq("organization_id", organization.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (subscriptionError) throw new Error(subscriptionError.code);
      if (!sub) return null;
      const planCode = normalizePlanCode(sub.plan_code);
      return {
        status: sub.status,
        planCode,
        planSlug: planCode,
        trialStartedAt: sub.trial_started_at ?? sub.trial_start ?? null,
        trialEndsAt: sub.trial_ends_at ?? sub.trial_end ?? null,
        currentPeriodEnd: sub.current_period_end ?? null,
      };
    } catch {
      // Keep reads available during an outage; mutation guards fail closed on null.
      console.error("[workspace] subscription could not be loaded", { organizationId: organization.id });
      return null;
    }
  };
  const loadStoredModules = async () => {
    try {
      const { data: moduleRows } = await supabase
        .from("organization_modules")
        .select("module_key")
        .eq("organization_id", organization.id)
        .eq("enabled", true);
      return moduleRows?.map((row) => row.module_key as string) ?? [];
    } catch {
      return [] as string[];
    }
  };
  const [subscription, storedModules, { data: profile }] = await Promise.all([loadSubscription(), loadStoredModules(), profilePromise]);

  const enabledModules = Array.from(new Set([
    ...(subscription ? getEnabledModulesForPlan(subscription.planCode) : []),
    ...storedModules,
  ]));

  return {
    userId,
    email,
    profile: (profile as ActiveWorkspace["profile"]) ?? null,
    organization,
    role: roleName,
    subscription,
    enabledModules,
  };
}

async function requestPath(): Promise<string> {
  try {
    const headerStore = await headers();
    const raw = headerStore.get("x-felexia-path") ?? headerStore.get("next-url") ?? headerStore.get("referer") ?? "";
    const path = raw.startsWith("http") ? new URL(raw).pathname : raw;
    return path.startsWith("/") ? path : "";
  } catch {
    return "";
  }
}

async function shopRequest(): Promise<boolean> {
  const path = await requestPath();
  return path === "/shop" || path.startsWith("/shop/");
}

/**
 * Shop-only companies cannot render an ERP page. An add-on on an ERP company stays.
 * `known` carries the product flags a workspace load already read; otherwise one
 * query runs, once per request.
 */
export async function redirectShopOnlyCompany(
  organizationId: string,
  known?: { product?: unknown; shopAddon?: boolean | null },
): Promise<void> {
  try {
    const flags = known && known.product !== undefined
      ? known
      : await memoizeForRequest(`shop-flags:${organizationId}`, async () => {
        const supabase = await createClient();
        const { data, error } = await supabase.from("organizations").select("product, shop_addon").eq("id", organizationId).maybeSingle();
        if (error || !data) return null;
        return { product: data.product as unknown, shopAddon: data.shop_addon as boolean | null };
      });
    if (!flags) return;
    if (shopCompanyMustLeaveErp({ product: flags.product, shopAddon: flags.shopAddon })) redirect("/shop/app");
  } catch (error) {
    const digest = typeof error === "object" && error !== null && "digest" in error ? String((error as { digest?: string }).digest) : "";
    if (digest.includes("NEXT_REDIRECT")) throw error;
  }
}

export async function requireActiveWorkspace(options?: { module?: import("@/lib/auth/module-catalog").ModuleKey; modules?: import("@/lib/auth/module-catalog").ModuleKey[]; level?: "read" | "write" }) {
  const workspace = await getActiveWorkspace();

  if (!workspace) {
    // Distingue « pas de session » de « session sans organisation » :
    // un utilisateur authentifié sans organisation (ex. nouveau compte
    // Google) doit être envoyé vers l'onboarding, jamais vers /login.
    // A request that entered through /shop stays on the shop.
    const shop = await shopRequest();
    // getActiveWorkspace() returned null: a session without a company still has valid claims.
    const user = await getCurrentUser();

    if (user) {
      redirect(shop ? "/shop/onboarding" : "/onboarding/entreprise");
    }
    redirect(shop ? "/shop/connexion" : "/login");
  }

  const path = await requestPath();
  if (path && shopOnlyDestination(path)) await redirectShopOnlyCompany(workspace.organization.id, {
    product: workspace.organization.product,
    shopAddon: workspace.organization.shopAddon,
  });

  if (options?.module || options?.modules?.length) {
    const permission = await import("@/lib/auth/module-permission");
    const level = options.level ?? "read";
    const denied = options.modules?.length
      ? await permission.moduleAccessErrorAny(workspace, options.modules, level)
      : await permission.moduleAccessError(workspace, options.module!, level);
    if (denied) throw new Error(denied);
  }

  return workspace;
}
