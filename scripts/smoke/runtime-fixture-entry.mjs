// Only the smoke parent can launch this disposable runtime. Never load the
// project's actual .env, database, vault, reports or API keys.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import configLoader from "../../lib/shared/config-loader.mjs";

const root = process.env.IGT_SMOKE_DATA_DIR;
if (!root || !path.isAbsolute(root) || !path.basename(root).startsWith("igt-runtime-smoke-") || path.dirname(root) !== os.tmpdir() || !fs.existsSync(path.join(root, "fixture.marker"))) throw new Error("A disposable smoke fixture is required");
configLoader.projectRoot = root;
configLoader.envPath = path.join(root, ".env");
configLoader.configPath = path.join(root, "igt_config.json");
const { runRuntimeProcess } = await import("../../lib/server/index.mjs");
await runRuntimeProcess();
