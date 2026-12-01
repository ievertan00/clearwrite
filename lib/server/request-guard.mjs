// Host/Origin allowlist for the single-user runtime. The Web client is
// same-origin (Vite proxies the API in dev), so cross-origin browser requests
// are rejected outright; header-less clients such as the CLI still pass.
import os from "node:os";
import { errorPayload } from "../contracts/errors.mjs";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);
const HOST_CACHE_MS = 60_000;
let cachedHosts = null;
let cachedAt = 0;

function hostnameWithoutPort(value) {
  const host = String(value).trim().toLowerCase();
  if (host.startsWith("[")) return host.slice(1, host.indexOf("]"));
  return host.split(":")[0];
}

function allowedHosts() {
  const now = Date.now();
  if (cachedHosts && now - cachedAt < HOST_CACHE_MS) return cachedHosts;
  const hosts = new Set([...LOOPBACK, os.hostname().toLowerCase()]);
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses || []) hosts.add(address.address.toLowerCase());
  }
  for (const extra of (process.env.IGT_ALLOWED_HOSTS || "").split(",")) {
    if (extra.trim()) hosts.add(extra.trim().toLowerCase());
  }
  cachedHosts = hosts;
  cachedAt = now;
  return hosts;
}

export function isRemoteMode(host = process.env.IGT_SERVER_HOST || "127.0.0.1") {
  return !LOOPBACK.has(host.trim().toLowerCase());
}

export function requestPeer(req) {
  return req.socket?.remoteAddress?.toLowerCase().replace(/^::ffff:/, "") || "";
}

export function isLocalPeer(req) {
  const peer = requestPeer(req);
  return Boolean(peer && (LOOPBACK.has(peer) || /^127\./.test(peer)));
}

function reject(res, message) {
  res.writeHead(403, { "Content-Type": "application/json" });
  res.end(JSON.stringify(errorPayload("FORBIDDEN_ORIGIN", message)));
  return false;
}

function authorizeLan(req, res, access) {
  if (!access || req.socket?.encrypted !== true) return reject(res, "Remote access requires the authenticated HTTPS listener");
  if (!access.authenticate(req.headers?.authorization)) {
    res.writeHead(401, { "Content-Type": "application/json", "Cache-Control": "no-store", "WWW-Authenticate": 'Basic realm="ClearWrite read-only", charset="UTF-8"' });
    res.end(JSON.stringify(errorPayload("UNAUTHORIZED", "LAN access requires authentication")));
    return false;
  }
  return true;
}

export function guardRequest(req, res, lanAccess = null) {
  const headers = req.headers || {};
  // Never trust the Host header as proof that a connection is local.
  const remote = Boolean(lanAccess) || Boolean(requestPeer(req) && !isLocalPeer(req));
  if (remote && !authorizeLan(req, res, lanAccess)) return false;
  if (remote && req.method !== "GET") {
    return reject(res, "Remote access is read-only; use the host computer for this action");
  }
  const hosts = allowedHosts();
  const hostHeader = headers.host ? hostnameWithoutPort(headers.host) : "";
  if (hostHeader && !hosts.has(hostHeader)) {
    return reject(res, "This host is not allowed to reach the runtime");
  }
  if (headers.origin) {
    let origin, originHost, requestHost;
    try {
      origin = new URL(headers.origin);
      if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password) throw new Error("invalid origin");
      originHost = origin.hostname.toLowerCase().replace(/^\[|\]$/g, "");
      requestHost = headers.host ? new URL(`${origin.protocol}//${headers.host}`).host.toLowerCase() : "";
    }
    catch { return reject(res, "Invalid request origin"); }
    if (!hosts.has(originHost) || !requestHost || origin.host.toLowerCase() !== requestHost) {
      return reject(res, "Cross-origin requests are not accepted");
    }
  }
  return true;
}

// Explicit API allowlist after static handling. GET is not necessarily read-only
// (word lookup can call a paid model; status-message mutates its history).
const REMOTE_READS = new Set(["/health", "/dashboard", "/dashboard/growth", "/dashboard/records", "/dashboard/record", "/dashboard/practice-log", "/stats", "/today", "/review/due", "/vocab/words", "/vocab/history", "/ask/notes", "/ask/notes/read", "/handbook", "/handbook/reports", "/handbook/reports/read", "/handbook/reports/compare", "/handbook/reports/export", "/coach", "/coach/reports"]);

export function guardApiRequest(req, res, lanAccess = null) {
  if (!lanAccess && isLocalPeer(req)) return true;
  if (!authorizeLan(req, res, lanAccess)) return false;
  const pathname = String(req.url || "").split("?")[0];
  if (req.method === "GET" && (REMOTE_READS.has(pathname) || /^\/coach\/reports\/[a-f0-9]{24}$/.test(pathname))) return true;
  return reject(res, "This API requires a local connection");
}
