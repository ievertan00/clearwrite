import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import gemini from "../lib/server/llm/gemini.mjs";
import { createOpenAICompatProvider } from "../lib/server/llm/openai-compat.mjs";
import { createDispatcher } from "../lib/server/router.mjs";
import { registerAskRoutes } from "../lib/server/routes/ask.mjs";

async function listen(t, handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}`;
}

async function ask(t, upstream, timeout) {
  const baseUrl = await listen(t, upstream);
  const provider = createOpenAICompatProvider({
    name: "custom",
    defaultBaseUrl: baseUrl,
    keyConfigArray: "CustomApiKeys",
  });
  const config = {
    ModelProfileId: "fixture",
    SelectedModel: "fixture",
    CustomApiKeys: ["fixture-a", "fixture-b"],
    Prompts: { AskPrompt: "Answer the question." },
  };
  const llm = {
    config,
    getCurrentProvider: () => provider,
    generateWithFallback: (question, prompt, options) =>
      provider.generateWithFallback(question, prompt, { ...options, config, timeout }),
  };
  const runtime = await listen(t, createDispatcher(() =>
    registerAskRoutes({ getLLMManager: async () => llm, config })));
  return fetch(`${runtime}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: "How do I use this word?", messages: [] }),
    signal: AbortSignal.timeout(6000),
  });
}

test("a stalled cloud provider returns a retryable 504 without trying every key", async (t) => {
  let calls = 0;
  const response = await ask(t, (req) => {
    req.resume();
    calls++;
  }, 100);
  assert.equal(response.status, 504);
  assert.equal(calls, 1);
  assert.deepEqual((await response.json()).error, {
    code: "LLM_TIMEOUT",
    message: "The model did not respond in time. Try again or choose a faster model.",
    retryable: true,
  });
});

test("a fast cloud 500 can be retried successfully", async (t) => {
  let calls = 0;
  const response = await ask(t, (req, res) => {
    req.resume();
    if (++calls === 1) {
      res.writeHead(500).end("synthetic upstream detail");
      return;
    }
    res.end(JSON.stringify({ choices: [{ message: { content: '{"answer":"Example answer."}' } }] }));
  }, 2000);
  assert.equal(response.status, 200);
  assert.equal(calls, 2);
  assert.equal((await response.json()).data.answer, "Example answer.");
});

test("repeated cloud 500s consume one deadline, including retry delays", async (t) => {
  let calls = 0;
  const response = await ask(t, (req, res) => {
    req.resume();
    calls++;
    res.writeHead(500).end("synthetic upstream detail");
  }, 100);
  assert.equal(response.status, 504);
  assert.equal(calls, 1);
});

test("terminal upstream failures return a retryable 502 with a safe message", async (t) => {
  let calls = 0;
  const response = await ask(t, (req, res) => {
    req.resume();
    calls++;
    res.writeHead(501).end("synthetic upstream detail");
  }, 2000);
  assert.equal(response.status, 502);
  assert.equal(calls, 2);
  assert.deepEqual((await response.json()).error, {
    code: "LLM_UPSTREAM_ERROR",
    message: "The model provider returned a server error. Please try again shortly.",
    retryable: true,
  });
});

test("Gemini aborts an in-progress request when the shared deadline expires", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (_url, { signal }) => {
    calls++;
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  });
  const config = { ModelProfileId: "fixture", SelectedModel: "fixture", GeminiApiKeys: ["fixture-a", "fixture-b"] };
  await assert.rejects(gemini.generateWithFallback("Fixture", "", { config, timeout: 100 }), {
    code: "LLM_TIMEOUT",
    status: 504,
  });
  assert.equal(calls, 1);
});

test("compatible tool calls use the same deadline across turns", async (t) => {
  let calls = 0;
  const provider = createOpenAICompatProvider({
    name: "custom",
    defaultBaseUrl: "https://fixture.invalid",
    keyConfigArray: "CustomApiKeys",
    fetcher: async (_url, { signal }) => {
      calls++;
      if (calls === 1) {
        return Response.json({ choices: [{ message: {
          tool_calls: [{ id: "lookup-1", function: { name: "lookup", arguments: '{"query":"grammar"}' } }],
        } }] });
      }
      return new Promise((_, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    },
  });
  const config = { ModelProfileId: "fixture", SelectedModel: "fixture", CustomApiKeys: ["fixture-a", "fixture-b"] };
  const execute = async () => ({ sources: [], result: "Synthetic lookup." });
  await assert.rejects(provider.generateWithTools("Fixture", "", [{ name: "lookup" }], execute, { config, timeout: 100 }), {
    code: "LLM_TIMEOUT",
    status: 504,
  });
  assert.equal(calls, 2);
});

test("official DeepSeek V4 Pro structured grammar requests skip thinking", async () => {
  const bodies = [];
  const provider = createOpenAICompatProvider({
    name: "custom",
    baseUrlConfigKey: "CustomApiBase",
    keyConfigArray: "CustomApiKeys",
    fetcher: async (_url, { body }) => {
      bodies.push(JSON.parse(body));
      return Response.json({ choices: [{ finish_reason: "stop", message: { content: "{}" } }] });
    },
  });
  const config = {
    ModelProfileId: "fixture",
    SelectedModel: "deepseek-v4-pro",
    CustomApiKeys: ["fixture"],
    CustomApiBase: "https://api.deepseek.com/v1",
  };
  const options = { config, maxOutputTokens: 4096, jsonSchema: {}, taskType: "grammar" };
  await provider.generateWithFallback("Example", "Return JSON.", options);
  await provider.generateWithFallback("Example", "Return JSON.", { ...options, taskType: "coach" });
  await provider.generateWithFallback("Example", "Return JSON.", {
    ...options,
    config: { ...config, CustomApiBase: "https://fixture.invalid/v1" },
  });
  assert.deepEqual(bodies[0].thinking, { type: "disabled" });
  assert.equal(bodies[0].max_tokens, 4096);
  assert.equal(bodies[1].thinking, undefined);
  assert.equal(bodies[2].thinking, undefined);
});
