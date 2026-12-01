import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import path from "node:path";
import { guardRequest, guardApiRequest } from "../lib/server/request-guard.mjs";
import { createLanAccess, readLanConfig } from "../lib/server/lan-access.mjs";
import { createRequestLimiter } from "../lib/server/request-limiter.mjs";
import { createDispatcher, register } from "../lib/server/router.mjs";
import { publicError } from "../lib/server/public-error.mjs";
import { isBlockedProviderAddress } from "../lib/server/llm/http-client.mjs";
import { runMigrations } from "../lib/db/migrations.mjs";
import { registerLlmSettingsRoutes } from "../lib/server/routes/llm-settings.mjs";
import { registerTtsRoutes } from "../lib/server/routes/tts.mjs";
import { createDailyBudget, readBudgetLimits, withModelBudget } from "../lib/server/llm/budget.mjs";
import { readFileSync } from "node:fs";
import { Writable } from "node:stream";
import { requestSpeech } from "../lib/cli/tts.mjs";
import { setApiBaseUrl } from "../lib/cli/api-client.mjs";

const req = (address, method = "GET", url = "/dashboard") => ({ socket: { remoteAddress: address }, method, url, headers: {} });
function response() {
  return { writeHead(status, headers) { this.status = status; this.headers = headers; }, end(body) { this.body = body; } };
}

async function post(dispatch, url, body) {
  const res = response();
  await dispatch({ ...req("127.0.0.1", "POST", url), on(event, cb) {
    if (event === "data") cb(JSON.stringify(body));
    if (event === "end") cb();
  } }, res);
  return res;
}

test("remote API access is limited to explicitly approved read-only operations", () => {
  const token = "a".repeat(32);
  const access = createLanAccess(token);
  const plain = req("192.0.2.10");
  assert.equal(guardRequest(plain, response()), false);
  const remote = { ...plain, socket: { ...plain.socket, encrypted: true }, headers: { authorization: `Bearer ${token}` } };
  assert.equal(guardRequest(remote, response(), access), true);
  assert.equal(guardApiRequest(remote, response(), access), true);
  const challenge = response();
  assert.equal(guardRequest({ ...remote, headers: {} }, challenge, access), false);
  assert.equal(challenge.status, 401);
  assert.match(challenge.headers["WWW-Authenticate"], /^Basic/);
  assert.equal(guardRequest({ ...remote, socket: plain.socket }, response(), access), false);
  assert.equal(guardRequest({ ...remote, headers: { authorization: `Basic ${Buffer.from(`clearwrite:${token}`).toString("base64")}` } }, response(), access), true);
  assert.equal(readLanConfig({}), null);
  for (const url of ["/settings/llm", "/word/lookup", "/status-message"]) {
    assert.equal(guardApiRequest({ ...remote, url }, response(), access), false);
  }
  for (const url of ["/chat", "/ask", "/coach/report", "/tts/speak", "/ollama/unload", "/future-route"]) {
    assert.equal(guardRequest({ ...remote, method: "POST", url }, response(), access), false);
  }
  assert.equal(guardApiRequest(req("::ffff:127.0.0.1", "POST", "/chat"), response()), true);
});

test("remote rate and concurrency limits are isolated from local capacity", () => {
  let now = 0;
  const acquire = createRequestLimiter({ now: () => now });
  const remote = req("192.0.2.10");
  const first = acquire(remote), second = acquire(remote);
  assert.equal(acquire(remote), null);
  const local = acquire(req("127.0.0.1", "POST", "/chat"));
  assert.equal(typeof local, "function");
  local(); first(); second();
  for (let i = 0; i < 28; i++) acquire(remote)();
  assert.equal(acquire(remote), null);
  acquire(req("192.0.2.11"))();
  acquire(req("127.0.0.1", "POST", "/chat"))();
  now = 60_000;
  acquire(remote)();
});

test("untrusted exception codes and messages do not cross the error boundary", async () => {
  const diagnostic = "synthetic-private-diagnostic";
  const failure = Object.assign(new Error(diagnostic), { code: diagnostic, status: 502 });
  const dispatch = createDispatcher(() => register("GET", "/test", () => { throw failure; }));
  const res = response();
  await dispatch(req("127.0.0.1", "GET", "/test"), res);
  assert.equal(res.status, 502);
  assert.equal(JSON.parse(res.body).error.code, "INTERNAL_ERROR");
  assert.doesNotMatch(res.body, /synthetic-private-diagnostic/);
  assert.equal(publicError(Object.assign(new Error(diagnostic), { code: "LLM_KEYS_MISSING" }), 503).error.code, "LLM_KEYS_MISSING");
});

test("connection testing preserves saved endpoint binding without network access", async () => {
  const profile = { id: "sample", name: "Sample", provider: "custom", baseUrl: "https://models.example.invalid/v1", apiKeys: ["synthetic-fixture"], models: { flash: "model", pro: "model" } };
  const config = { LLMProvider: "custom" };
  const loader = { load: () => config, env: { IGT_LLM_PROFILES: Buffer.from(JSON.stringify([profile])).toString("base64") } };
  const calls = [];
  const dispatch = createDispatcher(() => registerLlmSettingsRoutes({ config, loader, generateConnectionTest: async (_input, _prompt, options) => calls.push(options) }));
  const valid = await post(dispatch, "/settings/llm/test", { profileId: profile.id, model: "model", baseUrl: profile.baseUrl });
  assert.equal(valid.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].apiKey, "synthetic-fixture");
  const changed = await post(dispatch, "/settings/llm/test", { profileId: profile.id, model: "model", baseUrl: "https://other.example.invalid/v1" });
  assert.equal(changed.status, 400);
  assert.equal(calls.length, 1);
});

test("TTS upstream error body is not read or returned, and client errors are not retried", async () => {
  let calls = 0;
  const dispatch = createDispatcher(() => registerTtsRoutes({
    getConfig: () => ({ enabled: true, baseUrl: "http://localhost:8880", model: "model", voice: "voice", format: "wav" }),
    fetchSpeech: async () => {
      calls++;
      return { ok: false, status: 400, text: () => assert.fail("upstream error body must not be read") };
    },
  }));
  const result = await post(dispatch, "/tts/speak", { text: "Hello" });
  assert.equal(result.status, 502);
  assert.equal(calls, 1);
  assert.equal(JSON.parse(result.body).error, "TTS service returned an unsuccessful response");
});

test("TTS shares the runtime budget and returns bounded private audio", async t => {
  const db = new Database(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/005_llm_budget.sql", import.meta.url), "utf8"));
  const ledger = createDailyBudget(db, { ...readBudgetLimits({}), dailyCalls: 1 });
  let calls = 0;
  const dispatch = createDispatcher(() => registerTtsRoutes({
    getConfig: () => ({ enabled: true, baseUrl: "http://localhost:8880", model: "model", voice: "voice", format: "mp3" }),
    fetchSpeech: async () => { calls++; return new Response(new Uint8Array([1, 2, 3])); },
  }));
  const run = body => withModelBudget(ledger, undefined, () => post(dispatch, "/tts/speak", body));
  assert.equal((await run({ text: "a".repeat(16385) })).status, 400);
  assert.equal(calls, 0);
  const valid = await run({ text: "Hello" });
  assert.equal(valid.status, 200);
  assert.equal(valid.headers["Cache-Control"], "no-store");
  assert.deepEqual(valid.body, Buffer.from([1, 2, 3]));
  const denied = await run({ text: "Hello" });
  assert.equal(denied.status, 429);
  assert.equal(JSON.parse(denied.body).error.code, "LLM_BUDGET_EXCEEDED");
  assert.equal(calls, 1);
});

test("TTS stops reading oversized audio without retry", async () => {
  let calls = 0;
  const dispatch = createDispatcher(() => registerTtsRoutes({
    getConfig: () => ({ enabled: true, baseUrl: "http://localhost:8880", model: "model", voice: "voice", format: "wav" }),
    fetchSpeech: async () => { calls++; return new Response(new Uint8Array(16 * 1024 * 1024 + 1)); },
  }));
  assert.equal((await post(dispatch, "/tts/speak", { text: "Hello" })).status, 502);
  assert.equal(calls, 1);
});

test("CLI sends both speech modes to the Runtime through the same HTTP boundary", async t => {
  setApiBaseUrl("http://127.0.0.1:12345");
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push({ path: url.pathname, text: JSON.parse(options.body).text });
    return new Response();
  });
  await requestSpeech("Fixture", { format: "wav" });
  await requestSpeech("Fixture", { stream: true });
  assert.deepEqual(requests, [{ path: "/tts/speak", text: "Fixture" }, { path: "/tts/stream", text: "Fixture" }]);
});

test("streaming speech shares the persistent allowance and streams private audio", async t => {
  const db = new Database(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/005_llm_budget.sql", import.meta.url), "utf8"));
  const ledger = createDailyBudget(db, { ...readBudgetLimits({}), dailyCalls: 1 });
  let calls = 0;
  const dispatch = createDispatcher(() => registerTtsRoutes({
    getConfig: () => ({ enabled: true, stream: true, baseUrl: "http://localhost:8880" }),
    fetchSpeech: async () => { calls++; return new Response(new Uint8Array([1, 2, 3])); },
  }));
  const chunks = [];
  const res = new Writable({ write(chunk, _, cb) { chunks.push(chunk); cb(); } });
  res.writeHead = (status, headers) => { res.status = status; res.headers = headers; };
  await withModelBudget(ledger, undefined, () => dispatch({ ...req("127.0.0.1", "POST", "/tts/stream"), on(event, cb) {
    if (event === "data") cb(JSON.stringify({ text: "Fixture" }));
    if (event === "end") cb();
  } }, res));
  assert.equal(res.status, 200);
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.deepEqual(Buffer.concat(chunks), Buffer.from([1, 2, 3]));
  const denied = await withModelBudget(ledger, undefined, () => post(dispatch, "/tts/stream", { text: "Fixture" }));
  assert.equal(denied.status, 429);
  assert.equal(calls, 1);
});

test("provider address policy preserves intentional local inference and excludes link-local addresses", () => {
  for (const address of ["127.0.0.1", "192.168.1.10", "::1"]) assert.equal(isBlockedProviderAddress(address), false);
  for (const address of ["169.254.1.1", "0.0.0.0", "fe80::1", "ff02::1"]) assert.equal(isBlockedProviderAddress(address), true);
});

test("inconsistent migration history stops without deleting history or tables", async t => {
  const db = new Database(":memory:");
  t.after(() => db.close());
  const migrations = path.join(import.meta.dirname, "..", "migrations");
  db.exec("CREATE TABLE schema_version (id INTEGER PRIMARY KEY, filename TEXT); INSERT INTO schema_version VALUES (1, '001_legacy.sql'); CREATE TABLE inputs (id INTEGER PRIMARY KEY); INSERT INTO inputs VALUES (1);");
  await assert.rejects(runMigrations(db, migrations), /history differs/);
  assert.equal(db.prepare("SELECT filename FROM schema_version WHERE id = 1").get().filename, "001_legacy.sql");
  assert.equal(db.prepare("SELECT count(*) AS n FROM inputs").get().n, 1);
});

test("missing baseline table stops instead of replaying migrations", async t => {
  const db = new Database(":memory:");
  t.after(() => db.close());
  db.exec("CREATE TABLE schema_version (id INTEGER PRIMARY KEY, filename TEXT); INSERT INTO schema_version VALUES (1, '001_initial_schema.sql'); CREATE TABLE srs_cards (id INTEGER PRIMARY KEY);");
  await assert.rejects(runMigrations(db, path.join(import.meta.dirname, "..", "migrations")), /missing status_messages/);
  assert.equal(db.prepare("SELECT count(*) AS n FROM schema_version").get().n, 1);
});
