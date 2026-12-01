import fs from "node:fs";
import net from "node:net";
import { createSecureContext } from "node:tls";
import { createHash, timingSafeEqual } from "node:crypto";

const digest = value => createHash("sha256").update(value).digest();

export function createLanAccess(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{32,256}$/.test(token)) throw new Error("IGT_LAN_ACCESS_TOKEN must contain 32–256 URL-safe characters");
  const expected = digest(token);
  return Object.freeze({ authenticate(header) {
    if (typeof header !== "string" || header.length > 1024) return false;
    let candidate;
    if (header.startsWith("Bearer ")) candidate = header.slice(7);
    else if (header.startsWith("Basic ")) {
      const credentials = Buffer.from(header.slice(6), "base64").toString("utf8");
      if (credentials.startsWith("clearwrite:")) candidate = credentials.slice("clearwrite:".length);
    }
    return typeof candidate === "string" && timingSafeEqual(digest(candidate), expected);
  } });
}

// Separate TLS read-only listener; the primary HTTP/ADB/CLI listener remains
// loopback-only. No insecure LAN fallback when a certificate or token is absent.
export function readLanConfig(env = process.env) {
  if (!env.IGT_LAN_HOST) return null;
  const host = env.IGT_LAN_HOST.trim();
  if (!net.isIP(host) || ["0.0.0.0", "::", "::1"].includes(host) || host.startsWith("127.")) throw new Error("IGT_LAN_HOST must be a specific non-loopback interface IP address");
  const port = Number(env.IGT_LAN_PORT || 8443);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid IGT_LAN_PORT");
  const access = createLanAccess(env.IGT_LAN_ACCESS_TOKEN);
  if (!env.IGT_LAN_TLS_CERT || !env.IGT_LAN_TLS_KEY) throw new Error("LAN access requires IGT_LAN_TLS_CERT and IGT_LAN_TLS_KEY");
  const tls = { cert: fs.readFileSync(env.IGT_LAN_TLS_CERT), key: fs.readFileSync(env.IGT_LAN_TLS_KEY), minVersion: "TLSv1.2" };
  createSecureContext(tls); // refuse invalid certificates/keys before touching the database
  return { host, port, access, tls };
}
