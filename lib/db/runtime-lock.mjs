// Single-writer guard: one live Local Runtime per database. Development and
// production share the same live database, so a second instance must refuse to
// start instead of silently creating two writers.
import fs from "node:fs";

function isAlive(pid) {
  try { process.kill(pid, 0); return true; }
  catch (e) { return e.code !== "ESRCH"; }
}

export function runtimeLockPath(dbPath) {
  return `${dbPath}.runtime-lock`;
}

export function acquireRuntimeLock(dbPath, { mode, host, port }) {
  const lockPath = runtimeLockPath(dbPath);
  // Serialize stale-lock inspection and replacement as well as first creation.
  // An interrupted guard is intentionally fail-closed, not silently reclaimed.
  const guard = `${lockPath}.guard`;
  try { fs.mkdirSync(guard); }
  catch (error) {
    if (error.code === "EEXIST") return { ok: false, existing: { mode: "lock acquisition in progress or interrupted" }, lockPath };
    throw error;
  }
  try {
    if (fs.existsSync(lockPath)) {
      let existing;
      try { existing = JSON.parse(fs.readFileSync(lockPath, "utf8")); }
      catch { return { ok: false, existing: { mode: "unreadable lock; manual inspection required" }, lockPath }; }
      if (!Number.isInteger(existing?.pid) || existing.pid <= 0 || isAlive(existing.pid)) {
        return { ok: false, existing: existing || {}, lockPath };
      }
      fs.unlinkSync(lockPath);
    }
    fs.writeFileSync(lockPath, JSON.stringify({
      pid: process.pid, mode, host, port, startedAt: new Date().toISOString(),
    }, null, 2), { flag: "wx" });
    return { ok: true, lockPath };
  } finally {
    fs.rmdirSync(guard);
  }
}

export function updateRuntimeLock(lockPath, updates) {
  try {
    const current = JSON.parse(fs.readFileSync(lockPath, "utf8"));
    if (current.pid !== process.pid) return;
    fs.writeFileSync(lockPath, JSON.stringify({ ...current, ...updates }, null, 2));
  } catch { /* lock already removed */ }
}

export function releaseRuntimeLock(lockPath) {
  try {
    const current = JSON.parse(fs.readFileSync(lockPath, "utf8"));
    if (current.pid === process.pid) fs.unlinkSync(lockPath);
  } catch { /* lock already removed */ }
}
