// First-time setup and safe application of pending migrations; never repair by replay.
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import configLoader from "../../lib/shared/config-loader.mjs";
import { runMigrations } from "../../lib/db/migrations.mjs";
import { backupBeforeMigrations } from "../../lib/db/backup.mjs";
import { acquireRuntimeLock, releaseRuntimeLock } from "../../lib/db/runtime-lock.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, "..", "..");

const config = configLoader.load();
const dbPath = config.DbPath || "igt_data.db";
const resolvedDbPath = path.resolve(projectRoot, dbPath);
const migrationsDir = path.join(projectRoot, "migrations");

console.log(`Initializing database: ${resolvedDbPath}`);

const lock = acquireRuntimeLock(resolvedDbPath, { mode: "migration", host: "127.0.0.1", port: 0 });
if (!lock.ok) throw new Error("Database is locked. Stop the Local Runtime before initializing or migrating it.");
let db;
try {
  db = new Database(resolvedDbPath);
  const logger = (msg) => console.log(msg);
  const ran = await runMigrations(db, migrationsDir, {
    logger,
    beforeApply: ({ firstFile }) => backupBeforeMigrations({ db, dbPath: resolvedDbPath, firstMigration: firstFile, logger }),
  });
  console.log(ran.length ? `Applied ${ran.length} migration(s): ${ran.join(", ")}.` : "Database already up to date.");
} finally {
  try { db?.close(); } finally { releaseRuntimeLock(lock.lockPath); }
}
