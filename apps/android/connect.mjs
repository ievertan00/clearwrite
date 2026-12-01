import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import configLoader from "../../lib/shared/config-loader.mjs";
import { runtimeLockPath } from "../../lib/db/runtime-lock.mjs";

export const DEVICE_PORT = 5173;

export function readRuntimeConnection(dbPath) {
  const lock = JSON.parse(fs.readFileSync(runtimeLockPath(dbPath), "utf8"));
  if (lock.host !== "127.0.0.1" || !Number.isInteger(lock.port) || lock.port < 1 || lock.port > 65535 || !Number.isInteger(lock.pid) || lock.pid <= 0 || lock.mode === "migration") {
    throw new Error("Start a loopback Local Runtime and wait until it is ready.");
  }
  try { process.kill(lock.pid, 0); } catch { throw new Error("The Local Runtime lock is stale. Start ClearWrite first."); }
  return { port: lock.port, origin: `http://127.0.0.1:${lock.port}` };
}

export async function verifyMobileRuntime(origin, fetcher = fetch) {
  const options = { signal: AbortSignal.timeout(5000), redirect: "error" };
  const health = await fetcher(`${origin}/health`, options);
  if (!health.ok || (await health.json()).status !== "ok") throw new Error("Local Runtime is not healthy.");
  const runtime = await fetcher(`${origin}/runtime`, options);
  if (!runtime.ok || (await runtime.json()).runtime !== "local") throw new Error("The port is not a ClearWrite Local Runtime.");
  const mobile = await fetcher(`${origin}/mobile/`, options);
  if (!mobile.ok || !/\/mobile\/assets\//.test(await mobile.text())) throw new Error("Mobile bundle is unavailable. Run npm run client:build first.");
}

async function main(args) {
  if (args.length && (args.length !== 2 || args[0] !== "--serial" || !/^[\w.:+-]+$/.test(args[1]))) throw new Error("Usage: npm run android:connect -- [--serial DEVICE_SERIAL]");
  const config = configLoader.load();
  const dbPath = path.resolve(import.meta.dirname, "..", "..", config.DbPath || "igt_data.db");
  const { port, origin } = readRuntimeConnection(dbPath);
  await verifyMobileRuntime(origin);
  const adbArgs = [...(args.length ? ["-s", args[1]] : []), "reverse", `tcp:${DEVICE_PORT}`, `tcp:${port}`];
  const result = spawnSync("adb", adbArgs, { stdio: "inherit", shell: false });
  if (result.error || result.status !== 0) throw new Error("ADB forwarding failed. Check USB debugging and device authorization.");
  console.log(`Connected Android development companion to Local Runtime port ${port}. Open ClearWrite and tap Retry.`);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
