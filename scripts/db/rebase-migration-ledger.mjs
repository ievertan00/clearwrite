/**
 * Explicit recovery for a pre-squash migration ledger.
 *
 * After the migration chain was consolidated (001-071 -> a compact schema-native
 * set), an existing database still records the old IDs and filenames, and the
 * fail-closed runner refuses to start. This script rebases `schema_version` onto
 * the current chain WITHOUT rebuilding or touching learning data:
 *
 *   1. Verify the live schema is semantically equivalent to a fresh baseline
 *      (columns/constraints per table; normalized SQL for indexes/views/triggers).
 *      Any live object that the baseline does not know aborts the recovery.
 *   2. Apply only current-chain migrations whose ID is absent from the live
 *      ledger (e.g. a newly added table). IDs recorded under old filenames are
 *      trusted via the schema-equivalence gate, never replayed.
 *   3. Back up the database and archive the old ledger to JSON, then rewrite
 *      `schema_version` to the current chain in one transaction.
 *
 * Usage:
 *   node scripts/db/rebase-migration-ledger.mjs --dry-run   # inspect the plan
 *   node scripts/db/rebase-migration-ledger.mjs             # backup + rebase
 *
 * Refuses to run while a Local Runtime holds the database's runtime lock.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Database from "better-sqlite3";
import configLoader from "../../lib/shared/config-loader.mjs";
import { runMigrations } from "../../lib/db/migrations.mjs";
import { runtimeLockPath } from "../../lib/db/runtime-lock.mjs";

const projectRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const MIGRATIONS_DIR = path.join(projectRoot, "migrations");
const dryRun = process.argv.includes("--dry-run");

const log = (msg) => console.log(msg);
const fail = (msg) => { console.error(`ABORT: ${msg}`); process.exit(1); };

// ── Resolve the authoritative database exactly like the runtime does ─────────
const config = configLoader.load();
const dbPath = path.isAbsolute(config.DbPath || "igt_data.db")
  ? config.DbPath
  : path.join(projectRoot, config.DbPath || "igt_data.db");
if (!fs.existsSync(dbPath)) fail(`Database not found: ${dbPath}. This script recovers an existing database; use npm run init-db for a fresh one.`);

// ── Single-writer guard: never write under a live runtime ────────────────────
const lockPath = runtimeLockPath(dbPath);
if (fs.existsSync(`${lockPath}.guard`)) fail("Runtime lock acquisition is in progress or interrupted; inspect the lock manually first.");
if (fs.existsSync(lockPath)) {
  let lock = null;
  try { lock = JSON.parse(fs.readFileSync(lockPath, "utf8")); } catch { fail(`Unreadable runtime lock at ${lockPath}; inspect it manually.`); }
  let alive = false;
  try { process.kill(lock.pid, 0); alive = true; } catch (e) { alive = e.code !== "ESRCH"; }
  if (alive) fail(`A Local Runtime (pid ${lock.pid}) holds this database. Stop it before rebasing the ledger.`);
  log(`Note: stale runtime lock found (pid ${lock?.pid} not running); proceeding.`);
}

const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => /^\d+_.+\.(sql|mjs)$/.test(f)).sort();
if (files.length === 0) fail("No migration files found.");
const parseId = (f) => parseInt(f.match(/^(\d+)_/)[1], 10);

const db = new Database(dbPath);
db.pragma("foreign_keys = ON");

const hasTable = (name) => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name));
const ledger = hasTable("schema_version") ? db.prepare("SELECT id, filename FROM schema_version ORDER BY id").all() : [];
if (ledger.length === 0) fail("Database has no migration ledger; use npm run init-db / the normal startup path instead.");

const ledgerIds = new Set(ledger.map((r) => r.id));
const currentIds = new Set(files.map(parseId));
const alreadyCurrent = ledger.length === files.length && files.every((f) => ledger.some((r) => r.id === parseId(f) && r.filename === f));
if (alreadyCurrent) {
  log("Ledger already matches the current migration chain; nothing to do.");
  db.close();
  process.exit(0);
}

// ── Build the fresh baseline in memory, attributing each object to its file ──
const norm = (sql) => sql.replace(/\s+/g, " ").trim();
const objectKeys = (conn) => conn.prepare("SELECT type, name FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name != 'schema_version'").all().map((r) => `${r.type}:${r.name}`);

const fresh = new Database(":memory:");
const createdBy = new Map();
let prevKeys = new Set();
for (const file of files) {
  const fp = path.join(MIGRATIONS_DIR, file);
  if (file.endsWith(".sql")) fresh.exec(fs.readFileSync(fp, "utf8"));
  else {
    const mod = await import(pathToFileURL(fp).href);
    if (typeof mod.up !== "function") fail(`Migration ${file} missing exported up(db).`);
    mod.up(fresh);
  }
  for (const key of objectKeys(fresh)) if (!prevKeys.has(key)) createdBy.set(key, file);
  prevKeys = new Set(objectKeys(fresh));
}

// Semantic schema snapshot: column signatures for tables (cosmetic SQL differences
// such as whitespace/comments/quoting are ignored), normalized SQL otherwise.
function schemaSnapshot(conn) {
  const snap = new Map();
  for (const row of conn.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name != 'schema_version'").all()) {
    const key = `${row.type}:${row.name}`;
    if (row.type === "table") {
      const cols = conn.pragma(`table_info(${row.name})`).map((c) => `${c.name}|${c.type}|${c.notnull}|${c.dflt_value}|${c.pk}`).join(";");
      const fks = conn.pragma(`foreign_key_list(${row.name})`).map((f) => `${f.id}|${f.seq}|${f.table}|${f.from}|${f.to}|${f.on_update}|${f.on_delete}`).join(";");
      snap.set(key, `cols:${cols} fks:${fks}`);
    } else {
      snap.set(key, norm(row.sql));
    }
  }
  return snap;
}

const liveSchema = schemaSnapshot(db);
const freshSchema = schemaSnapshot(fresh);

// Gate 1: every live object must exist in the baseline with an equivalent definition.
const unknownLive = [...liveSchema.keys()].filter((k) => !freshSchema.has(k));
const conflicts = [...liveSchema.keys()].filter((k) => freshSchema.has(k) && liveSchema.get(k) !== freshSchema.get(k));
if (unknownLive.length || conflicts.length) {
  for (const k of unknownLive) console.error(`  live object unknown to the baseline: ${k}`);
  for (const k of conflicts) console.error(`  live object differs from the baseline: ${k}`);
  fail("Live schema is not equivalent to the current baseline. Manual review required; no changes were made.");
}

// Gate 2: baseline objects missing from live must come from migrations whose ID
// is absent from the ledger — those are the only files we may apply.
const missingIds = files.filter((f) => !ledgerIds.has(parseId(f)));
const missingObjects = [...freshSchema.keys()].filter((k) => !liveSchema.has(k));
const unattributed = missingObjects.filter((k) => {
  const file = createdBy.get(k);
  return !file || ledgerIds.has(parseId(file));
});
if (unattributed.length) {
  for (const k of unattributed) console.error(`  missing object not covered by an unapplied migration: ${k} (created by ${createdBy.get(k) || "?"})`);
  fail("Schema gaps cannot be repaired by applying unrecorded migrations alone. Manual review required; no changes were made.");
}

log(`Database: ${dbPath}`);
log(`Ledger: ${ledger.length} records (IDs ${ledger[0].id}–${ledger[ledger.length - 1].id}); current chain: ${files.length} files.`);
log(`Migrations to apply (IDs absent from ledger): ${missingIds.join(", ") || "(none)"}`);
log(`Objects they will create: ${missingObjects.join(", ") || "(none)"}`);
log(`Ledger will be rewritten to: ${files.join(", ")}`);
log("Learning data tables are not rebuilt or modified.");

if (dryRun) {
  log("\nDRY RUN — no backup, no writes.");
  db.close(); fresh.close();
  process.exit(0);
}

// ── Backup + old-ledger archive before any write ─────────────────────────────
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const backupPath = `${dbPath}.backup-${stamp}`;
db.pragma("wal_checkpoint(TRUNCATE)");
await db.backup(backupPath);
const backupCheck = new Database(backupPath, { readonly: true });
const integrity = backupCheck.pragma("quick_check");
backupCheck.close();
if (integrity[0]?.quick_check !== "ok") fail(`Backup failed integrity check (${backupPath}); no changes were made to the live database.`);
fs.writeFileSync(`${backupPath}.schema_version.json`, JSON.stringify(ledger, null, 2));
log(`Backup: ${backupPath} (quick_check ok)`);
log(`Old ledger archived: ${backupPath}.schema_version.json`);

// ── Apply absent-ID migrations and rebase the ledger atomically ──────────────
// Pre-import .mjs modules: better-sqlite3 transactions must stay synchronous.
const missingModules = new Map();
for (const file of missingIds) {
  if (file.endsWith(".mjs")) {
    const mod = await import(pathToFileURL(path.join(MIGRATIONS_DIR, file)).href);
    if (typeof mod.up !== "function") fail(`Migration ${file} missing exported up(db).`);
    if (mod.up.constructor.name === "AsyncFunction") fail(`Migration ${file} must be synchronous.`);
    missingModules.set(file, mod);
  }
}
try {
  db.transaction(() => {
    for (const file of missingIds) {
      log(`Applying ${file}`);
      if (file.endsWith(".sql")) db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"));
      else {
        const result = missingModules.get(file).up(db); // nested db.transaction calls become savepoints
        if (result && typeof result.then === "function") throw new Error("Migrations must be synchronous to apply atomically");
      }
    }
    db.prepare("DELETE FROM schema_version").run();
    const insert = db.prepare("INSERT INTO schema_version (id, filename) VALUES (?, ?)");
    for (const file of files) insert.run(parseId(file), file);
  })();
} catch (e) {
  fail(`Write phase failed and was rolled back: ${e.message}. Restore from ${backupPath} if needed.`);
}

// ── Post-verification: exact schema parity and a clean runner pass ───────────
const finalSchema = schemaSnapshot(db);
const stillMissing = [...freshSchema.keys()].filter((k) => !finalSchema.has(k));
const stillExtra = [...finalSchema.keys()].filter((k) => !freshSchema.has(k));
const stillDifferent = [...finalSchema.keys()].filter((k) => freshSchema.has(k) && finalSchema.get(k) !== freshSchema.get(k));
if (stillMissing.length || stillExtra.length || stillDifferent.length) {
  fail(`Post-rebase schema verification failed (missing: ${stillMissing.join(", ") || "-"}; extra: ${stillExtra.join(", ") || "-"}; differs: ${stillDifferent.join(", ") || "-"}). Restore from ${backupPath}.`);
}
const ran = await runMigrations(db);
if (ran.length !== 0) fail(`Migration runner unexpectedly applied ${ran.join(", ")} after rebase. Restore from ${backupPath}.`);

log("Ledger rebased; migration runner passes cleanly. Learning data untouched.");
db.close(); fresh.close();