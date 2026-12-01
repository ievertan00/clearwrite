import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import { readFileSync } from "node:fs";
import { mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createDailyBudget, readBudgetLimits, reserveModelCall, withModelBudget } from "../lib/server/llm/budget.mjs";
import { publicError } from "../lib/server/public-error.mjs";
import { createOpenAICompatProvider } from "../lib/server/llm/openai-compat.mjs";
import gemini from "../lib/server/llm/gemini.mjs";
import ollama from "../lib/server/llm/ollama.mjs";

test("durable reservations, request bounds, UTC rollover and local inference", t => {
  const db = new Database(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/005_llm_budget.sql", import.meta.url), "utf8"));
  const limits = { ...readBudgetLimits({}), dailyCalls: 3, requestCalls: 2, outputTokens: 100 };
  let now = Date.UTC(2026, 0, 1);
  const ledger = () => createDailyBudget(db, limits, () => now);
  const call = (provider = "custom") => reserveModelCall({ provider, payload: { text: "fixture" }, maxOutputTokens: 1000 });
  const exceeds = { code: "LLM_BUDGET_EXCEEDED", status: 429 };
  withModelBudget(ledger(), undefined, () => {
    assert.equal(call().maxOutputTokens, 100);
    call();
    assert.throws(call, exceeds);
  });
  withModelBudget(ledger(), undefined, () => {
    call();
    assert.throws(call, exceeds);
  });
  withModelBudget(ledger(), undefined, () => {
    call("ollama"); call("ollama");
    assert.throws(() => call("ollama"), exceeds);
  });
  assert.equal(db.prepare("SELECT calls FROM llm_budget_daily").get().calls, 3);
  now += 86400000;
  withModelBudget(ledger(), undefined, () => call());
  assert.equal(db.prepare("SELECT count(*) AS n FROM llm_budget_daily").get().n, 2);
  const controller = new AbortController();
  controller.abort();
  withModelBudget(ledger(), controller.signal, () => assert.throws(call, exceeds));
  assert.equal(publicError(Object.assign(new Error("fixture"), exceeds), 429).error.retryable, false);
});

test("invalid budget configuration is rejected", () => {
  assert.throws(() => readBudgetLimits({ IGT_LLM_DAILY_CALL_LIMIT: "0" }), /Invalid/);
});

test("daily reservation survives a fresh process opening the same disposable database", t => {
  const dir = mkdtempSync(join(tmpdir(), "igt-budget-"));
  const filename = join(dir, "budget.db");
  t.after(() => { unlinkSync(filename); rmdirSync(dir); });
  const db = new Database(filename);
  db.exec(readFileSync(new URL("../migrations/005_llm_budget.sql", import.meta.url), "utf8"));
  createDailyBudget(db, { ...readBudgetLimits({}), dailyCalls: 1 }, () => 0).reserve(100);
  db.close();
  const moduleUrl = new URL("../lib/server/llm/budget.mjs", import.meta.url).href;
  const script = `import Database from 'better-sqlite3'; import { createDailyBudget, readBudgetLimits } from ${JSON.stringify(moduleUrl)}; const db = new Database(process.argv[1]); try { createDailyBudget(db, {...readBudgetLimits({}), dailyCalls: 1}, () => 0).reserve(100); process.exitCode = 2; } catch (e) { if(e.code !== 'LLM_BUDGET_EXCEEDED') throw e; } finally { db.close(); }`;
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", script, filename], { encoding: "utf8", timeout: 5000 });
  assert.equal(result.status, 0, result.stderr);
});

function fixture(t, overrides = {}) {
  const db = new Database(":memory:");
  t.after(() => db.close());
  db.exec(readFileSync(new URL("../migrations/005_llm_budget.sql", import.meta.url), "utf8"));
  const ledger = createDailyBudget(db, { ...readBudgetLimits({}), requestCalls: 1, outputTokens: 128, ...overrides });
  return { run: fn => withModelBudget(ledger, undefined, fn), calls: () => db.prepare("SELECT coalesce(sum(calls), 0) AS n FROM llm_budget_daily").get().n };
}

const exceeded = { code: "LLM_BUDGET_EXCEEDED", status: 429 };
const options = { config: { ModelProfileId: "fixture", SelectedModel: "fixture-model", CustomApiKeys: ["fixture-a", "fixture-b"], GeminiApiKeys: ["fixture-a", "fixture-b"] }, maxOutputTokens: 500, timeout: 20 };
const tools = [{ name: "lookup", description: "Fixture lookup", parameters: { type: "object", properties: { query: { type: "string" } } } }];
const execute = async () => ({ result: "Fixture result", sources: [] });

test("compatible provider reserves before each fallback attempt and caps output", async t => {
  const budget = fixture(t);
  const bodies = [];
  const provider = createOpenAICompatProvider({ name: "custom", defaultBaseUrl: "https://fixture.invalid/v1", keyConfigArray: "CustomApiKeys", fetcher: async (_, request) => {
    bodies.push(JSON.parse(request.body));
    return { ok: false, status: 401, text: async () => "fixture" };
  } });
  await assert.rejects(budget.run(() => provider.generateWithFallback("Fixture", "", options)), exceeded);
  assert.equal(bodies.length, 1);
  assert.equal(bodies[0].max_tokens, 128);
  assert.equal(budget.calls(), 1);
});

test("compatible provider reserves each tool round", async t => {
  const budget = fixture(t);
  let calls = 0;
  const provider = createOpenAICompatProvider({ name: "custom", defaultBaseUrl: "https://fixture.invalid/v1", keyConfigArray: "CustomApiKeys", fetcher: async () => {
    calls++;
    return { ok: true, json: async () => ({ choices: [{ message: { tool_calls: [{ id: "fixture", function: { name: "lookup", arguments: '{"query":"fixture"}' } }] } }] }) };
  } });
  await assert.rejects(budget.run(() => provider.generateWithTools("Fixture", "", tools, execute, options)), exceeded);
  assert.equal(calls, 1);
  assert.equal(budget.calls(), 1);
});

test("Gemini SDK caps output and reserves each actual tool round", async t => {
  const budget = fixture(t, { requestCalls: 2 });
  const bodies = [];
  t.mock.method(globalThis, "fetch", async (_, request) => {
    bodies.push(JSON.parse(request.body));
    const parts = bodies.length === 1 ? [{ functionCall: { name: "lookup", args: { query: "fixture" } } }] : [{ text: "Fixture answer" }];
    return new Response(JSON.stringify({ candidates: [{ content: { role: "model", parts }, finishReason: "STOP" }] }), { headers: { "Content-Type": "application/json" } });
  });
  const result = await budget.run(() => gemini.generateWithTools("Fixture", "Fixture instructions", tools, execute, options));
  assert.equal(result.content, "Fixture answer");
  assert.equal(bodies.length, 2);
  assert.ok(bodies.every(body => body.generationConfig.maxOutputTokens === 128));
  assert.equal(budget.calls(), 2);
});

test("Gemini SDK accounts for unsuccessful calls and denies subsequent dispatch", async t => {
  const budget = fixture(t);
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (_, request) => {
    calls++;
    assert.equal(JSON.parse(request.body).generationConfig.maxOutputTokens, 128);
    return new Response(JSON.stringify({ error: { message: "Fixture" } }), { status: 401, headers: { "Content-Type": "application/json" } });
  });
  await assert.rejects(budget.run(() => gemini.generateWithFallback("Fixture", "Fixture instructions", options)), exceeded);
  assert.equal(calls, 1);
  assert.equal(budget.calls(), 1);
});

test("oversized input is rejected before dispatch without consuming daily allowance", async t => {
  const budget = fixture(t, { inputBytes: 32 });
  const provider = createOpenAICompatProvider({ name: "custom", defaultBaseUrl: "https://fixture.invalid/v1", keyConfigArray: "CustomApiKeys", fetcher: async () => assert.fail("unexpected dispatch") });
  await assert.rejects(budget.run(() => provider.generate("Fixture", "", options)), exceeded);
  assert.equal(budget.calls(), 0);
});

test("Ollama receives output cap and retains request limit", async t => {
  const budget = fixture(t);
  const bodies = [];
  const fetcher = async (_, request) => {
    bodies.push(JSON.parse(request.body));
    return { ok: true, json: async () => ({ message: { content: "Fixture" } }) };
  };
  await budget.run(async () => {
    await ollama.generate("Fixture", "", { ...options, fetcher });
    await assert.rejects(ollama.generateWithFallback("Fixture", "", { ...options, fetcher }), exceeded);
  });
  assert.equal(bodies.length, 1);
  assert.equal(bodies[0].options.num_predict, 128);
  assert.equal(budget.calls(), 0);
});
