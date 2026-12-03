import { cache } from "react";

/**
 * Per-request memo for the workspace reads (identity, company, role, permissions).
 *
 * React `cache()` scopes the store to one server request, so the layout, the page
 * and every data helper of a request share one load instead of repeating
 * 4-5 sequential round trips each time they call `requireActiveWorkspace()`.
 *
 * A write to a table that feeds the workspace clears the store (see
 * `trackWorkspaceMutations`), so a server action that renames the company, changes a
 * role or starts a plan never re-renders the page from a stale copy.
 */
type Store = { entries: Map<string, Promise<unknown>> };

const requestStore = cache((): Store => ({ entries: new Map() }));

export function memoizeForRequest<T>(key: string, load: () => Promise<T>): Promise<T> {
  const store = requestStore();
  const hit = store.entries.get(key);
  if (hit) return hit as Promise<T>;
  const pending = load();
  store.entries.set(key, pending);
  // A failed load must be retried by the next caller of the same request.
  pending.catch(() => {
    if (store.entries.get(key) === pending) store.entries.delete(key);
  });
  return pending;
}

export function resetRequestMemo() {
  requestStore().entries.clear();
}

/** Tables whose rows feed the workspace, the permissions or the onboarding gate. */
export const WORKSPACE_TABLES: ReadonlySet<string> = new Set([
  "organizations",
  "organization_members",
  "organization_subscriptions",
  "organization_modules",
  "profiles",
  "roles",
  "role_permissions",
  "permissions",
]);

const WORKSPACE_RPC = /organization|subscription|module|member|role|permission|plan|trial|invit|onboard|profile/i;
const WRITE_VERBS = new Set(["insert", "update", "upsert", "delete"]);

type AnyClient = { from: (table: string) => unknown; rpc: (name: string, ...rest: unknown[]) => unknown };

/**
 * Wrap a Supabase client so any write to a workspace table (or a workspace RPC)
 * clears the request memo before the write is sent. Reads are untouched.
 */
export function trackWorkspaceMutations<T extends object>(client: T): T {
  return new Proxy(client, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === "from" && typeof value === "function") {
        return (table: string) => {
          const builder = (value as AnyClient["from"]).call(target, table);
          if (!WORKSPACE_TABLES.has(table) || typeof builder !== "object" || builder === null) return builder;
          return new Proxy(builder, {
            get(builderTarget, builderProp) {
              const method = Reflect.get(builderTarget, builderProp, builderTarget);
              if (typeof method !== "function") return method;
              if (typeof builderProp === "string" && WRITE_VERBS.has(builderProp)) {
                return (...args: unknown[]) => {
                  resetRequestMemo();
                  return method.apply(builderTarget, args);
                };
              }
              return method.bind(builderTarget);
            },
          });
        };
      }
      if (prop === "rpc" && typeof value === "function") {
        return (name: string, ...rest: unknown[]) => {
          if (WORKSPACE_RPC.test(name)) resetRequestMemo();
          return (value as AnyClient["rpc"]).call(target, name, ...rest);
        };
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}
