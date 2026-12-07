import { AsyncLocalStorage } from "node:async_hooks";

const storage = new AsyncLocalStorage();
const DEFAULT_OUTPUT = { grammar: 4096, translation: 4096, practice: 4096, ask: 8192, chat: 8192, text: 8192, handbook: 32768, coach: 32768 };
const positive = (value, fallback, name) => {
  if (value === undefined || value === "") return fallback;
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1) throw new Error(`Invalid ${name}`);
  return number;
};

export function readBudgetLimits(env = process.env) {
  return Object.freeze({
    dailyCalls: positive(env.IGT_LLM_DAILY_CALL_LIMIT, 200, "IGT_LLM_DAILY_CALL_LIMIT"),
    dailyUnits: positive(env.IGT_LLM_DAILY_BUDGET_UNITS, 2_000_000, "IGT_LLM_DAILY_BUDGET_UNITS"),
    requestCalls: positive(env.IGT_LLM_REQUEST_CALL_LIMIT, 8, "IGT_LLM_REQUEST_CALL_LIMIT"),
    requestUnits: positive(env.IGT_LLM_REQUEST_BUDGET_UNITS, 1_200_000, "IGT_LLM_REQUEST_BUDGET_UNITS"),
    inputBytes: positive(env.IGT_LLM_MAX_INPUT_BYTES, 512 * 1024, "IGT_LLM_MAX_INPUT_BYTES"),
    outputTokens: positive(env.IGT_LLM_MAX_OUTPUT_TOKENS, 65_536, "IGT_LLM_MAX_OUTPUT_TOKENS"),
  });
}

function exhausted() {
  return Object.assign(new Error("Model request budget exhausted"), { code: "LLM_BUDGET_EXCEEDED", status: 429 });
}
export const isBudgetError = error => error?.code === "LLM_BUDGET_EXCEEDED";

export function createDailyBudget(db, limits, now = Date.now) {
  const read = db.prepare("SELECT calls, units FROM llm_budget_daily WHERE day = ?");
  const write = db.prepare("INSERT INTO llm_budget_daily (day, calls, units) VALUES (?, 1, ?) ON CONFLICT(day) DO UPDATE SET calls = calls + 1, units = units + excluded.units");
  const reserve = db.transaction(units => {
    const day = new Date(now()).toISOString().slice(0, 10);
    const used = read.get(day) || { calls: 0, units: 0 };
    if (used.calls >= limits.dailyCalls || used.units + units > limits.dailyUnits) throw exhausted();
    write.run(day, units);
  });
  return { limits, reserve: units => reserve.immediate(units) };
}

export function withModelBudget(ledger, signal, run) {
  return storage.run({ ledger, signal, calls: 0, units: 0 }, run);
}

export function getModelRequestSignal() {
  return storage.getStore()?.signal;
}

// Enforce at each actual provider dispatch, not just at a route or manager:
// every fallback key, retry, tool turn and connection test consumes allowance.
// Units are conservative workload reservations, not measured tokens or money.
export function reserveModelCall({ provider, taskType, payload, maxOutputTokens, signal }) {
  const scope = storage.getStore();
  if (!scope) return { maxOutputTokens, signal }; // intentional offline/standalone provider calls are outside Runtime scope
  const { limits } = scope.ledger;
  if (scope.signal?.aborted || signal?.aborted) throw exhausted();
  const input = Buffer.byteLength(JSON.stringify(payload));
  const output = Math.min(limits.outputTokens, Number.isSafeInteger(maxOutputTokens) && maxOutputTokens > 0 ? maxOutputTokens : DEFAULT_OUTPUT[taskType] || 8192);
  const units = input + output;
  if (input > limits.inputBytes || scope.calls >= limits.requestCalls || scope.units + units > limits.requestUnits) throw exhausted();
  // Ollama is normally local inference; per-request bounds still apply.
  // All key-backed and custom compatible endpoints use the durable daily ledger.
  if (provider !== "ollama") scope.ledger.reserve(units);
  scope.calls++; scope.units += units;
  return { maxOutputTokens: output, signal: scope.signal && signal ? AbortSignal.any([scope.signal, signal]) : scope.signal || signal };
}
