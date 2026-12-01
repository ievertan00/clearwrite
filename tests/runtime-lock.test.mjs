import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { acquireRuntimeLock, releaseRuntimeLock, updateRuntimeLock, runtimeLockPath } from "../lib/db/runtime-lock.mjs";

function tempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "igt-runtime-lock-"));
  return { dir, db: path.join(dir, "test.db") };
}

test("a live runtime holding the database blocks a second instance", async () => {
  const { dir, db } = tempDb();
  const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 10000)"], { stdio: "ignore" });
  try {
    fs.writeFileSync(runtimeLockPath(db), JSON.stringify({ pid: child.pid, mode: "production", host: "0.0.0.0", port: 8787, startedAt: "now" }));
    const result = acquireRuntimeLock(db, { mode: "dev", host: "127.0.0.1", port: 18964 });
    assert.equal(result.ok, false);
    assert.equal(result.existing.pid, child.pid);
    assert.equal(result.existing.mode, "production");
  } finally {
    child.kill();
    await new Promise(resolve => child.once("exit", resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a stale lock from a dead process is reclaimed", async () => {
  const { dir, db } = tempDb();
  const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 10000)"], { stdio: "ignore" });
  fs.writeFileSync(runtimeLockPath(db), JSON.stringify({ pid: child.pid, mode: "dev", port: 18964 }));
  child.kill();
  await new Promise(resolve => child.once("exit", resolve));
  try {
    const result = acquireRuntimeLock(db, { mode: "production", host: "0.0.0.0", port: 8787 });
    assert.equal(result.ok, true);
    assert.equal(JSON.parse(fs.readFileSync(result.lockPath, "utf8")).pid, process.pid);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("concurrent first-time acquisitions have exactly one owner", async () => {
  const { dir, db } = tempDb();
  const moduleUrl = new URL("../lib/db/runtime-lock.mjs", import.meta.url).href;
  const script = `import { acquireRuntimeLock } from ${JSON.stringify(moduleUrl)};
    const result = acquireRuntimeLock(process.argv[1], { mode: "test", host: "127.0.0.1", port: 0 });
    console.log(JSON.stringify({ ok: result.ok }));
    setInterval(() => {}, 1000);`;
  const children = [0, 1].map(() => spawn(process.execPath, ["--input-type=module", "-e", script, db], { stdio: ["ignore", "pipe", "ignore"] }));
  try {
    const outcomes = await Promise.all(children.map(child => new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", () => reject(new Error("Lock fixture process stopped before responding")));
      child.stdout.once("data", chunk => resolve(JSON.parse(String(chunk)).ok));
    })));
    assert.equal(outcomes.filter(Boolean).length, 1);
  } finally {
    await Promise.all(children.map(child => child.exitCode !== null ? Promise.resolve() : new Promise(resolve => { child.once("exit", resolve); child.kill(); })));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("corrupt locks fail closed, updates and releases only touch the owner's lock", () => {
  const { dir, db } = tempDb();
  try {
    fs.writeFileSync(runtimeLockPath(db), "{not json");
    assert.equal(acquireRuntimeLock(db, { mode: "standalone", host: "127.0.0.1", port: 0 }).ok, false);
    fs.unlinkSync(runtimeLockPath(db)); // synthetic fixture only
    const acquired = acquireRuntimeLock(db, { mode: "standalone", host: "127.0.0.1", port: 0 });
    assert.equal(acquired.ok, true);
    assert.equal(acquireRuntimeLock(db, { mode: "migration", host: "127.0.0.1", port: 0 }).ok, false);

    updateRuntimeLock(acquired.lockPath, { port: 8787 });
    assert.equal(JSON.parse(fs.readFileSync(acquired.lockPath, "utf8")).port, 8787);

    fs.writeFileSync(acquired.lockPath, JSON.stringify({ pid: -1, mode: "other" }));
    updateRuntimeLock(acquired.lockPath, { port: 9999 });
    releaseRuntimeLock(acquired.lockPath);
    assert.equal(JSON.parse(fs.readFileSync(acquired.lockPath, "utf8")).pid, -1);

    fs.writeFileSync(acquired.lockPath, JSON.stringify({ pid: process.pid, mode: "standalone" }));
    releaseRuntimeLock(acquired.lockPath);
    assert.equal(fs.existsSync(acquired.lockPath), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
