// Architecture boundary guard for the CLI client.
//
// The CLI is a client of the Local Runtime: business work must cross the HTTP
// contract, not reach into stateful internal layers by import. A handful of
// imports predate this rule; they are listed in KNOWN_EXCEPTIONS with a reason
// so the test blocks NEW leaks without breaking the current tree. When you
// migrate one of those calls to HTTP, remove its exception in the same change.
//
// See AGENTS.md "Directory layout principle" for the intended cut lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { collectBoundaryViolations, dependencies, sourceFiles } from "./helpers/architecture-dependencies.mjs";

const projectRoot = path.resolve(import.meta.dirname, "..");
const cliRoot = path.join(projectRoot, "lib", "cli");

// Each entry: "relative-source -> relative-target". Adding a new entry is a
// deliberate architecture decision and requires a reason in the comment.
const KNOWN_EXCEPTIONS = new Set([
  // Process discovery needs the runtime lock path before the HTTP server is up.
  "lib/cli/server-manager.mjs -> lib/db/runtime-lock.mjs",
  // Pure rendering helpers (no I/O, no state) — safe to share with the CLI.
  "lib/cli/commands/ask.mjs -> lib/features/ask/render.mjs",
  "lib/cli/commands/chat.mjs -> lib/features/ask/render.mjs",
  // Pure module metadata / validators (no I/O).
  "lib/cli/commands/dispatch.mjs -> lib/features/modules/catalog.mjs",
  "lib/cli/commands/practice.mjs -> lib/features/practice/question-bank.mjs",
  // Legacy terminal learning modules — terminal-only workflows, pending relocation to lib/cli.
  "lib/cli/commands/dispatch.mjs -> lib/features/modules/sentence.mjs",
  "lib/cli/commands/dispatch.mjs -> lib/features/modules/text.mjs",
  // Intentional offline reads: igt-coach.mjs / igt-handbook.mjs are dedicated
  // child processes that must browse saved Markdown with no runtime, provider,
  // or database (asserted by tests/handbook-cli.test.mjs). /stats runs in the
  // main process where the runtime is up and already uses GET /dashboard.
  "lib/cli/commands/learning.mjs -> lib/application/grammar-coach.mjs",
  "lib/cli/commands/handbook.mjs -> lib/application/grammar-history.mjs",
  // Intentional offline read: igt.mjs renders the startup/input-line status bar
  // before the runtime is reachable and on every prompt; a local pure read keeps
  // the terminal responsive. /model now uses GET /settings/llm/cli instead.
  // TODO: LLM model resolution leak — igt-coach's --type explanation runs in a
  // dedicated child process; migrate once that path has a runtime guarantee.
  "lib/cli/commands/learning.mjs -> lib/server/llm/request-model.mjs",
  // Root entry renders the status bar before the runtime is up and on every
  // prompt; a local pure config read keeps the terminal responsive.
  "igt.mjs -> lib/server/llm/cli-models.mjs",
]);

test("CLI does not add new imports into internal layers", () => {
  const newViolations = collectBoundaryViolations(projectRoot, [...sourceFiles(cliRoot), path.join(projectRoot, "igt.mjs")], KNOWN_EXCEPTIONS);
  assert.deepEqual(
    newViolations,
    [],
    `New CLI boundary violation(s). Resolve via HTTP contract or document a reason in KNOWN_EXCEPTIONS:\n${newViolations.join("\n")}`,
  );
});

test("syntax tree captures source imports and ignores comments or string literals", () => {
  assert.deepEqual(dependencies(`// import './ignored.mjs'\nconst text = "require('./ignored.js')";\nimport './side-effect.mjs';\nexport * from './barrel.js';\nimport('./dynamic.mjs');\nrequire('./common.cjs');\nimport(name);`), ["./side-effect.mjs", "./barrel.js", "./dynamic.mjs", "./common.cjs", null]);
});

test("mixed file extensions and indirect re-exports are checked; unused exceptions never block cleanup", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "igt-architecture-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const put = (relative, source) => {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, source); return file;
  };
  const cli = put("lib/cli/entry.js", "import '../shared/barrel.js';");
  put("lib/shared/barrel.js", "export * from '../domain/helper.ts';");
  put("lib/domain/helper.ts", "export type Example = string; export * from '../db/store.cjs';");
  put("lib/db/store.cjs", "module.exports = {};");
  const stale = new Set(["lib/cli/removed.mjs -> lib/db/store.cjs"]);
  assert.deepEqual(collectBoundaryViolations(root, [cli], stale), ["lib/domain/helper.ts -> lib/db/store.cjs"]);
  put("lib/domain/helper.ts", "export async function load(name: string) { return import(name); }");
  assert.deepEqual(collectBoundaryViolations(root, [cli], stale), ["lib/domain/helper.ts -> unresolved or computed module dependency"]);
  put("lib/domain/helper.ts", "export const pure = true;");
  assert.deepEqual(collectBoundaryViolations(root, [cli], stale), []);
});
