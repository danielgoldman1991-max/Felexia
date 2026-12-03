import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getEnv } from "@/lib/env";
import { getEnabledModulesForPlan, normalizePlanCode, type PlanCode } from "@/lib/subscriptions/plans";
import { shopCompanyMustLeaveErp, shopOnlyDestination } from "@/lib/feature-flags/shop";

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

export async function getActiveWorkspace(): Promise<ActiveWorkspace | null> {
  if (!hasSupabaseConfig()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const [{ data: profile }, { data: membership, error: membershipError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name,email")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("organization_members")
        .select(
          "organization:organizations(id,name,slug), role:roles(name)",
        )
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle(),
    ]);

  if (membershipError || !membership?.organization) {
    return null;
  }

  const organization = Array.isArray(membership.organization)
    ? membership.organization[0]
    : membership.organization;
  const role = Array.isArray(membership.role) ? membership.role[0] : membership.role;

  if (!organization) {
    return null;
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
  const [subscription, storedModules] = await Promise.all([loadSubscription(), loadStoredModules()]);

  const enabledModules = Array.from(new Set([
    ...(subscription ? getEnabledModulesForPlan(subscription.planCode) : []),
    ...storedModules,
  ]));

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
    organization,
    role: role?.name ?? null,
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

/** Shop-only companies cannot render an ERP page. An add-on on an ERP company stays. */
export async function redirectShopOnlyCompany(organizationId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("organizations").select("product, shop_addon").eq("id", organizationId).maybeSingle();
    if (error || !data) return;
    if (shopCompanyMustLeaveErp({ product: data.product, shopAddon: data.shop_addon })) redirect("/shop/app");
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
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect(shop ? "/shop/onboarding" : "/onboarding/entreprise");
    }
    redirect(shop ? "/shop/connexion" : "/login");
  }

  const path = await requestPath();
  if (path && shopOnlyDestination(path)) await redirectShopOnlyCompany(workspace.organization.id);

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
