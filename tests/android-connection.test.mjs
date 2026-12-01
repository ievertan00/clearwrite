import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readRuntimeConnection, verifyMobileRuntime, DEVICE_PORT } from "../apps/android/connect.mjs";
import { runtimeLockPath } from "../lib/db/runtime-lock.mjs";

test("ADB companion discovers an ephemeral host port without changing the device port", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "igt-android-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const db = path.join(dir, "fixture.db");
  const write = (host, port, mode = "standalone") => fs.writeFileSync(runtimeLockPath(db), JSON.stringify({ host, port, mode, pid: process.pid }));
  write("127.0.0.1", 28461);
  assert.deepEqual(readRuntimeConnection(db), { port: 28461, origin: "http://127.0.0.1:28461" });
  assert.equal(DEVICE_PORT, 5173);
  write("127.0.0.1", 0); assert.throws(() => readRuntimeConnection(db));
  write("0.0.0.0", 28461); assert.throws(() => readRuntimeConnection(db));
  write("127.0.0.1", 28461, "migration"); assert.throws(() => readRuntimeConnection(db));
});

test("companion verifies healthy runtime and actual mobile bundle before configuring ADB", async () => {
  const origin = "http://127.0.0.1:28461";
  const fixture = new Map([["/health", { status: "ok" }], ["/runtime", { runtime: "local" }]]);
  const requests = [];
  const fetcher = async url => {
    const route = new URL(url).pathname;
    requests.push(route);
    return { ok: true, json: async () => fixture.get(route), text: async () => '<script src="/mobile/assets/app.js"></script>' };
  };
  await verifyMobileRuntime(origin, fetcher);
  assert.deepEqual(requests, ["/health", "/runtime", "/mobile/"]);
  await assert.rejects(verifyMobileRuntime(origin, async url => ({ ...(await fetcher(url)), text: async () => '<script src="/assets/desktop.js"></script>' })), /Mobile bundle/);
});
