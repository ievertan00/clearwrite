import assert from "node:assert/strict";
import { fork, spawnSync } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { createServer } from "vite";
import { createApiClient } from "../../lib/cli/api-client.mjs";
import { PRACTICE_QUESTION_ID_PATTERN } from "../../lib/features/practice/question-ids.mjs";
import { appendPracticeLog } from "../../lib/application/practice.mjs";

function rawGet(port, requestPath) {
  return new Promise((resolve, reject) => {
    const request = http.request({ hostname: "127.0.0.1", port, path: requestPath, method: "GET" }, (response) => {
      response.resume();
      response.on("end", () => resolve(response.statusCode));
    });
    request.on("error", reject);
    request.end();
  });
}

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "igt-runtime-smoke-"));
const dbPath = path.join(fixtureRoot, "fixture.db");
const samplePrompt = "Synthetic practice-log contract prompt";
fs.writeFileSync(path.join(fixtureRoot, "fixture.marker"), "synthetic runtime data");
fs.writeFileSync(path.join(fixtureRoot, ".env"), "IGT_LLM_PROVIDER=ollama\n");
fs.writeFileSync(path.join(fixtureRoot, "igt_config.json"), JSON.stringify({ DbPath: dbPath,
  VocabularyPath: path.join(fixtureRoot, "Vocabulary.md"), ReviewPath: path.join(fixtureRoot, "review.md"),
  PracticePath: path.join(fixtureRoot, "practice.md"), AskDir: path.join(fixtureRoot, "notes"),
  CoachReportsDir: path.join(fixtureRoot, "reports"), ReportPath: path.join(fixtureRoot, "handbook"),
  LogPath: path.join(fixtureRoot, "errors.log"), Tts: { Enabled: false }, LLMProvider: "ollama", OllamaBaseUrl: "http://127.0.0.1:1" }));
appendPracticeLog({ config: { PracticePath: path.join(fixtureRoot, "practice.md") }, attempt: { activityType: "practice-sentence", contextLabel: "work", prompt: samplePrompt, learnerAnswer: "I wrote a synthetic answer.", referenceAnswer: "I wrote a synthetic answer.", score: 90, feedback: { feedback_zh: "Synthetic review feedback." } } });

const safeEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(IGT_|GOOGLE_API_KEY|DASHSCOPE_API_KEY|DEEPSEEK_API_KEY)/i.test(key)));
const child = fork("scripts/smoke/runtime-fixture-entry.mjs", [], {
  cwd: process.cwd(),
  env: { ...safeEnv, IGT_SMOKE_DATA_DIR: fixtureRoot, IGT_SERVER_HOST: "127.0.0.1", IGT_SERVER_PORT: "0", IGT_LLM_PROVIDER: "ollama" },
  stdio: ["ignore", "pipe", "pipe", "ipc"]
});

let output = "";
let settled = false;
const ready = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`Local Runtime did not start.\n${output}`)), 15000);
  const onChunk = (chunk) => {
    output += chunk.toString();
    const match = output.match(/Ready on http:\/\/127\.0\.0\.1:(\d+)/);
    if (match && !settled) {
      settled = true;
      clearTimeout(timer);
      resolve(Number(match[1]));
    }
  };
  child.stderr.on("data", onChunk);
  child.stdout.on("data", onChunk);
  child.once("error", (error) => {
    if (!settled) {
      settled = true;
      clearTimeout(timer);
      reject(error);
    }
  });
  child.once("exit", (code) => {
    if (!settled) {
      settled = true;
      clearTimeout(timer);
      reject(new Error(`Local Runtime exited with code ${code}.\n${output}`));
    }
  });
});

try {
  const port = await ready;
  const getJson = async (route) => {
    const response = await fetch(`http://127.0.0.1:${port}${route}`);
    assert.equal(response.status, 200, `${route} returned ${response.status}`);
    return response.json();
  };
  const health = await getJson("/health");
  assert.equal(health.status, "ok");
  const runtime = await getJson("/runtime");
  assert.equal(runtime.runtime, "local");
  assert.equal(runtime.userId, "local-user");
  const practiceResponse = await fetch(`http://127.0.0.1:${port}/practice/generate`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ count: 3, difficulty: "standard", style: "formal", context: "work" }),
  });
  assert.equal(practiceResponse.status, 200);
  const practice = (await practiceResponse.json()).data;
  assert.equal(practice.questions.length, 3);
  for (const question of practice.questions) {
    assert.equal(question.kind, "sentence");
    assert.equal(question.context, "work");
    assert.equal(question.style, "formal");
    assert.equal(question.difficulty, "standard");
    assert.equal(question.reference_answer, undefined);
    assert.equal(question.alternative_note, undefined);
    assert.match(question.id, PRACTICE_QUESTION_ID_PATTERN);
    assert.ok(question.focus);
    assert.deepEqual(Object.keys(question.hints), ["simple", "intermediate", "complete"]);
    assert.ok(question.metadata.learning_goal);
    assert.ok(question.metadata.primary_target);
  }
  const dashboard = await getJson("/dashboard");
  assert.equal(typeof dashboard, "object");
  assert.equal(typeof dashboard.savedMaterial, "object");
  // The actual CLI client writes through the HTTP boundary. Both independent
  // browser clients then read the persisted Markdown + SQLite record through
  // their own production API modules (no mocked HTTP responses).
  const origin = `http://127.0.0.1:${port}`;
  const cli = createApiClient({ baseUrl: origin, cliModels: true });
  const word = "contract-fixture-word";
  const saved = await cli.addWord({ word, pos: "noun", zh: "fixture translation", meaning: "synthetic contract record", example: "This is a synthetic record." });
  assert.equal(saved.persistence.saved, true);
  assert.match(fs.readFileSync(path.join(fixtureRoot, "Vocabulary.md"), "utf8"), /contract-fixture-word/);
  const db = new Database(dbPath, { readonly: true });
  let card;
  try { card = db.prepare("SELECT id, word FROM srs_cards WHERE word = ?").get(word); }
  finally { db.close(); }
  assert.ok(card?.id, "the CLI write must create a real SQLite SRS card");
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom" });
  const nativeFetch = globalThis.fetch;
  try {
    const { webApi } = await vite.ssrLoadModule("/apps/web/src/api/client.ts");
    const { api: mobileApi } = await vite.ssrLoadModule("/apps/mobile/src/api.ts");
    // Browser clients normally resolve relative URLs against their current page.
    globalThis.fetch = (url, init) => nativeFetch(typeof url === "string" && url.startsWith("/") ? new URL(url, origin) : url, init);
    const desktop = await webApi.listVocabularyWords({ search: word, sort: "az", offset: 0, limit: 10 });
    const mobile = await mobileApi.listWords({ q: word, offset: 0, limit: 10 });
    for (const result of [desktop, mobile]) {
      assert.equal(result.total, 1);
      assert.equal(result.words[0].word, word);
      assert.equal(result.words[0].srs.id, card.id);
    }
    for (const overview of [await webApi.getDashboard(), await mobileApi.dashboard()]) {
      assert.equal(typeof overview.savedMaterial, "object");
      assert.ok(Array.isArray(overview.events));
    }
    for (const log of [await webApi.getOverviewPracticeLog(), await mobileApi.practiceLog()]) {
      assert.equal(log.count, 1);
      assert.ok(log.markdown.includes(samplePrompt));
      assert.ok(log.markdown.includes("Synthetic review feedback."));
    }
  } finally { globalThis.fetch = nativeFetch; await vite.close(); }
  const web = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(web.status, 200);
  assert.match(await web.text(), /id="root"/);
  const mobilePage = await fetch(`${origin}/mobile/`);
  assert.equal(mobilePage.status, 200);
  assert.match(await mobilePage.text(), /\/mobile\/assets\//);
  if (process.argv.includes("--browser")) {
    const { default: puppeteer } = await import("puppeteer");
    const browser = await puppeteer.launch({ headless: true, ...(process.env.PUPPETEER_EXECUTABLE_PATH ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH } : {}) });
    try {
      for (const [route, width, height, expected] of [["/#word-library", 1280, 900, word], ["/mobile/#/words", 390, 844, word], ["/mobile/#/me/practice-log", 390, 844, samplePrompt]]) {
        const page = await browser.newPage();
        try {
          await page.setViewport({ width, height });
          await page.goto(`${origin}${route}`, { waitUntil: "domcontentloaded" });
          await page.waitForFunction(value => document.body.innerText.includes(value), { timeout: 15000 }, expected);
        } finally { await page.close(); }
      }
    } finally { await browser.close(); }
  }
  const spa = await fetch(`http://127.0.0.1:${port}/workspace/coach`);
  assert.equal(spa.status, 200);
  assert.match(await spa.text(), /id="root"/);
  assert.equal(await rawGet(port, "/%2e%2e/package.json"), 404);
  console.log("runtime API smoke ok");
} finally {
  // Ask the API to shut down its TTS sidecar before it exits, including on Windows.
  if (child.pid && child.exitCode === null && child.signalCode === null) {
    let timer;
    const exited = new Promise(resolve => child.once("exit", resolve));
    if (child.connected) child.send({ type: "igt:shutdown" }, () => {});
    await Promise.race([exited, new Promise(resolve => { timer = setTimeout(resolve, 5000); })]);
    clearTimeout(timer);
    if (child.exitCode === null && child.signalCode === null) {
      if (process.platform === "win32") spawnSync("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
      else child.kill("SIGKILL");
      await exited;
    }
  }
  fs.rmSync(fixtureRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
