import { isLocalPeer, requestPeer } from "./request-guard.mjs";

// Separate remote capacity cannot exhaust the local user's quota or slots.
export function createRequestLimiter({ now = Date.now } = {}) {
  const local = { recent: [], active: 0 };
  const remote = { recent: [], active: 0 };
  return function acquire(req) {
    const isLocal = isLocalPeer(req);
    const pool = isLocal ? local : remote;
    const time = now();
    while (pool.recent.length && time - pool.recent[0].time >= 60_000) pool.recent.shift();
    const peer = requestPeer(req);
    const metered = !isLocal || req.method === "POST" || String(req.url || "").startsWith("/word/lookup");
    if (pool.active >= (isLocal ? 8 : 2)) return null;
    if (metered && (pool.recent.length >= 120 || pool.recent.filter(entry => entry.peer === peer).length >= (isLocal ? 60 : 30))) return null;
    if (metered) pool.recent.push({ time, peer });
    pool.active++;
    let released = false;
    return () => { if (!released) { released = true; pool.active--; } };
  };
}
