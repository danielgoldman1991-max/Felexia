// Invoice validation: parallel reads, audit line still written, accounting post still run and awaited.
import assert from "node:assert/strict";
import Module from "node:module";

const USER = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";
const INVOICE = "33333333-3333-4333-8333-333333333333";

type Scenario = {
  invoice: Record<string, unknown> | null;
  periods: Record<string, unknown>[];
  periodsError?: { code: string; message: string } | null;
  autoPost: boolean | null;
  auditFails?: boolean;
  postSlowMs?: number;
};

const state = {
  scenario: {} as Scenario,
  log: [] as string[],
  inFlight: 0,
  maxInFlight: 0,
  afterCallbacks: [] as (() => Promise<void> | void)[],
  afterAvailable: true,
  posted: [] as string[],
  postDone: false,
  auditRows: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
};

function builder(table: string) {
  let op = "select";
  let payload: unknown;
  const run = async () => {
    state.log.push(`start:${table}:${op}`);
    state.inFlight += 1;
    state.maxInFlight = Math.max(state.maxInFlight, state.inFlight);
    await new Promise((resolve) => setTimeout(resolve, 5));
    state.inFlight -= 1;
    state.log.push(`end:${table}:${op}`);
    const s = state.scenario;
    if (table === "customer_invoices" && op === "select") return { data: s.invoice, error: null };
    if (table === "customer_invoices" && op === "update") { state.updates.push(payload as Record<string, unknown>); return { data: null, error: null }; }
    if (table === "accounting_periods") return { data: s.periodsError ? null : s.periods, error: s.periodsError ?? null };
    if (table === "accounting_settings") return { data: s.autoPost === null ? null : { auto_post_on_validation: s.autoPost }, error: null };
    if (table === "audit_logs" && op === "insert") {
      if (s.auditFails) throw new Error("audit unavailable");
      state.auditRows.push(payload as Record<string, unknown>);
      return { data: null, error: null };
    }
    return { data: null, error: null };
  };
  const q: Record<string, unknown> = {};
  for (const name of ["select", "eq", "order", "limit", "lte", "gte", "or", "is"]) q[name] = () => q;
  for (const verb of ["insert", "update", "upsert", "delete"]) q[verb] = (value: unknown) => { op = verb; payload = value; return q; };
  q.maybeSingle = run;
  q.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => run().then(resolve, reject);
  return q;
}

const loader = Module as unknown as { _load: (request: string, parent: unknown, isMain: boolean) => unknown };
const originalLoad = loader._load;
const realConsoleError = console.error;
console.error = (...args: unknown[]) => { if (!String(args[0]).startsWith("[accounting] auto-post")) realConsoleError(...args); };
let role = "admin";
loader._load = function (request: string, parent: unknown, isMain: boolean) {
  if (request === "server-only") return {};
  if (request === "next/cache") return { revalidatePath: (path: string) => state.log.push(`revalidate:${path}`) };
  if (request === "next/navigation") return { redirect: (to: string) => { throw Object.assign(new Error(`NEXT_REDIRECT:${to}`), { digest: `NEXT_REDIRECT;${to}` }); } };
  if (request === "next/server") return { after: (callback: () => Promise<void> | void) => {
    if (!state.afterAvailable) throw new Error("after() was called outside a request scope");
    state.afterCallbacks.push(callback);
  } };
  if (request === "@/lib/supabase/server") {
    return { createClient: async () => ({
      auth: { getClaims: async () => ({ data: { claims: { sub: USER } }, error: null }) },
      from: (table: string) => builder(table),
    }) };
  }
  if (request === "@/lib/auth") {
    return { requireActiveWorkspace: async (options?: { module?: string; level?: string }) => {
      state.log.push(`workspace:${options?.module}:${options?.level}`);
      if (options?.module === "comptabilite") {
        // The real autoPostOnValidation reached the real accounting poster (first thing it does is this guard).
        state.log.push("post:start");
        await new Promise((resolve) => setTimeout(resolve, state.scenario.postSlowMs ?? 20));
        state.posted.push(INVOICE);
        state.postDone = true;
        state.log.push("post:end");
        throw new Error("POSTER_REACHED");
      }
      if (role === "viewer") throw new Error("Votre rôle ne permet pas de modifier le module Ventes.");
      return { userId: USER, email: "u@example.invalid", profile: null, role, organization: { id: ORG, name: "Fixture", slug: "fixture" }, subscription: null, enabledModules: [] };
    } };
  }
  if (["@/lib/sales/customer-terms", "@/lib/invoices", "@/lib/sales-calculations", "@/lib/invoice-calculations"].includes(request)) {
    return new Proxy({}, { get: () => () => { throw new Error(`${request} must not run in this test`); } });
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

function reset(scenario: Partial<Scenario>, nextRole = "admin") {
  role = nextRole;
  state.scenario = {
    invoice: { id: INVOICE, status: "draft", total_ttc: 1200, paid_amount: 0, invoice_date: "2026-11-15" },
    periods: [],
    autoPost: true,
    ...scenario,
  };
  state.log = [];
  state.inFlight = 0;
  state.maxInFlight = 0;
  state.afterCallbacks = [];
  state.afterAvailable = true;
  state.posted = [];
  state.postDone = false;
  state.auditRows = [];
  state.updates = [];
}

const form = () => { const data = new FormData(); data.set("id", INVOICE); return data; };
const index = (entry: string) => state.log.indexOf(entry);

async function main() {
  const actions = await import("../src/lib/invoice-actions");
  const audit = await import("../src/lib/audit");
  const prev = { success: true } as never;

  // Happy path.
  reset({});
  const validated = await actions.validateCustomerInvoice(prev, form());
  ok(validated.success === true, "a draft invoice validates");
  ok(state.updates.length === 1 && state.updates[0].status === "validated" && state.updates[0].remaining_amount === 1200 && typeof state.updates[0].validated_at === "string", "the invoice is updated to validated with its remaining amount");
  ok(state.auditRows.length === 1 && state.auditRows[0].action === "invoice_validated" && state.auditRows[0].record_id === INVOICE && state.auditRows[0].organization_id === ORG && state.auditRows[0].actor_id === USER, "the audit line is written (invoice_validated, actor, company)");
  ok(state.afterCallbacks.length === 0, "the validation audit line is NOT deferred: it is written before the response");
  ok(state.posted.length === 1 && state.postDone, "the real accounting post is invoked for the invoice, and finished before the action returns");
  ok(index("end:audit_logs:insert") < index("revalidate:/facturation/factures/" + INVOICE), "the audit line is persisted before the action returns");
  ok(index("post:end") < index("revalidate:/facturation/factures/" + INVOICE), "the accounting post is awaited before the action returns");
  ok(index("end:customer_invoices:update") < index("start:audit_logs:insert") && index("end:customer_invoices:update") < index("post:start"), "audit and posting only start after the status update succeeded");
  const readStarts = [index("start:customer_invoices:select"), index("start:accounting_periods:select")];
  ok(Math.max(...readStarts) < Math.min(index("end:customer_invoices:select"), index("end:accounting_periods:select")), "the invoice read and the period lock read run in parallel");
  ok(state.log[0] === "workspace:ventes:write", "the ventes write guard still runs first");

  // Locked period.
  for (const status of ["locked", "closed"]) {
    reset({ periods: [{ name: "Novembre 2026", status, locked_at: null, start_date: "2026-11-01", end_date: "2026-11-30" }] });
    const result = await actions.validateCustomerInvoice(prev, form());
    ok(result.success === false && /verrouill/i.test(String(result.error)) && /Novembre 2026/.test(String(result.error)), `a ${status} period refuses the validation with its name`);
    ok(state.updates.length === 0 && state.auditRows.length === 0 && state.posted.length === 0, `a ${status} period: no update, no audit line, no accounting entry`);
  }
  reset({ periods: [{ name: "Novembre 2026", status: "open", locked_at: "2026-12-01T00:00:00Z", start_date: "2026-11-01", end_date: "2026-11-30" }] });
  ok((await actions.validateCustomerInvoice(prev, form())).success === false, "a period with locked_at set refuses the validation");
  reset({ periods: [{ name: "Octobre 2026", status: "locked", locked_at: null, start_date: "2026-10-01", end_date: "2026-10-31" }] });
  ok((await actions.validateCustomerInvoice(prev, form())).success === true, "a locked period that does not contain the invoice date does not block");
  reset({ periods: [{ name: "Novembre 2026", status: "open", locked_at: null, start_date: "2026-11-01", end_date: "2026-11-30" }] });
  ok((await actions.validateCustomerInvoice(prev, form())).success === true, "an open period does not block");
  reset({ periodsError: { code: "XX000", message: "boom" } });
  const failedLock = await actions.validateCustomerInvoice(prev, form());
  ok(failedLock.success === false && state.updates.length === 0, "an unreadable periods table fails closed (no validation)");
  reset({ periodsError: { code: "42P01", message: "relation does not exist" } });
  ok((await actions.validateCustomerInvoice(prev, form())).success === true, "a missing periods table does not block (unchanged)");

  // Business refusals unchanged.
  reset({ invoice: { id: INVOICE, status: "validated", total_ttc: 1200, paid_amount: 0, invoice_date: "2026-11-15" } });
  const twice = await actions.validateCustomerInvoice(prev, form());
  ok(twice.success === false && twice.error === "Statut facture incompatible." && state.updates.length === 0 && state.posted.length === 0, "an already validated invoice is refused, nothing posted twice");
  reset({ invoice: { id: INVOICE, status: "draft", total_ttc: 0, paid_amount: 0, invoice_date: "2026-11-15" } });
  ok((await actions.validateCustomerInvoice(prev, form())).error === "Le total TTC doit etre superieur a zero.", "a zero total is refused");
  reset({ invoice: null });
  ok((await actions.validateCustomerInvoice(prev, form())).error === "Facture introuvable.", "an unknown invoice is refused");
  reset({}, "viewer");
  const viewer = await actions.validateCustomerInvoice(prev, form()).then(() => "allowed", (error: Error) => error.message);
  ok(viewer.startsWith("Votre rôle ne permet pas") && state.updates.length === 0 && state.log.every((entry) => !entry.startsWith("start:")), "a role without the ventes write right is refused before any read or write");

  // Auto-post setting and failure isolation.
  reset({ autoPost: false });
  ok((await actions.validateCustomerInvoice(prev, form())).success === true && state.posted.length === 0 && state.auditRows.length === 1, "with auto-post disabled the invoice validates, is audited, and is not posted");
  reset({ auditFails: true });
  const auditDown = await actions.validateCustomerInvoice(prev, form());
  ok(auditDown.success === true && state.posted.length === 1, "an audit failure never blocks the validation or the accounting entry");

  // Other status changes keep their audit line, without posting or period read.
  reset({ invoice: { id: INVOICE, status: "validated", total_ttc: 1200, paid_amount: 0, invoice_date: "2026-11-15" } });
  ok((await actions.markInvoiceAsSent(prev, form())).success === true && state.auditRows[0]?.action === "invoice_sent" && state.posted.length === 0 && !state.log.includes("start:accounting_periods:select"), "marking as sent writes invoice_sent, reads no period, posts nothing");
  reset({ invoice: { id: INVOICE, status: "validated", total_ttc: 1200, paid_amount: 0, invoice_date: "2026-11-15" } });
  ok((await actions.cancelCustomerInvoice(prev, form())).success === true && state.auditRows[0]?.action === "invoice_cancelled" && state.afterCallbacks.length === 0, "cancelling writes invoice_cancelled before the response");

  // after() helper: informational lines only.
  reset({});
  await audit.logAuditAfterResponse(ORG, "create_customer_invoice", "customer_invoices", INVOICE, { total_ttc: 10 }, { actorId: USER });
  ok(state.auditRows.length === 0 && state.afterCallbacks.length === 1, "an informational line is queued with after(), not written before the response");
  await state.afterCallbacks[0]();
  ok(state.auditRows.length === 1 && state.auditRows[0].action === "create_customer_invoice" && state.auditRows[0].actor_id === USER, "…and is written, with the right actor, when after() runs");
  reset({ auditFails: true });
  await audit.logAuditAfterResponse(ORG, "create_customer_invoice", "customer_invoices", INVOICE, {}, { actorId: USER });
  await assert.doesNotReject(async () => { await state.afterCallbacks[0](); });
  ok(true, "a failing deferred write never throws");
  reset({});
  state.afterAvailable = false;
  await audit.logAuditAfterResponse(ORG, "create_customer_invoice", "customer_invoices", INVOICE, {}, { actorId: USER });
  ok(state.auditRows.length === 1, "outside a request scope the line is written inline (never lost)");

  // Source guards for the create paths.
  const { readFileSync } = await import("node:fs");
  const invoiceSource = readFileSync("src/lib/invoice-actions.ts", "utf8");
  ok(/logAuditAfterResponse\([^)]*"create_customer_invoice"/.test(invoiceSource) && !/await logAudit\([^)]*"create_customer_invoice"/.test(invoiceSource), "creating a draft defers its informational audit line");
  ok(/logAudit\(workspace\.organization\.id, `invoice_\$\{status\}`/.test(invoiceSource) && !/logAuditAfterResponse\([^)]*invoice_\$\{status\}/.test(invoiceSource), "status changes keep the awaited audit");
  const thirdParties = readFileSync("src/lib/third-party-actions.ts", "utf8");
  ok(thirdParties.includes("afterResponse: true") && (thirdParties.match(/afterResponse: true/g) ?? []).length === 1, "only the new-client creation line is deferred");
  ok(/await Promise\.all\(\[\s*upsertThirdPartyAuxiliaries/.test(thirdParties), "the auxiliary accounts of a new client are still awaited before the response");

  console.log(`${checks} checks passed`);
}

main().catch((error) => { console.error(error); process.exit(1); });
