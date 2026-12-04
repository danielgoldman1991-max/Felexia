// PostgreSQL jetable uniquement (PGlite). Aucun .env, aucun réseau, aucune donnée réelle.
// Charge les vraies migrations, puis celle des modes de calcul de ligne, puis son rollback.
// node training/facturago/20261204/verify-line-calc-database.mjs --pglite-root=<dossier temporaire>
import { tmpdir } from "node:os";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

if (!process.argv.some((arg) => arg.startsWith("--pglite-root=") || arg.startsWith("--postgres-url="))) {
  throw new Error("Use an explicit temporary PGlite package folder or a local numbering_qa_ database.");
}
const MIGRATION = "20261204140000_invoice_line_calculation.sql";
const ROLLBACK = "supabase/rollbacks/20261204140000_invoice_line_calculation_rollback.sql";
const root = fileURLToPath(new URL("../../../", import.meta.url));
const baseline = await readFile(join(root, "scripts/verify-numbering-counters.mjs"), "utf8");
const marker = "\ntry {\n  await bootstrap();";
if (!baseline.includes(marker)) throw new Error("Review changed PostgreSQL test bootstrap");
let source = baseline.slice(0, baseline.indexOf(marker));
source = source.replace("new URL(`../supabase/migrations/${file}`, import.meta.url)", "new URL(file," + JSON.stringify(pathToFileURL(join(root, "supabase/migrations/")).href) + ")");
const folder = await mkdtemp(join(tmpdir(), "felexia-line-calc-"));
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

const org = ids.org;
let customerId;
const header = (date) => ({ customer_id: customerId, invoice_date: date, due_date: date });
const plain = { description: "Prestation fictive QA", quantity: 1, unit_price_ht: 100, tax_rate: 20 };
const area = { description: "Vitrage fictif QA", quantity: 9, unit_price_ht: 150, tax_rate: 20, unit_name: "m²", calc_mode: "area", calc_width: 2.5, calc_height: 1.2, calc_count: 3 };
async function save(lines, date = "2026-12-04") {
  const row = await one("select public.save_customer_invoice_atomic($1::uuid,null,$2::jsonb,$3::jsonb) as id", [org, JSON.stringify(header(date)), JSON.stringify(lines)]);
  return row.id;
}
const definitionOf = async () => (await one("select p.prosrc, p.proowner::text as owner, coalesce(p.proacl::text,'') as acl, p.prosecdef, coalesce(array_to_string(p.proconfig, ','),'') as config from pg_proc p where p.oid='app_private.save_essential_invoice(text,uuid,uuid,jsonb,jsonb)'::regprocedure"));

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
  await db.query("insert into organizations(id,name,slug) values($1::uuid,'Société fictive calcul',$1::text)", [org]);
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'admin@example.test',now())", [ids.admin]);
  await db.query("insert into profiles(id,email) values($1,'admin@example.test')", [ids.admin]);
  const role = await one("insert into roles(organization_id,name) values($1,'admin') on conflict(organization_id,name) do update set name=excluded.name returning id", [org]);
  await db.query("insert into organization_members(organization_id,user_id,role_id,status) values($1,$2,$3,'active')", [org, ids.admin, role.id]);
  customerId = (await one("insert into third_parties(organization_id,code,primary_type,types,name) values($1,'QA-CALC','customer',array['customer'],'Client fictif QA') returning id", [org])).id;
  const original = await definitionOf();

  phase = "before";
  await as(ids.admin);
  const beforeId = await save([plain, area]);
  const beforeTotals = await one("select subtotal_ht::text, total_ttc::text from customer_invoices where id=$1", [beforeId]);
  equal(beforeTotals.subtotal_ht, "1450.00", "sans la migration, les clés de calcul sont ignorées et la facture s’enregistre");

  await db.exec("reset role");
  await apply(MIGRATION);
  phase = "after";
  const columns = await one("select count(*)::int as n from information_schema.columns where table_schema='public' and table_name='customer_invoice_lines' and column_name in ('calc_mode','calc_width','calc_height','calc_count') and is_nullable='YES'");
  equal(columns.n, 4, "la migration ajoute 4 colonnes facultatives");
  const patched = await definitionOf();
  equal(patched.prosrc.replace(",'calc_mode','calc_width','calc_height','calc_count']", "]"), original.prosrc, "seule la liste des colonnes de ligne change dans save_essential_invoice");
  equal([patched.owner, patched.acl, patched.prosecdef, patched.config], [original.owner, original.acl, original.prosecdef, original.config], "propriétaire, droits, sécurité et search_path inchangés");
  const legacy = await one("select count(*)::int as n from customer_invoice_lines where calc_mode is not null");
  equal(legacy.n, 0, "les lignes existantes restent des lignes classiques (calc_mode null)");

  await as(ids.admin);
  const id = await save([plain, area]);
  const stored = await one("select calc_mode, calc_width::text, calc_height::text, calc_count::text, quantity::text, subtotal_ht::text from customer_invoice_lines where invoice_id=$1 and calc_mode='area'", [id]);
  equal([stored.calc_mode, stored.calc_width, stored.calc_height, stored.calc_count, stored.quantity, stored.subtotal_ht], ["area", "2.500", "1.200", "3.000", "9.000", "1350.00"], "une ligne en m² garde ses dimensions ; le montant vient de la quantité");
  const totals = await one("select subtotal_ht::text, total_ttc::text from customer_invoices where id=$1", [id]);
  equal([totals.subtotal_ht, totals.total_ttc], ["1450.00", "1740.00"], "les totaux restent calculés par la base comme avant");
  const plainRow = await one("select calc_mode from customer_invoice_lines where invoice_id=$1 and calc_mode is null", [id]);
  equal(plainRow.calc_mode, null, "une ligne sans mode reste classique");
  await rejected(() => save([{ ...area, calc_mode: "volume" }]), /customer_invoice_lines_calc_check/, "un mode de calcul inconnu est refusé par la base");
  await rejected(() => save([{ ...area, calc_width: -1 }]), /customer_invoice_lines_calc_check/, "une dimension négative est refusée par la base");

  await db.exec("reset role");
  await apply(MIGRATION);
  equal((await definitionOf()).prosrc, patched.prosrc, "la migration peut être rejouée sans effet");

  phase = "rollback";
  const rollback = await readFile(join(root, ROLLBACK), "utf8");
  await db.exec(rollback.replace(/^\s*begin;\s*$/gim, "").replace(/^\s*commit;\s*$/gim, ""));
  const restored = await definitionOf();
  equal([restored.prosrc, restored.owner, restored.acl, restored.prosecdef, restored.config], [original.prosrc, original.owner, original.acl, original.prosecdef, original.config], "le rollback rétablit la définition 098 à l’identique");
  equal((await one("select count(*)::int as n from information_schema.columns where table_name='customer_invoice_lines' and column_name like 'calc_%'")).n, 0, "le rollback supprime les colonnes");
  const kept = await one("select quantity::text, subtotal_ht::text from customer_invoice_lines where invoice_id=$1 and description='Vitrage fictif QA'", [id]);
  equal([kept.quantity, kept.subtotal_ht], ["9.000", "1350.00"], "après rollback, quantités et montants sont conservés");
  await as(ids.admin);
  await save([plain, area]);
  await db.exec("reset role");
  await db.exec("rollback");
  console.log(`Line calculation database checks passed (${globalThis.__felexia.checks}) on ${engine}.`);
} catch (error) {
  console.error(`Line calculation database verification failed during ${phase}`);
  throw error;
} finally {
  await db.close?.();
}
