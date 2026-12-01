import assert from "node:assert/strict";
import Database from "better-sqlite3";
import path from "node:path";
import { runMigrations } from "../lib/db/migrations.mjs";
import { PRACTICE_SNAPSHOT } from "../lib/features/practice/canonical-bank.mjs";
import { validatePracticeSnapshot, assertPracticeRowsMatch, contentHash } from "../lib/features/practice/verification.mjs";

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== "--export-only")) throw new Error("Usage: verify-practice-bank.mjs [--export-only]");
const exportOnly = args.includes("--export-only");
const report = validatePracticeSnapshot(PRACTICE_SNAPSHOT);
let closeLive;
const fresh = new Database(":memory:");
try {
  let content = PRACTICE_SNAPSHOT.questions;
  if (!exportOnly) {
    const { getDb, closeAll } = await import("../lib/db/connection.mjs");
    closeLive = closeAll;
    const live = await getDb({ readonly: true });
    // A single read transaction gives a consistent authority snapshot.
    content = live.transaction(() => {
      assert.equal(live.pragma("quick_check", { simple: true }), "ok");
      return live.prepare("SELECT * FROM practice_questions ORDER BY id").all();
    })();
    assertPracticeRowsMatch(content, PRACTICE_SNAPSHOT.questions, "Authoritative database differs from its versioned export");
  }
  const migrations = path.join(import.meta.dirname, "..", "migrations");
  await runMigrations(fresh, migrations);
  assertPracticeRowsMatch(fresh.prepare("SELECT * FROM practice_questions ORDER BY id").all(), content, "Fresh migration content differs");
  const before = fresh.prepare("SELECT * FROM practice_questions ORDER BY id").all();
  assert.deepEqual(await runMigrations(fresh, migrations), []);
  assert.equal(contentHash(fresh.prepare("SELECT * FROM practice_questions ORDER BY id").all()), contentHash(before), "Migration replay changed rows");
  assert.equal(fresh.pragma("quick_check", { simple: true }), "ok");
  console.log(JSON.stringify({ mode: exportOnly ? "export-only" : "live-authority", ...report, contentDifferences: 0, migrationReplayChanges: 0, integrity: "ok", liveWrites: 0 }));
} finally {
  fresh.close();
  closeLive?.();
}
