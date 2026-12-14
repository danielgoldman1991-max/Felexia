#!/usr/bin/env node
/**
 * Compare local supabase/migrations with a saved production schema_migrations
 * snapshot and print a repair plan. This script never connects to a database
 * and never runs `supabase migration repair`.
 *
 * Usage:
 *   node scripts/reconcile-migration-history.mjs
 *   node scripts/reconcile-migration-history.mjs --history docs/migration-history/production-schema-migrations-20261214.tsv
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const historyFlag = process.argv.indexOf("--history");
const historyPath = resolve(
  root,
  historyFlag >= 0 ? process.argv[historyFlag + 1] : "docs/migration-history/production-schema-migrations-20261214.tsv",
);

const prod = readFileSync(historyPath, "utf8")
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => {
    const tab = line.indexOf("\t");
    return tab === -1
      ? { version: line, name: "" }
      : { version: line.slice(0, tab), name: line.slice(tab + 1) };
  });

const prodVersions = new Set(prod.map((row) => row.version));
const prodByName = new Map(prod.filter((row) => row.name).map((row) => [row.name, row.version]));
const latestProd = [...prodVersions].sort().at(-1) ?? "";

const files = readdirSync(resolve(root, "supabase/migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort();

const recorded = [];
const repairRenamed = [];
const verifyThenRepair = [];
const apply = [];

for (const file of files) {
  const stem = file.slice(0, -4);
  const split = stem.indexOf("_");
  const version = split === -1 ? stem : stem.slice(0, split);
  const suffix = split === -1 ? stem : stem.slice(split + 1);
  if (prodVersions.has(version)) {
    recorded.push({ file, version });
    continue;
  }
  const recordedAs = prodByName.get(stem) ?? prodByName.get(suffix);
  if (recordedAs) {
    repairRenamed.push({ file, version, recordedAs });
    continue;
  }
  if (version > latestProd) apply.push({ file, version });
  else verifyThenRepair.push({ file, version });
}

function printGroup(title, rows, line) {
  console.log(`\n## ${title} (${rows.length})`);
  for (const row of rows) console.log(line(row));
}

console.log(`History snapshot: ${historyPath}`);
console.log(`Production rows: ${prod.length}. Latest version: ${latestProd}`);
console.log(`Local files: ${files.length}`);
console.log("This script does not connect to production and does not change schema_migrations.");

printGroup("Already recorded under the filename version — leave them", recorded, (row) => row.file);

printGroup(
  "Same SQL already recorded under another version — repair the filename version, do not re-run the SQL",
  repairRenamed,
  (row) => `${row.version}  (${row.file} already recorded as ${row.recordedAs})`,
);

printGroup(
  "Absent from history and older than the latest production version — verify the objects exist, then repair. Do not db push these.",
  verifyThenRepair,
  (row) => row.version,
);

printGroup(
  "Newer than the production snapshot — apply the SQL (db push after the repairs above, or the SQL editor). Do not mark them applied before they run.",
  apply,
  (row) => row.file,
);

const repairVersions = [...repairRenamed, ...verifyThenRepair].map((row) => row.version);
console.log("\n## Commands for the owner, after the verifications in docs/migration-history/README.md");
console.log("Repair only the versions you have confirmed. Example, one version at a time:");
if (repairVersions.length === 0) console.log("(none)");
else {
  console.log("supabase migration repair --status applied --linked \\");
  console.log(repairVersions.map((version) => `  ${version}`).join(" \\\n"));
}
console.log("\nDo not repair the versions listed under \"Newer than the production snapshot\".");
