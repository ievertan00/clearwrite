import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "../router.mjs";
import { parseDiagnosis as parseDiagnosisCore } from "../../domain/parse-diagnosis.mjs";
import * as errorTypes from "../../domain/error-types.mjs";
import configLoader from "../../shared/config-loader.mjs";
import { analyzeGrammar, saveGrammarReview } from "../../application/grammar.mjs";
import { errorPayload } from "../../contracts/errors.mjs";
import { publicError, publicStatus } from "../public-error.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, "..", "..", "..");

function getSystemPrompt(config) {
  const prompts = config.Prompts;
  if (prompts && prompts.GrammarSystemPrompt) return prompts.GrammarSystemPrompt;
  let p = config.SystemPromptPath || "system_prompt.txt";
  if (!path.isAbsolute(p)) p = path.join(projectRoot, p);
  return fs.readFileSync(p, "utf8");
}

function isRateLimitError(err) {
  const msg = (err?.message || "").toLowerCase();
  return err?.status === 429 || /429|quota|rate.?limit|resource.*exhaust|too many request/.test(msg);
}

function parseDiagnosis(output, config) {
  const logPath = path.isAbsolute(config.LogPath || "")
    ? config.LogPath
    : path.join(projectRoot, config.LogPath || "igt_db_error.log");
  return parseDiagnosisCore(output, errorTypes, { logPath });
}

function reviewPath(config) {
  const reviewPath = config.ReviewPath || "00_Review_logs.md";
  return path.isAbsolute(reviewPath) ? reviewPath : path.join(projectRoot, reviewPath);
}

export function registerGrammarRoutes({ getLLMManager }) {
  register("POST", "/grammar/save", async (req, res, { body }) => {
    const userInput = (body?.text || body?.input || "").trim();
    const data = body?.data;
    if (!userInput || !data || typeof data !== "object") {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify(errorPayload("INVALID_REQUEST", "Missing 'text' and 'data' fields")));
      return;
    }
    try {
      const config = configLoader.load();
      const { persistence } = saveGrammarReview({ text: userInput, data, reviewPath: reviewPath(config) });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ persistence }));
    } catch (error) {
      res.writeHead(500, { "Content-Type": "application/json" });
      const message = "Review log not saved. Check the configured file location.";
      res.end(JSON.stringify({
        ...errorPayload("REVIEW_LOG_NOT_SAVED", message, true),
        persistence: { saved: false, code: "REVIEW_LOG_NOT_SAVED", message },
      }));
    }
  });

  register("POST", "/grammar", async (req, res, { body }) => {
    req.setTimeout(0);
    res.setTimeout(0);
    const userInput = (body?.text || body?.input || "").trim();
    if (!userInput) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify(errorPayload("INVALID_REQUEST", "Missing 'text' or 'input' field")));
      return;
    }
    let llm;
    const language = body?.language;
    if (language !== undefined && language !== "en" && language !== "zh-CN") {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify(errorPayload("INVALID_REQUEST", "Unsupported feedback language")));
      return;
    }
    try {
      const config = configLoader.load();
      llm = await getLLMManager();
      const { response } = await analyzeGrammar({
        text: userInput,
        language,
        getLLMManager: async () => llm,
        systemPrompt: getSystemPrompt(config),
        parseDiagnosis: (output) => parseDiagnosis(output, config),
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(response));
    } catch (error) {
      const status = publicStatus(error.status, isRateLimitError(error) ? 429 : 500);
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(publicError(error, status, "LLM_ERROR")));
    }
  });
}
