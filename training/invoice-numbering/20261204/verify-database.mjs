// Disposable PostgreSQL only (PGlite, or a dedicated local numbering_qa_ database). No project .env,
// network, session or business data. Loads the real migrations, then the customer invoice numbering one.
// node training/invoice-numbering/20261204/verify-database.mjs --pglite-root=<temporary package directory>
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

if (!process.argv.some((arg) => arg.startsWith("--pglite-root=") || arg.startsWith("--postgres-url="))) {
  throw new Error("Use an explicit temporary PGlite package folder or a local numbering_qa_ database.");
}
const MIGRATION = "20261204090000_customer_invoice_numbering.sql";
const CONFLICT_MIGRATION = "20261204103000_conflict_http_status.sql";
const root = fileURLToPath(new URL("../../../", import.meta.url));
const baseline = await readFile(join(root, "scripts/verify-numbering-counters.mjs"), "utf8");
const marker = "\ntry {\n  await bootstrap();";
if (!baseline.includes(marker)) throw new Error("Review changed PostgreSQL test bootstrap");
let source = baseline.slice(0, baseline.indexOf(marker));
source = source.replace("new URL(`../supabase/migrations/${file}`, import.meta.url)", "new URL(file," + JSON.stringify(pathToFileURL(join(root, "supabase/migrations/")).href) + ")");
const folder = await mkdtemp(join(tmpdir(), "felexia-invoice-numbering-"));
const runtime = join(folder, "runtime.mjs");
await writeFile(runtime, source + "\nglobalThis.__felexia = { db, sql, ids, one, as, equal, rejected, bootstrap, engine, get checks() { return checks; } };\n");
await import(pathToFileURL(runtime).href);
const { db, sql, ids, one, as, equal, rejected, bootstrap, engine } = globalThis.__felexia;
let phase = "bootstrap";

async function apply(file) {
  phase = file;
  const text = await sql(file);
  await db.exec(text.replace(/^\s*begin;\s*$/gim, "").replace(/^\s*commit;\s*$/gim, ""));
}

const orgs = {
  standard: ids.org,
  custom: "10000000-0000-4000-8000-0000000000a1",
  yearly: "10000000-0000-4000-8000-0000000000a2",
  never: "10000000-0000-4000-8000-0000000000a3",
};
const users = {
  admin: ids.admin,
  viewer: ids.viewer,
  operator: ids.operator,
  outsider: ids.outsider,
};
const customers = new Map();
const line = [{ description: "Prestation fictive QA", quantity: 1, unit_price_ht: 100, tax_rate: 20 }];
const header = (org, date) => ({ customer_id: customers.get(org), invoice_date: date, due_date: date });

async function saveStandard(org, date) {
  const row = await one("select public.save_customer_invoice_atomic($1::uuid,null,$2::jsonb,$3::jsonb) as id", [org, JSON.stringify(header(org, date)), JSON.stringify(line)]);
  return one("select id,invoice_number,status from customer_invoices where id=$1", [row.id]);
}
async function createFirst(org, number, template, padding, reset, date) {
  const row = await one("select public.create_first_customer_invoice($1::uuid,$2,$3,$4::integer,$5,$6::jsonb,$7::jsonb) as id", [org, number, template, padding, reset, JSON.stringify(header(org, date)), JSON.stringify(line)]);
  return one("select id,invoice_number,status from customer_invoices where id=$1", [row.id]);
}
async function validate(id) {
  await db.query("update customer_invoices set status='validated' where id=$1", [id]);
}
async function info(org, date = null) {
  return (await one("select public.get_customer_invoice_numbering($1::uuid,$2::date) as value", [org, date])).value;
}
async function settings(org, template, padding, reset, next, revision, reason = "Reprise de la série existante (QA fictive)") {
  return (await one("select public.set_customer_invoice_numbering($1::uuid,$2,$3::integer,$4,$5::integer,$6,$7) as value", [org, template, padding, reset, next, revision, reason])).value;
}

try {
  await db.exec(`
    create schema if not exists storage;
    create table if not exists storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table if not exists storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
  `);
  await bootstrap();
  await db.exec(`
    alter table accounting_accounts add column if not exists code text, add column if not exists name text;
    alter table accounting_entries add column if not exists total_debit numeric, add column if not exists total_credit numeric,
      add column if not exists posted_at timestamptz, add column if not exists posted_by uuid, add column if not exists created_by uuid,
      add column if not exists reference text, add column if not exists notes text;
    alter table accounting_entry_lines add column if not exists account_id uuid, add column if not exists account_code text,
      add column if not exists account_label text, add column if not exists line_number integer, add column if not exists debit numeric,
      add column if not exists credit numeric, add column if not exists label text,
      add column if not exists lettering_code text, add column if not exists lettering_date date;
  `);
  await apply("097_document_numbering_controls.sql");
  await apply("098_essential_finance_integrity.sql");
  await apply("082_hr_module.sql");
  await apply("134_posted_entry_lettering.sql");
  await apply("145_org_backup_restore.sql");
  await apply("147_org_backup_restore_fix.sql");
  await db.exec("do $$ begin if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin; end if; end $$");
  await apply("102_electronic_invoicing_maroc.sql");
  await apply("103_electronic_invoicing_operations.sql");

  phase = "seed";
  await db.exec("reset role");
  await db.exec("begin");
  for (const [id, name] of [[orgs.standard, "Société fictive standard"], [ids.foreign, "Société fictive tierce"], [orgs.custom, "Société fictive reprise"], [orgs.yearly, "Société fictive annuelle"], [orgs.never, "Société fictive continue"]]) {
    await db.query("insert into organizations(id,name,slug) values($1::uuid,$2,$1::text)", [id, name]);
  }
  for (const name of ["admin", "operator", "viewer", "outsider"]) {
    const user = ids[name];
    await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [user, `${name}@example.test`]);
    await db.query("insert into profiles(id,email) values($1,$2)", [user, `${name}@example.test`]);
    const memberOf = name === "outsider" ? [ids.foreign] : [orgs.standard, orgs.custom, orgs.yearly, orgs.never];
    for (const org of memberOf) {
      const role = await one("insert into roles(organization_id,name) values($1,$2) on conflict(organization_id,name) do update set name=excluded.name returning id", [org, name === "outsider" ? "admin" : name]);
      await db.query("insert into organization_members(organization_id,user_id,role_id,status) values($1,$2,$3,'active')", [org, user, role.id]);
    }
  }
  for (const org of [orgs.standard, orgs.custom, orgs.yearly, orgs.never, ids.foreign]) {
    const party = await one("insert into third_parties(organization_id,code,primary_type,types,name) values($1,$2,'customer',array['customer'],'Client fictif QA') returning id", [org, `QA-C-${org.slice(-4)}`]);
    customers.set(org, party.id);
  }
  const today = (await one("select timezone('Africa/Casablanca',now())::date::text as value")).value;
  const yymm = today.slice(2, 4) + today.slice(5, 7);

  await as(users.admin);
  const before = await saveStandard(orgs.standard, today);
  equal(before.invoice_number, `FAC-${yymm}-00001`, "before the migration the standard series starts at FAC-AAMM-00001");
  const countersBefore = (await one("select public.get_numbering_counters($1::uuid,$2::date) as value", [orgs.standard, today])).value;

  await db.exec("reset role");
  await apply(MIGRATION);
  phase = "cases";
  const active = await one(`select to_regclass('public.customer_invoice_numbering') is not null and exists(select 1 from pg_trigger where tgname='customer_invoices_number_guard') as ok`);
  equal(active.ok, true, "migration installs the format table and the number guard");
  equal((await one("select has_table_privilege('authenticated','app_private.customer_invoice_number_requests','insert') as ok")).ok, false, "clients cannot write a requested number themselves");
  equal((await one("select has_table_privilege('authenticated','public.customer_invoice_numbering','insert') as ok")).ok, false, "the format is written only through the RPC");
  equal((await one("select has_function_privilege('anon','public.create_first_customer_invoice(uuid,text,text,integer,text,jsonb,jsonb)','execute') as ok")).ok, false, "anonymous role cannot create a first invoice");

  if (process.argv.includes("--concurrency")) {
    // Native PostgreSQL only: commit the seed, then race separate connections.
    const url = process.argv.find((arg) => arg.startsWith("--postgres-url="))?.slice("--postgres-url=".length);
    const pgRoot = process.argv.find((arg) => arg.startsWith("--pg-root="))?.slice("--pg-root=".length);
    if (!url || !pgRoot) throw new Error("--concurrency needs --postgres-url and --pg-root");
    const { createRequire } = await import("node:module");
    const { Client } = createRequire(join(pgRoot, "package.json"))("pg");
    await db.exec("reset role");
    await db.exec("commit");
    phase = "concurrency";
    const connect = async () => {
      const client = new Client({ connectionString: url });
      await client.connect();
      await client.query("select set_config('request.jwt.claim.sub',$1,false)", [users.admin]);
      await client.query("set role authenticated");
      return client;
    };
    const race = async (count, statement, values) => {
      const clients = await Promise.all(Array.from({ length: count }, connect));
      try {
        await Promise.all(clients.map((client) => client.query("begin")));
        // Each transaction ends as soon as its statement settles, so a waiting one can proceed.
        return await Promise.allSettled(clients.map(async (client, i) => {
          try { const result = await client.query(statement, values(i)); await client.query("commit"); return result; }
          catch (error) { await client.query("rollback"); throw error; }
        }));
      } finally { await Promise.all(clients.map((client) => client.end())); }
    };
    const concurrentOrg = "10000000-0000-4000-8000-0000000000c1";
    await db.query("insert into organizations(id,name,slug) values($1::uuid,'Société fictive concurrence',$1::text)", [concurrentOrg]);
    const role = await one("insert into roles(organization_id,name) values($1,'admin') returning id", [concurrentOrg]);
    await db.query("insert into organization_members(organization_id,user_id,role_id,status) values($1,$2,$3,'active')", [concurrentOrg, users.admin, role.id]);
    customers.set(concurrentOrg, (await one("insert into third_parties(organization_id,code,primary_type,types,name) values($1,'QA-C-CONC','customer',array['customer'],'Client fictif QA') returning id", [concurrentOrg])).id);
    const firstSql = "select public.create_first_customer_invoice($1::uuid,$2,'F-{AAAA}-{MM}-{N}',4,'monthly',$3::jsonb,$4::jsonb) as id";
    const firsts = await race(2, firstSql, (i) => [concurrentOrg, i === 0 ? "F-2025-12-0148" : "F-2025-12-0300", JSON.stringify(header(concurrentOrg, "2025-12-15")), JSON.stringify(line)]);
    equal(firsts.filter((o) => o.status === "fulfilled").length, 1, "two simultaneous first invoices: only one chosen number is accepted");
    equal(firsts.filter((o) => o.status === "rejected").every((o) => /NUMBERING_FIRST_INVOICE_ONLY/.test(o.reason.message)), true, "the other simultaneous first invoice gets a clear refusal");
    const saveSql = "select public.save_customer_invoice_atomic($1::uuid,null,$2::jsonb,$3::jsonb) as id";
    const saves = await race(6, saveSql, () => [concurrentOrg, JSON.stringify(header(concurrentOrg, "2025-12-20")), JSON.stringify(line)]);
    equal(saves.every((o) => o.status === "fulfilled"), true, "six simultaneous creations all succeed");
    const numbers = (await db.query("select invoice_number from customer_invoices where organization_id=$1 order by invoice_number", [concurrentOrg])).rows.map((row) => row.invoice_number);
    equal(new Set(numbers).size, numbers.length, "simultaneous creations never share a number");
    equal(numbers.length, 7, "one first invoice and six following invoices exist");
    const winner = numbers[0];
    const base = Number(winner.slice(-4));
    equal(numbers, Array.from({ length: 7 }, (_, i) => `F-2025-12-${String(base + i).padStart(4, "0")}`), "simultaneous creations continue the chosen series without gaps");
    const dup = await race(2, "insert into customer_invoices(organization_id,customer_id,invoice_number,invoice_date) values($1,$2,$3,'2025-12-21') returning id", (i) => [concurrentOrg, customers.get(concurrentOrg), i === 0 ? "EXP-0001" : "exp-0001"]);
    equal(dup.filter((o) => o.status === "fulfilled").length, 1, "two simultaneous identical numbers: one is refused");
    equal(dup.filter((o) => o.status === "rejected").every((o) => /NUMBERING_DUPLICATE_INVOICE_NUMBER|duplicate key/.test(o.reason.message)), true, "the refused duplicate reports a duplicate number");
    const ids2 = (await db.query("select id from customer_invoices where organization_id=$1 and invoice_number like 'F-%' order by invoice_number limit 2", [concurrentOrg])).rows.map((row) => row.id);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [users.admin]);
    const validations = await race(2, "update customer_invoices set status='validated' where id=$1 returning invoice_number", (i) => [ids2[i]]);
    equal(validations.every((o) => o.status === "fulfilled"), true, "simultaneous validations succeed and keep their numbers");
    await db.exec("begin");
  }

  // Standard organizations are unchanged.
  await as(users.admin);
  const countersAfter = (await one("select public.get_numbering_counters($1::uuid,$2::date) as value", [orgs.standard, today])).value;
  equal(countersAfter, countersBefore, "every standard counter (numbers and revisions) is identical after the migration");
  const standardNext = await saveStandard(orgs.standard, today);
  equal(standardNext.invoice_number, `FAC-${yymm}-00002`, "standard series continues FAC-AAMM-00002");
  const standardInfo = await info(orgs.standard, today);
  equal([standardInfo.configured, standardInfo.has_invoices, standardInfo.template], [false, true, "FAC-{AA}{MM}-{N}"], "unconfigured organization reports the standard format");
  await rejected(() => createFirst(orgs.standard, `FAC-${yymm}-00050`, "FAC-{AA}{MM}-{N}", 5, "monthly", today), /NUMBERING_FIRST_INVOICE_ONLY/, "the number is editable only before the first invoice");

  // First invoice resumes an existing series.
  const fresh = await info(orgs.custom, "2025-12-15");
  equal([fresh.configured, fresh.has_invoices, fresh.is_admin, fresh.snapshot.next_document_number], [false, false, true, "FAC-2512-00001"], "a new organization is offered FAC-AAMM-00001");
  await as(users.viewer);
  await rejected(() => createFirst(orgs.custom, "F-2025-12-0148", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_ADMIN_REQUIRED/, "a non-administrator cannot choose the first number");
  await as(users.operator);
  await rejected(() => createFirst(orgs.custom, "F-2025-12-0148", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_ADMIN_REQUIRED|OPERATOR_NUMBERING_READ_ONLY/, "an operator cannot choose the first number");
  await as(users.outsider);
  await rejected(() => createFirst(orgs.custom, "F-2025-12-0148", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_ADMIN_REQUIRED|FINANCE_WRITE_REQUIRED/, "another tenant cannot choose the first number");
  await as(users.admin);
  await rejected(() => createFirst(orgs.custom, "F-2025-11-0148", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_TEMPLATE_MISMATCH/, "month in the number must match the invoice date");
  await rejected(() => createFirst(orgs.custom, "F-2025-12-148", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_TEMPLATE_MISMATCH/, "counter width must match the format");
  await rejected(() => createFirst(orgs.custom, "F 2025 12 0148", "F {AAAA} {MM} {N}", 4, "monthly", "2025-12-15"), /NUMBERING_INVALID_FORMAT/, "spaces are refused");
  await rejected(() => createFirst(orgs.custom, "F-2025-0148", "F-{AAAA}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_INVALID_FORMAT/, "a monthly series needs a month in the format");
  await rejected(() => createFirst(orgs.custom, "F-2025-12-0000", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15"), /NUMBERING_TEMPLATE_MISMATCH/, "counter 0 is refused");
  equal(Number((await one("select count(*) as n from customer_invoices where organization_id=$1", [orgs.custom])).n), 0, "refused attempts leave no invoice");
  const first = await createFirst(orgs.custom, "F-2025-12-0148", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-15");
  equal([first.invoice_number, first.status], ["F-2025-12-0148", "draft"], "first invoice keeps the chosen number F-2025-12-0148");
  const audit = await one("select action,changes from audit_logs where organization_id=$1 and action='customize_invoice_number'", [orgs.custom]);
  equal([audit.changes.invoice_number, audit.changes.template, audit.changes.source], ["F-2025-12-0148", "F-{AAAA}-{MM}-{N}", "first_invoice"], "the chosen number is logged in audit_logs");
  await db.exec("reset role");
  equal(Number((await one("select count(*) as n from app_private.customer_invoice_number_requests")).n), 0, "no pending request remains after the invoice is saved");
  await as(users.admin);
  await rejected(() => createFirst(orgs.custom, "F-2025-12-0200", "F-{AAAA}-{MM}-{N}", 4, "monthly", "2025-12-16"), /NUMBERING_FIRST_INVOICE_ONLY/, "a second chosen first number is refused");
  const second = await saveStandard(orgs.custom, "2025-12-20");
  equal(second.invoice_number, "F-2025-12-0149", "the next invoice continues at F-2025-12-0149");
  const january = await saveStandard(orgs.custom, "2026-01-05");
  equal(january.invoice_number, "F-2026-01-0001", "a monthly series restarts with the same format next month");
  const plain = await saveStandard(orgs.custom, "2025-12-21");
  equal(plain.invoice_number, "F-2025-12-0150", "December numbering keeps going after a January invoice");

  // Frozen numbers, duplicates, numbers below the last validated one.
  await validate(second.id);
  await rejected(() => db.query("update customer_invoices set invoice_number='F-2025-12-0999' where id=$1", [second.id]), /FINANCE_DOCUMENT_NUMBER_READ_ONLY/, "a validated number cannot be changed by a user");
  await db.exec("reset role");
  await rejected(() => db.query("update customer_invoices set invoice_number='F-2025-12-0999' where id=$1", [second.id]), /FINANCE_DOCUMENT_NUMBER_READ_ONLY/, "a validated number cannot be changed even without a user identity");
  await rejected(() => db.query("insert into customer_invoices(organization_id,customer_id,invoice_number,invoice_date) values($1,$2,'f-2025-12-0149','2025-12-22')", [orgs.custom, customers.get(orgs.custom)]), /NUMBERING_DUPLICATE_INVOICE_NUMBER/, "a duplicate number is refused (case and spaces ignored)");
  await rejected(() => db.query("insert into customer_invoices(organization_id,customer_id,invoice_number,invoice_date) values($1,$2,'F-2025-12-0100','2025-12-22')", [orgs.custom, customers.get(orgs.custom)]), /NUMBERING_BELOW_VALIDATED_NUMBER/, "a number below the last validated one of the series is refused");
  await rejected(() => db.query("update customer_invoices set invoice_number='F-2025-12-0100' where id=$1", [plain.id]), /NUMBERING_BELOW_VALIDATED_NUMBER/, "a draft cannot be renumbered below the last validated number");
  const otherSeries = await one("insert into customer_invoices(organization_id,customer_id,invoice_number,invoice_date) values($1,$2,'EXP-0003','2025-12-22') returning invoice_number", [orgs.custom, customers.get(orgs.custom)]);
  equal(otherSeries.invoice_number, "EXP-0003", "a separate series is not compared with this one");
  equal((await db.query("select 1 from pg_indexes where indexname='customer_invoices_org_number_normalized_uidx'")).rows.length, 1, "normalized unique index is present");

  // Credit notes and other series are untouched.
  await as(users.admin);
  const credit = await one("insert into customer_credit_notes(organization_id,customer_id,credit_note_number,credit_note_date) values($1,$2,'','2025-12-23') returning credit_note_number", [orgs.custom, customers.get(orgs.custom)]);
  equal(credit.credit_note_number, "AV-2512-00001", "credit notes keep their own AV series");
  const payment = await one("insert into customer_payments(organization_id,customer_id,third_party_id,payment_number,payment_date,amount) values($1,$2,$2,'','2025-12-23',1) returning payment_number", [orgs.custom, customers.get(orgs.custom)]);
  equal(payment.payment_number, "REG-2512-00001", "payments keep their own series");

  // Settings: format and next number, forward only, logged.
  let state = await info(orgs.custom);
  equal([state.configured, state.template, state.padding, state.reset_period], [true, "F-{AAAA}-{MM}-{N}", 4, "monthly"], "settings read the recorded format");
  const currentNumber = (await saveStandard(orgs.custom, today)).invoice_number;
  equal(currentNumber, `F-${today.slice(0, 4)}-${today.slice(5, 7)}-0001`, "the format applies to the current month");
  state = await info(orgs.custom);
  await rejected(() => settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 1, state.snapshot.revision), /NUMBERING_BELOW_USED_NUMBER/, "settings refuse a next number already used");
  await rejected(() => settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 50, "stale"), /NUMBERING_CONFLICT/, "settings refuse a stale revision");
  // Business conflicts answer HTTP 409 (PT409) instead of a serialization failure that PostgREST retries without end.
  const errorCode = async (run) => {
    await db.exec("savepoint probe_code");
    try { await run(); return null; } catch (error) { return error.code ?? null; } finally { await db.exec("rollback to savepoint probe_code; release savepoint probe_code"); }
  };
  const staleSettings = () => settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 50, "stale");
  const staleCounter = () => one("select public.correct_numbering_counter($1::uuid,'customer_invoice',$2::date,50,'stale','Reprise QA fictive') as value", [orgs.custom, today]);
  const conflictFns = ["public.set_customer_invoice_numbering(uuid,text,integer,text,integer,text,text)", "public.correct_numbering_counter(uuid,text,date,integer,text,text)",
    "public.einvoice_update_settings(uuid,boolean,text,jsonb,integer)", "public.einvoice_transition(uuid,integer,text)", "public.einvoice_enqueue_simulation(uuid,integer,text,uuid)",
    "public.einvoice_finish_job(uuid,uuid,text,jsonb,text)", "public.einvoice_save_preparation(uuid,text,uuid,text,jsonb,text,jsonb,jsonb,text,integer,uuid)", "public.einvoice_issue_and_archive(uuid,integer)"];
  const fingerprint = async () => (await db.query("select p.oid::regprocedure::text as sig, p.prosecdef, p.proconfig, p.proacl::text as acl, p.proowner::regrole::text as owner, p.prosrc from pg_proc p where p.oid::regprocedure::text = any($1::text[]) order by 1", [conflictFns.map((sig) => sig.replace("public.", ""))])).rows;
  const openConflicts = async () => Number((await one("select count(*) as n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','app_private') and p.prokind='f' and position('40001' in p.prosrc)>0")).n);
  equal(await errorCode(staleSettings), "40001", "before the conflict migration a stale revision is a serialization failure (the bug)");
  const withLegacyCode = await fingerprint();
  equal(withLegacyCode.length, 8, "the 8 conflict functions exist (numbering and e-invoicing)");
  equal(await openConflicts() > 0, true, "40001 is still raised by business conflicts before the migration");
  await db.exec("reset role");
  await apply(CONFLICT_MIGRATION);
  const patchedFns = await fingerprint();
  equal(await openConflicts(), 0, "no function raises SQLSTATE 40001 any more");
  equal(patchedFns.map(({ prosrc, ...meta }) => meta), withLegacyCode.map(({ prosrc, ...meta }) => meta), "owner, ACL, security mode and search_path are unchanged");
  equal(patchedFns.every((row, index) => row.prosrc === withLegacyCode[index].prosrc.replaceAll("errcode='40001'", "errcode='PT409'")), true, "only the SQLSTATE of the conflicts changed; messages and logic are identical");
  await apply(CONFLICT_MIGRATION);
  equal((await fingerprint()).map((row) => row.prosrc), patchedFns.map((row) => row.prosrc), "the conflict migration can be applied twice");
  await as(users.admin);
  equal(await errorCode(staleSettings), "PT409", "a stale numbering revision (settings) answers PT409");
  equal(await errorCode(staleCounter), "PT409", "a stale numbering revision (counter correction) answers PT409");
  await rejected(staleSettings, /NUMBERING_CONFLICT/, "the message stays NUMBERING_CONFLICT for the interface");
  await rejected(staleCounter, /NUMBERING_CONFLICT/, "the counter message stays NUMBERING_CONFLICT");
  await db.exec("reset role");
  const conflictRollback = await readFile(join(root, "supabase/rollbacks/20261204103000_conflict_http_status_rollback.sql"), "utf8");
  await db.exec(conflictRollback.replace(/^\s*begin;\s*$/gim, "").replace(/^\s*commit;\s*$/gim, ""));
  const rolledBack = await fingerprint();
  const lf = (rows) => rows.map((row) => row.prosrc.replaceAll("\r\n", "\n"));
  equal(lf(rolledBack), lf(withLegacyCode), "the conflict rollback restores the previous definitions (line endings aside)");
  equal(rolledBack.map(({ prosrc, ...meta }) => meta), withLegacyCode.map(({ prosrc, ...meta }) => meta), "the conflict rollback keeps owner and ACL");
  await apply(CONFLICT_MIGRATION);
  equal(await openConflicts(), 0, "the conflict migration applies again after its rollback");
  await as(users.admin);
  await rejected(() => settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 50, state.snapshot.revision, "x"), /NUMBERING_REASON_REQUIRED/, "settings require a reason");
  await rejected(() => settings(orgs.custom, "F-{MM}-{N}", 4, "yearly", 50, state.snapshot.revision), /NUMBERING_INVALID_FORMAT/, "a yearly series needs a year in the format");
  const moved = await settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 50, state.snapshot.revision);
  equal(moved.snapshot.next_document_number, `F-${today.slice(0, 4)}-${today.slice(5, 7)}-0050`, "next number moves forward to 0050");
  await rejected(() => settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 20, moved.snapshot.revision), /NUMBERING_FORWARD_ONLY/, "the next number never goes backwards");
  equal((await saveStandard(orgs.custom, today)).invoice_number, `F-${today.slice(0, 4)}-${today.slice(5, 7)}-0050`, "the next invoice uses the new next number");
  const logs = (await db.query("select action from audit_logs where organization_id=$1 order by created_at", [orgs.custom])).rows.map((row) => row.action);
  equal(logs.includes("customize_invoice_numbering") && logs.includes("numbering_counter_corrected"), true, "settings changes and counter corrections are logged in audit_logs");
  const correctedCounter = (await one("select public.get_numbering_counters($1::uuid,$2::date) as value", [orgs.custom, today])).value.find((row) => (row.counter_key ?? row.key) === "customer_invoice");
  equal(correctedCounter.next_document_number, `F-${today.slice(0, 4)}-${today.slice(5, 7)}-0051`, "the existing counters page follows the custom format");
  const changed = await settings(orgs.custom, "FA{AA}{MM}{N}", 5, "monthly", 1, (await info(orgs.custom)).snapshot.revision, "Nouveau format choisi (QA fictive)");
  equal(changed.snapshot.next_document_number, `FA${yymm}00001`, "a new format starts its own series");
  const compactCurrent = await saveStandard(orgs.custom, today);
  equal(compactCurrent.invoice_number, `FA${yymm}00001`, "the compact format numbers the current month");
  await validate(compactCurrent.id);
  const previousMonth = (await one("select to_char((date_trunc('month',$1::date)-interval '1 day')::date,'YYYY-MM-DD') as value", [today])).value;
  const compactPrevious = await saveStandard(orgs.custom, previousMonth);
  equal(compactPrevious.invoice_number, `FA${previousMonth.slice(2, 4)}${previousMonth.slice(5, 7)}00001`, "a compact series without separator is compared within its own month");
  await rejected(async () => settings(orgs.custom, "FA{AA}{MM}{N}", 5, "yearly", 1, (await info(orgs.custom)).snapshot.revision), /NUMBERING_INVALID_FORMAT/, "a yearly reset is refused when the format contains the month");
  await rejected(async () => settings(orgs.custom, "FA{AAAA}{N}", 5, "never", 1, (await info(orgs.custom)).snapshot.revision), /NUMBERING_INVALID_FORMAT/, "a continuous series cannot contain the year");
  await as(users.viewer);
  await rejected(() => settings(orgs.custom, "F-{AAAA}-{MM}-{N}", 4, "monthly", 900, "x"), /NUMBERING_ADMIN_REQUIRED/, "a non-administrator cannot change the format");

  // Yearly and continuous series.
  await as(users.admin);
  equal((await createFirst(orgs.yearly, "FACT2025-0042", "FACT{AAAA}-{N}", 4, "yearly", "2025-06-10")).invoice_number, "FACT2025-0042", "yearly series accepted");
  equal((await saveStandard(orgs.yearly, "2025-11-10")).invoice_number, "FACT2025-0043", "yearly series continues across months");
  equal((await saveStandard(orgs.yearly, "2026-01-02")).invoice_number, "FACT2026-0001", "yearly series restarts each year");
  equal((await createFirst(orgs.never, "F000148", "F{N}", 6, "never", "2025-06-10")).invoice_number, "F000148", "continuous series accepted");
  equal((await saveStandard(orgs.never, "2026-02-01")).invoice_number, "F000149", "continuous series never restarts");

  // Rollback script restores the previous functions; issued numbers stay as they are.
  phase = "rollback";
  await db.exec("reset role");
  const rollback = await readFile(join(root, "supabase/rollbacks/20261204090000_customer_invoice_numbering_rollback.sql"), "utf8");
  await db.exec(rollback.replace(/^\s*begin;\s*$/gim, "").replace(/^\s*commit;\s*$/gim, ""));
  equal((await one("select to_regclass('public.customer_invoice_numbering') is null and to_regprocedure('app_private.numbering_descriptor_standard(uuid,text,date)') is null as ok")).ok, true, "rollback removes the new objects");
  await as(users.admin);
  equal((await saveStandard(orgs.standard, today)).invoice_number, `FAC-${yymm}-00003`, "after rollback the standard series continues");
  equal((await saveStandard(orgs.custom, "2025-12-28")).invoice_number, "FAC-2512-00001", "after rollback a custom organization returns to the standard series");
  equal(Number((await one("select count(*) as n from customer_invoices where organization_id=$1 and invoice_number like 'F-2025-12-%'", [orgs.custom])).n), 3, "after rollback issued custom numbers are kept");
  await db.exec("reset role");
  await db.exec("rollback");
  console.log(`Invoice numbering database checks passed (${globalThis.__felexia.checks}) on ${engine}.`);
} catch (error) {
  console.error(`Invoice numbering database verification failed during ${phase}`);
  throw error;
} finally {
  await db.close?.();
}
