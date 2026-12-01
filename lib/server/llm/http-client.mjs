/**
 * Shared HTTP client for LLM providers.
 *
 * All requests use a direct network connection through the system resolver —
 * no VPN bypass, no local-interface binding, no DNS override.
 */

import https from "node:https";
import http from "node:http";
import dns from "node:dns";
import { isIP } from "node:net";

// Local inference endpoints remain supported, but link-local and non-unicast
// addresses are not valid inference destinations. Validate resolved addresses
// inside the connection lookup, not via a separate preflight DNS request.
export function isBlockedProviderAddress(address) {
  const normalized = String(address).toLowerCase().replace(/^\[|\]$/g, "").replace(/^::ffff:/, "");
  if (isIP(normalized) === 4) {
    const [a, b] = normalized.split(".").map(Number);
    return a === 0 || (a === 169 && b === 254) || a >= 224;
  }
  if (isIP(normalized) === 6) return normalized === "::" || /^fe[89ab]/.test(normalized) || normalized.startsWith("ff");
  return false;
}

function providerLookup(hostname, options, callback) {
  dns.lookup(hostname, options, (error, address, family) => {
    if (error) return callback(error);
    const addresses = Array.isArray(address) ? address.map(item => item.address) : [address];
    if (addresses.some(isBlockedProviderAddress)) return callback(new Error("API destination is not permitted"));
    callback(null, address, family);
  });
}

// ── Task-aware socket-idle timeouts ───────────────────────────────────────────
// The socket-idle timeout is complemented by a total request deadline below.
export const TASK_TIMEOUT = {
  grammar:     60_000,
  translation: 60_000,
  ask:         60_000,
  practice:    60_000,
  coach:       120_000,
  handbook:    120_000,
};

export function taskTimeout(taskType, override) {
  return override ?? TASK_TIMEOUT[taskType] ?? 60_000;
}

// ── Keep-Alive agents ─────────────────────────────────────────────────────────
const agents = new Map();

function getAgent(secure = true) {
  const key = secure ? "https" : "http";
  if (!agents.has(key)) {
    agents.set(
      key,
      new (secure ? https.Agent : http.Agent)({
        keepAlive: true,
        keepAliveMsecs: 60000,
        maxSockets: 32,
      })
    );
  }
  return agents.get(key);
}

// ── fetchDirect ───────────────────────────────────────────────────────────────
/**
 * @param {string} url
 * @param {{ method: string, headers: object, body: string, timeout?: number, signal?: AbortSignal }} opts
 */
export async function fetchDirect(url, { method, headers, body, timeout = 60_000, signal }) {
  timeout = Number.isFinite(timeout) && timeout > 0 ? timeout : 60_000;
  const { hostname, host, port, protocol, pathname, search } = new URL(url);
  const secure = protocol === "https:";
  if (!secure && protocol !== "http:") throw new Error("API endpoint must use HTTP or HTTPS");
  if (isBlockedProviderAddress(hostname)) throw new Error("API destination is not permitted");

  return new Promise((resolve, reject) => {
    let settled = false;
    let deadline;
    const done = (fn, val) => { if (!settled) { settled = true; clearTimeout(deadline); fn(val); } };

    try {
      const req = (secure ? https : http).request(
        {
          hostname: hostname.replace(/^\[|\]$/g, ""),
          port: port || (secure ? 443 : 80),
          path: pathname + search,
          method,
          headers: { ...headers, Host: host },
          ...(secure && !isIP(hostname.replace(/^\[|\]$/g, "")) ? { servername: hostname } : {}),
          lookup: providerLookup,
          timeout,
          signal,
          agent: getAgent(secure),
        },
        (res) => {
          const chunks = [];
          let size = 0;
          res.on("data", (c) => {
            size += c.length;
            if (size > 8 * 1024 * 1024) {
              done(reject, new Error("Provider response exceeds the size limit"));
              req.destroy();
              return;
            }
            chunks.push(c);
          });
          res.on("end", () => {
            const text = Buffer.concat(chunks).toString();
            done(resolve, {
              ok: res.statusCode >= 200 && res.statusCode < 300,
              status: res.statusCode,
              text: () => Promise.resolve(text),
              json: () => Promise.resolve(JSON.parse(text)),
            });
          });
          res.on("error", (err) => done(reject, err));
          res.on("aborted", () => done(reject, new Error("Provider response interrupted")));
        }
      );

      req.on("error", (err) => done(reject, err));
      deadline = setTimeout(() => {
        done(reject, new Error(`Request timed out (${timeout / 1000}s)`));
        req.destroy();
      }, timeout);
      req.on("timeout", () => {
        req.destroy();
        done(reject, new Error(`Request timed out (${timeout / 1000}s)`));
      });
      req.write(body);
      req.end();
    } catch (err) {
      done(reject, err);
    }
  });
}
