import { getModelRequestSignal } from "./budget.mjs";

// One deadline covers the provider operation, including retry waits and tool turns.
export async function withCloudDeadline(timeout, callerSignal, run) {
  timeout = Number.isFinite(timeout) && timeout > 0 ? timeout : 60_000;
  const deadline = new AbortController();
  const signals = [deadline.signal, callerSignal, getModelRequestSignal()].filter(Boolean);
  const signal = AbortSignal.any(signals);
  const timer = setTimeout(() => {
    deadline.abort(Object.assign(new Error("Cloud model timed out"), { status: 504, code: "LLM_TIMEOUT" }));
  }, timeout);
  try {
    signal.throwIfAborted();
    const result = await run(signal);
    signal.throwIfAborted();
    return result;
  } catch (error) {
    signal.throwIfAborted();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function cloudUpstreamError(error, upstreamStatus) {
  if (upstreamStatus < 500 || upstreamStatus > 599 || !Number.isInteger(upstreamStatus)) return error;
  return Object.assign(new Error(`Cloud model API returned HTTP ${upstreamStatus}`, { cause: error }), {
    status: 502,
    code: "LLM_UPSTREAM_ERROR",
    upstreamStatus,
  });
}
