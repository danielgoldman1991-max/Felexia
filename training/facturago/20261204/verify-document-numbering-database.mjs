// PostgreSQL jetable uniquement (PGlite). Aucun .env, aucun réseau, aucune donnée réelle.
// Charge les vraies migrations, la numérotation des factures (20261204090000, 20261204103000), puis la
// numérotation par type de document, puis son rollback.
// node training/facturago/20261204/verify-document-numbering-database.mjs --pglite-root=<dossier temporaire>
import { tmpdir } from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

if (!process.argv.some((arg) => arg.startsWith("--pglite-root=") || arg.startsWith("--postgres-url="))) {
  throw new Error("Use an explicit temporary PGlite package folder or a local numbering_qa_ database.");
}
const INVOICE_MIGRATION = "20261204090000_customer_invoice_numbering.sql";
const CONFLICT_MIGRATION = "20261204103000_conflict_http_status.sql";
const MIGRATION = "20261204150000_document_numbering_formats.sql";
const ROLLBACK = "supabase/rollbacks/20261204150000_document_numbering_formats_rollback.sql";
const root = fileURLToPath(new URL("../../../", import.meta.url));
const baseline = await readFile(join(root, "scripts/verify-numbering-counters.mjs"), "utf8");
const marker = "\ntry {\n  await bootstrap();";
if (!baseline.includes(marker)) throw new Error("Review changed PostgreSQL test bootstrap");
let source = baseline.slice(0, baseline.indexOf(marker));
source = source.replace("new URL(`../supabase/migrations/${file}`, import.meta.url)", "new URL(file," + JSON.stringify(pathToFileURL(join(root, "supabase/migrations/")).href) + ")");
const folder = await mkdtemp(join(tmpdir(), "felexia-document-numbering-"));
const runtime = join(folder, "runtime.mjs");
await writeFile(runtime, source + "\nglobalThis.__felexia = { db, sql, ids, one, as, equal, rejected, bootstrap, engine, get checks() { return checks; } };\n");
await import(pathToFileURL(runtime).href);
const { db, sql, ids, one, as, equal, bootstrap, engine } = globalThis.__felexia;
let phase = "bootstrap";

async function apply(file) {
  phase = file;
  const text = await sql(file);
  await db.exec(text.replace(/^\s*begin;\s*$/gim, "").replace(/^\s*commit;\s*$/gim, ""));
}

const org = ids.org;
const users = { admin: ids.admin, viewer: ids.viewer, operator: ids.operator };
const REASON = "Reprise de notre série (QA fictive)";
async function allocate(key, date) {
  await db.exec("reset role");
  return (await one("select app_private.allocate_document_number($1::uuid,$2,$3::date,gen_random_uuid(),'qa') as n", [org, key, date])).n;
}
async function numbering(date) {
  return (await one("select public.get_document_numbering($1::uuid,$2::date) as value", [org, date])).value;
}
async function item(key, date) {
  return (await numbering(date)).items.find((entry) => entry.counter_key === key);
}
async function setFormat(key, template, padding, reset, next, revision, reason = REASON) {
  return (await one("select public.set_document_numbering($1::uuid,$2,$3,$4::integer,$5,$6::integer,$7,$8) as value", [org, key, template, padding, reset, next, revision, reason])).value;
}
async function codeOf(run) {
  await db.exec("savepoint probe_code");
  try { await run(); return null; } catch (error) { return `${error.code ?? ""} ${error.message ?? ""}`; } finally { await db.exec("rollback to savepoint probe_code; release savepoint probe_code"); }
}
const descriptorSource = async () => (await one("select prosrc, coalesce(proacl::text,'') as acl, proowner::text as owner from pg_proc where oid='app_private.numbering_descriptor(uuid,text,date)'::regprocedure"));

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
  await apply(INVOICE_MIGRATION);
  await apply(CONFLICT_MIGRATION);
  await db.exec("reset role");
  await db.exec("begin");
  await db.query("insert into organizations(id,name,slug) values($1::uuid,'Société fictive numérotation',$1::text)", [org]);
  for (const name of ["admin", "operator", "viewer"]) {
    await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [users[name], `${name}@example.test`]);
    await db.query("insert into profiles(id,email) values($1,$2)", [users[name], `${name}@example.test`]);
    const role = await one("insert into roles(organization_id,name) values($1,$2) on conflict(organization_id,name) do update set name=excluded.name returning id", [org, name]);
    await db.query("insert into organization_members(organization_id,user_id,role_id,status) values($1,$2,$3,'active')", [org, users[name], role.id]);
  }
  const today = (await one("select timezone('Africa/Casablanca',now())::date::text as value")).value;
  const yymm = today.slice(2, 4) + today.slice(5, 7);
  const yyyy = today.slice(0, 4);
  const before = await descriptorSource();

  phase = "before";
  equal(await allocate("customer_payment", today), `REG-${yymm}-00001`, "avant la migration : série standard des règlements");

  await apply(MIGRATION);
  phase = "after";
  await as(users.admin);
  const list = await numbering(today);
  equal(list.items.length, 12, "12 types de documents réglables");
  equal(list.is_admin, true, "l’administrateur peut modifier");
  let payment = list.items.find((entry) => entry.counter_key === "customer_payment");
  equal([payment.configured, payment.template, payment.padding, payment.reset_period, payment.snapshot.next_document_number], [false, "REG-{AA}{MM}-{N}", 5, "monthly", `REG-${yymm}-00002`], "sans réglage, le type garde sa série standard et continue");
  equal(await allocate("customer_payment", today), `REG-${yymm}-00002`, "sans réglage, la numérotation ne change pas");

  await as(users.admin);
  payment = await item("customer_payment", today);
  let result = await setFormat("customer_payment", "REG-{AAAA}-{N}", 4, "yearly", 1, payment.snapshot.revision);
  equal(result.items.find((entry) => entry.counter_key === "customer_payment").snapshot.next_document_number, `REG-${yyyy}-0001`, "nouveau format : aperçu REG-AAAA-0001");
  equal(await allocate("customer_payment", today), `REG-${yyyy}-0001`, "le règlement suivant prend le nouveau format");
  equal(await allocate("customer_payment", today), `REG-${yyyy}-0002`, "le compteur avance sans doublon");
  equal(await allocate("customer_invoice", today), `FAC-${yymm}-00001`, "les factures clients ne sont pas touchées");

  await as(users.admin);
  payment = await item("customer_payment", today);
  equal((await codeOf(() => setFormat("customer_payment", "REG-{AAAA}-{N}", 4, "yearly", 2, payment.snapshot.revision)))?.includes("NUMBERING_BELOW_USED_NUMBER"), true, "impossible de revenir sur un numéro déjà attribué");
  equal((await codeOf(() => setFormat("customer_payment", "REG-{AAAA}-{N}", 4, "yearly", 9, "0".repeat(32))))?.startsWith("PT409"), true, "révision périmée : conflit PT409 (HTTP 409)");
  equal((await codeOf(async () => setFormat("sales_quote", "REG-{AAAA}-{N}", 4, "yearly", 1, (await item("sales_quote", today)).snapshot.revision)))?.includes("NUMBERING_PREFIX_IN_USE"), true, "deux types ne peuvent pas partager le même début de numéro");
  equal((await codeOf(async () => setFormat("customer_credit_note", "FAC-{AA}{MM}-{N}", 5, "monthly", 1, (await item("customer_credit_note", today)).snapshot.revision)))?.includes("NUMBERING_PREFIX_IN_USE"), true, "un avoir ne peut pas reprendre le format des factures");
  equal((await codeOf(async () => setFormat("sales_quote", "DEV {N}", 4, "never", 1, (await item("sales_quote", today)).snapshot.revision)))?.includes("NUMBERING_INVALID_FORMAT"), true, "format invalide refusé");
  equal((await codeOf(async () => setFormat("sales_quote", "DEV-{AAAA}-{N}", 4, "monthly", 1, (await item("sales_quote", today)).snapshot.revision)))?.includes("NUMBERING_INVALID_FORMAT"), true, "remise mensuelle sans mois refusée");
  equal((await codeOf(() => setFormat("customer_invoice", "F-{AAAA}-{N}", 4, "yearly", 1, "x")))?.includes("NUMBERING_UNKNOWN_COUNTER"), true, "les factures clients restent réglées par leur propre écran");
  equal((await codeOf(async () => setFormat("sales_quote", "DEV-{AAAA}-{N}", 4, "yearly", 1, (await item("sales_quote", today)).snapshot.revision, "abc")))?.includes("NUMBERING_REASON_REQUIRED"), true, "motif obligatoire");
  for (const name of ["viewer", "operator"]) {
    await as(users[name]);
    const revision = (await item("sales_quote", today)).snapshot.revision;
    equal((await codeOf(() => setFormat("sales_quote", "DEV-{AAAA}-{N}", 4, "yearly", 1, revision)))?.startsWith("42501"), true, `profil ${name} : modification refusée`);
  }
  await as(users.admin);
  result = await setFormat("sales_quote", "DEV-{AAAA}-{N}", 3, "yearly", 25, (await item("sales_quote", today)).snapshot.revision);
  equal(result.items.find((entry) => entry.counter_key === "sales_quote").snapshot.next_document_number, `DEV-${yyyy}-025`, "numéro de départ et nombre de zéros choisis");
  equal(await allocate("sales_quote", today), `DEV-${yyyy}-025`, "le devis suivant part du numéro choisi");

  await as(users.admin);
  payment = await item("customer_payment", today);
  equal((await codeOf(() => setFormat("customer_payment", "REG-{AA}{MM}-{N}", 5, "monthly", 1, payment.snapshot.revision)))?.includes("NUMBERING_BELOW_USED_NUMBER"), true, "retour au format standard : pas de réemploi des numéros déjà émis");
  await setFormat("customer_payment", "REG-{AA}{MM}-{N}", 5, "monthly", 3, payment.snapshot.revision);
  equal(await allocate("customer_payment", today), `REG-${yymm}-00003`, "retour au format standard : la série reprend après le dernier numéro");
  await db.exec("reset role");
  equal(Number((await one("select count(*) as n from audit_logs where organization_id=$1 and action='customize_document_numbering'", [org])).n), 3, "chaque changement est écrit au journal d’activité");
  equal(Number((await one("select count(*) as n from numbering_counter_changes where organization_id=$1 and counter_key in ('customer_payment','sales_quote')", [org])).n), 3, "chaque changement de compteur est historisé");
  equal((await one("select has_table_privilege('authenticated','public.document_numbering_formats','insert') as ok")).ok, false, "le format ne s’écrit que par la fonction dédiée");
  equal((await one("select has_function_privilege('anon','public.set_document_numbering(uuid,text,text,integer,text,integer,text,text)','execute') as ok")).ok, false, "aucun accès anonyme");

  phase = "rollback";
  const rollback = await readFile(join(root, ROLLBACK), "utf8");
  await db.exec(rollback.replace(/^\s*begin;\s*$/gim, "").replace(/^\s*commit;\s*$/gim, ""));
  const after = await descriptorSource();
  equal([after.prosrc, after.acl, after.owner], [before.prosrc, before.acl, before.owner], "le rollback rétablit le descripteur de 20261204090000 à l’identique");
  equal((await one("select to_regclass('public.document_numbering_formats') is null and to_regprocedure('public.set_document_numbering(uuid,text,text,integer,text,integer,text,text)') is null as ok")).ok, true, "le rollback retire la table et les fonctions");
  equal(await allocate("sales_quote", today), `DEV-${yymm}-00001`, "après rollback, les devis reprennent la série standard");
  equal(await allocate("customer_payment", today), `REG-${yymm}-00004`, "après rollback, les règlements continuent sans doublon");
  await db.exec("rollback");
  console.log(`Document numbering database checks passed (${globalThis.__felexia.checks}) on ${engine}.`);
} catch (error) {
  console.error(`Document numbering database verification failed during ${phase}`);
  throw error;
} finally {
  await db.close?.();
}
