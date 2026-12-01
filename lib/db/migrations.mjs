/**
 * Migration runner. Idempotent — applies any migration whose numeric prefix isn't
 * already in `schema_version`. Files are sorted lexically (so prefixes must be
 * zero-padded). `.sql` runs via db.exec(); `.mjs` exports `up(db)` and is imported.
 *
 * Restore-from-backup applies only forward migrations. Recorded IDs and filenames
 * must match the current chain; mismatches and gaps require explicit recovery.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const __dirname = import.meta.dirname;
const DEFAULT_DIR = path.join(__dirname, "..", "..", "migrations");

function parseId(filename) {
  const m = filename.match(/^(\d+)_/);
  return m ? parseInt(m[1], 10) : null;
}

export async function runMigrations(db, dir = DEFAULT_DIR, { logger = null, beforeApply = null } = {}) {
  if (!fs.existsSync(dir)) return [];

  const hasTable = name => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
  const records = hasTable("schema_version") ? db.prepare("SELECT id, filename FROM schema_version").all() : [];
  const applied = new Map(records.map(row => [row.id, row.filename]));
  const files = fs.readdirSync(dir)
    .filter((f) => /^\d+_.+\.(sql|mjs)$/.test(f))
    .sort();
  const knownIds = new Set(files.map(parseId));
  if (records.some(row => !knownIds.has(row.id))) throw new Error("Migration history contains unknown IDs. Automatic migration replay is disabled.");
  const latestApplied = Math.max(0, ...applied.keys());
  if (files.some(file => parseId(file) < latestApplied && !applied.has(parseId(file)))) throw new Error("Migration history contains a gap. Automatic migration replay is disabled.");

  // Reused migration IDs after a squash cannot be safely replayed or silently accepted.
  for (const file of files) {
    const id = parseId(file);
    if (applied.has(id) && applied.get(id) !== file) {
      throw new Error(`Migration history differs for ID ${id}; automatic repair is unsafe. Preserve the database and use an explicit recovery procedure.`);
    }
  }
  if (applied.get(1) === "001_initial_schema.sql") {
    for (const table of ["srs_cards", "status_messages", "practice_attempts", "practice_questions"]) {
      if (!hasTable(table)) throw new Error(`Database schema is inconsistent: missing ${table}. Automatic migration replay is disabled.`);
    }
  }

  const pending = files.filter((file) => {
    const id = parseId(file);
    return id !== null && !applied.has(id);
  });
  if (pending.length > 0 && beforeApply) {
    await beforeApply({ firstFile: pending[0], pendingFiles: pending });
  }

  db.exec(`CREATE TABLE IF NOT EXISTS schema_version (
    id INTEGER PRIMARY KEY, filename TEXT NOT NULL, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );`);

  const ranNow = [];
  for (const file of files) {
    const id = parseId(file);
    if (id === null || applied.has(id)) continue;

    const fp = path.join(dir, file);
    if (logger) logger(`[migrations] applying ${file}`);

    let apply;
    if (file.endsWith(".sql")) {
      const sql = fs.readFileSync(fp, "utf8");
      apply = () => db.exec(sql);
    } else {
      const mod = await import(pathToFileURL(fp).href);
      if (typeof mod.up !== "function") {
        throw new Error(`Migration ${file} missing exported up(db) function`);
      }
      if (mod.up.constructor.name === "AsyncFunction") throw new Error(`Migration ${file} must be synchronous`);
      apply = () => mod.up(db);
    }
    db.transaction(() => {
      const result = apply();
      if (result && typeof result.then === "function") throw new Error("Migrations must be synchronous to apply atomically");
      db.prepare("INSERT INTO schema_version (id, filename) VALUES (?, ?)").run(id, file);
    })();
    ranNow.push(file);
  }

  return ranNow;
}
