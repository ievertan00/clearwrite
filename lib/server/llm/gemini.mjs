/**
 * Google Gemini LLM Provider
 * Refactored from original implementation to use unified interface
 * Supports task-aware model selection (flash for grammar, pro for handbook)
 */

import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { taskTimeout } from "./http-client.mjs";
import { resolveModel } from "./model-resolver.mjs";
import { reserveModelCall, isBudgetError } from "./budget.mjs";
import { cloudUpstreamError, withCloudDeadline } from "./cloud-deadline.mjs";

/**
 * Get API keys for Gemini
 * Priority: Environment variable > Config (GeminiApiKeys from .env)
 */
function getApiKeys(config) {
  if (config.ModelProfileId) return [...(config.GeminiApiKeys || [])];
  const keys = [];

  // Check environment variable (single key for backward compatibility)
  if (process.env.GOOGLE_API_KEY) {
    keys.push(process.env.GOOGLE_API_KEY);
  }

  // Check config for Gemini-specific keys (from .env GeminiApiKeys)
  if (config.GeminiApiKeys && Array.isArray(config.GeminiApiKeys) && config.GeminiApiKeys.length > 0) {
    keys.push(...config.GeminiApiKeys);
  } else if (config.ApiKeys && Array.isArray(config.ApiKeys) && config.ApiKeys.length > 0) {
    // Backward compatibility with old config format
    keys.push(...config.ApiKeys);
  } else if (config.ApiKey) {
    // Support old single key format
    keys.push(config.ApiKey);
  }

  return keys;
}

/**
 * Get model name from config or use default
 * @param {Object} config - Configuration object
 * @param {string} taskType - Task type (grammar, handbook, practice)
 * @returns {string} Model name
 */
function getModelName(config, taskType = "grammar") {
  const { model } = resolveModel("gemini", taskType, config);
  return model;
}

/**
 * Generate content using Gemini SDK
 * @param {string} input - User input text
 * @param {string} systemPrompt - System prompt/instruction
 * @param {Object} options - Additional options
 * @returns {Promise<string>} Generated text
 */
function buildModelConfig(config, taskType, systemPrompt, jsonSchema, maxOutputTokens) {
  const cfg = {
    model: getModelName(config, taskType),
    systemInstruction: systemPrompt,
  };
  if (jsonSchema) {
    cfg.generationConfig = {
      responseMimeType: "application/json",
      responseSchema: jsonSchema,
    };
  }
  if (Number.isInteger(maxOutputTokens) && maxOutputTokens > 0) cfg.generationConfig = { ...cfg.generationConfig, maxOutputTokens };
  return cfg;
}

const MISSING_API_KEY = "No Gemini API keys found. Add a key in Web Model Settings or set GOOGLE_API_KEYS in .env.";

async function generate(input, systemPrompt, options = {}) {
  const { config, taskType = "grammar", jsonSchema, signal } = options;
  const keys = getApiKeys(config);

  if (keys.length === 0) {
    throw new Error(MISSING_API_KEY);
  }

  signal.throwIfAborted();
  const reservation = reserveModelCall({ provider: "gemini", taskType, payload: { input, systemPrompt, jsonSchema }, maxOutputTokens: options.maxOutputTokens, signal });
  const genAI = new GoogleGenerativeAI(keys[0]);
  const model = genAI.getGenerativeModel(buildModelConfig(config, taskType, systemPrompt, jsonSchema, reservation.maxOutputTokens));
  try {
    const result = await model.generateContent(input, { signal: reservation.signal });
    return result.response.text().trim();
  } catch (error) {
    throw cloudUpstreamError(error, error.status);
  }
}

/**
 * Generate content with automatic retry on failure (tries all keys)
 * @param {string} input - User input text
 * @param {string} systemPrompt - System prompt/instruction
 * @param {Object} options - Additional options
 * @returns {Promise<string>} Generated text
 */
async function generateWithFallback(input, systemPrompt, options = {}) {
  const { config, taskType = "grammar", jsonSchema } = options;
  const keys = getApiKeys(config);

  if (keys.length === 0) {
    throw new Error(MISSING_API_KEY);
  }

  let lastError;
  const MAX_RETRIES_PER_KEY = 2;

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let attempts = 0;

    while (attempts <= MAX_RETRIES_PER_KEY) {
      options.signal.throwIfAborted();
      try {
        const reservation = reserveModelCall({ provider: "gemini", taskType, payload: { input, systemPrompt, jsonSchema }, maxOutputTokens: options.maxOutputTokens, signal: options.signal });
        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel(buildModelConfig(config, taskType, systemPrompt, jsonSchema, reservation.maxOutputTokens));
        const result = await model.generateContent(input, { signal: reservation.signal });
        return result.response.text().trim();
      } catch (error) {
        if (isBudgetError(error) || options.signal?.aborted) throw error;
        lastError = error;
        attempts++;

        // If it's an auth/quota error, don't retry this key, move to next
        if (isAuthOrQuotaErr(error)) {
          break;
        }

        // If it's a network error and we have retries left, wait a bit and retry
        if (isNetworkErr(error) && attempts <= MAX_RETRIES_PER_KEY) {
          await delay(attempts * 500, undefined, { signal: options.signal });
          continue;
        }

        // Otherwise, move to next key
        break;
      }
    }
  }

  throw cloudUpstreamError(new Error(`Gemini API failed. Error: ${lastError.message}`, { cause: lastError }), lastError.status);
}

// ── Shared error classifiers ──────────────────────────────────────────────────

function isNetworkErr({ message: msg, status }) {
  if (status) return [500, 502, 503, 504].includes(status);
  return (
    msg.includes("ECONNRESET") || msg.includes("ETIMEDOUT") ||
    msg.includes("ECONNREFUSED") || msg.includes("socket disconnected") ||
    msg.includes("TLS connection") || msg.includes("EAI_AGAIN") ||
    msg.includes("ENOTFOUND") || msg.includes("fetch failed") ||
    msg.includes("500") || msg.includes("502") ||
    msg.includes("503") || msg.includes("504")
  );
}

function isAuthOrQuotaErr({ message: msg, status }) {
  if (status) return [401, 403, 429].includes(status);
  return msg.includes("401") || msg.includes("403") || msg.includes("429");
}

// ── Tool helpers ──────────────────────────────────────────────────────────────

function toGeminiFunctionDeclaration(toolDef) {
  return { name: toolDef.name, description: toolDef.description, parameters: toolDef.parameters };
}

function dedup(sources) {
  const seen = new Set();
  return sources.filter(s => {
    const key = `${s.book}||${s.unit}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Generate with native function-calling support (tool loop).
 * NOTE: Gemini cannot combine responseSchema with tools in the same request.
 * The final answer is plain markdown prose, not structured JSON.
 *
 * @param {string} userMessage
 * @param {string} systemPrompt
 * @param {Array} toolDefs    - canonical tool defs (from lib/db/grammar-ref.mjs)
 * @param {Function} toolExecutor - async ({ query }) => { result, sources }
 * @param {Object} options    - { config, taskType }
 * @returns {Promise<{ content: string, sources: Array<{book,unit,title}> }>}
 */
async function generateWithTools(userMessage, systemPrompt, toolDefs, toolExecutor, options = {}) {
  const { config, taskType = "grammar" } = options;
  const keys = getApiKeys(config);

  if (keys.length === 0) {
    throw new Error(MISSING_API_KEY);
  }

  const MAX_RETRIES_PER_KEY = 2;
  const MAX_TOOL_ITERATIONS = 3;
  let lastError;

  for (const key of keys) {
    let attempts = 0;

    while (attempts <= MAX_RETRIES_PER_KEY) {
      options.signal.throwIfAborted();
      const accSources = [];
      const callTimings = [];
      try {
        const first = reserveModelCall({ provider: "gemini", taskType, payload: { userMessage, systemPrompt, toolDefs }, maxOutputTokens: options.maxOutputTokens, signal: options.signal });
        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({
          model: getModelName(config, taskType),
          systemInstruction: systemPrompt,
          tools: [{ functionDeclarations: toolDefs.map(toGeminiFunctionDeclaration) }],
          ...(first.maxOutputTokens === undefined ? {} : { generationConfig: { maxOutputTokens: first.maxOutputTokens } }),
          // No generationConfig/responseSchema — incompatible with tools in Gemini
        });

        const chat = model.startChat({ history: [] });
        let t = performance.now();
        let { response } = await chat.sendMessage(userMessage, { signal: first.signal });
        callTimings.push(performance.now() - t);

        for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
          const calls = response.functionCalls?.() ?? [];
          if (!calls.length) break;

          const call = calls[0];
          const toolResult = await toolExecutor({ query: call.args.query });
          accSources.push(...toolResult.sources);

          t = performance.now();
          const turn = [{ functionResponse: { name: call.name, response: { content: toolResult.result } } }];
          options.signal.throwIfAborted();
          const next = reserveModelCall({ provider: "gemini", taskType, payload: { history: await chat.getHistory(), systemPrompt, toolDefs, turn }, maxOutputTokens: first.maxOutputTokens, signal: options.signal });
          options.signal.throwIfAborted();
          ({ response } = await chat.sendMessage(turn, { signal: next.signal }));
          callTimings.push(performance.now() - t);
        }

        const answerMs = callTimings[callTimings.length - 1] ?? 0;
        const toolMs = callTimings.slice(0, -1).reduce((a, b) => a + b, 0);
        return {
          content: response.text().trim(),
          sources: dedup(accSources),
          perf: { callCount: callTimings.length, toolMs: Math.round(toolMs), answerMs: Math.round(answerMs) },
        };
      } catch (error) {
        if (isBudgetError(error) || options.signal?.aborted) throw error;
        lastError = error;
        attempts++;
        if (isAuthOrQuotaErr(error)) break;
        if (isNetworkErr(error) && attempts <= MAX_RETRIES_PER_KEY) {
          await delay(attempts * 500, undefined, { signal: options.signal });
          continue;
        }
        break;
      }
    }
  }

  throw cloudUpstreamError(new Error(`Gemini tool generation failed. Error: ${lastError.message}`, { cause: lastError }), lastError.status);
}

export default {
  name: "gemini",
  generate: (input, prompt, options = {}) =>
    withCloudDeadline(taskTimeout(options.taskType, options.timeout), options.signal,
      (signal) => generate(input, prompt, { ...options, signal })),
  generateWithFallback: (input, prompt, options = {}) =>
    withCloudDeadline(taskTimeout(options.taskType, options.timeout), options.signal,
      (signal) => generateWithFallback(input, prompt, { ...options, signal })),
  generateWithTools: (input, prompt, tools, execute, options = {}) =>
    withCloudDeadline(taskTimeout(options.taskType, options.timeout), options.signal,
      (signal) => generateWithTools(input, prompt, tools, execute, { ...options, signal })),
  getApiKeys,
  getModelName
};
