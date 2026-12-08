// ClearWrite Mobile acceptance smoke.
//
// Two independent layers:
//   1. Local Runtime static hosting: /mobile/ must resolve to the standalone
//      mobile build (and never to the desktop SPA fallback).
//   2. Rendered UI at phone widths: no horizontal overflow, touch-target sizes,
//      safe-area/IME handling, system dark mode, navigation/back, draft
//      persistence and the Android share bridge.
//
// Synthetic API payloads only. No database, no model calls, no Local Runtime.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer";
import { createServer } from "vite";
import { serveStatic } from "../../lib/server/static.mjs";

function response() {
  return {
    status: null, headers: {}, body: "",
    writeHead(status, headers) { this.status = status; this.headers = headers || {}; },
    end(body) { this.body = body?.toString() || ""; },
  };
}

function staticHostingChecks() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "igt-mobile-static-"));
  const mobile = path.join(dir, "mobile");
  const web = path.join(dir, "web");
  fs.mkdirSync(path.join(mobile, "assets"), { recursive: true });
  fs.mkdirSync(web, { recursive: true });
  fs.writeFileSync(path.join(mobile, "index.html"), "<!doctype html><title>ClearWrite Mobile</title><div id=root></div>");
  fs.writeFileSync(path.join(mobile, "assets", "app.js"), "window.__mobileAsset = true;");
  fs.writeFileSync(path.join(web, "index.html"), "<!doctype html><title>ClearWrite Desktop</title>");
  try {
    const index = response();
    assert.equal(serveStatic({ method: "GET", url: "/mobile/" }, index, { mobileRoot: mobile }), true);
    assert.equal(index.status, 200);
    assert.match(index.body, /ClearWrite Mobile/);
    assert.match(index.headers["Content-Type"], /text\/html/);

    const asset = response();
    assert.equal(serveStatic({ method: "GET", url: "/mobile/assets/app.js" }, asset, { mobileRoot: mobile }), true);
    assert.equal(asset.status, 200);
    assert.match(asset.body, /__mobileAsset/);
    assert.match(asset.headers["Content-Type"], /text\/javascript/);

    const fallback = response();
    assert.equal(serveStatic({ method: "GET", url: "/mobile/review/deep/link" }, fallback, { mobileRoot: mobile }), true);
    assert.match(fallback.body, /ClearWrite Mobile/, "mobile SPA fallback must not serve the desktop index");

    const desktop = response();
    assert.equal(serveStatic({ method: "GET", url: "/" }, desktop, { root: web, mobileRoot: mobile }), true);
    assert.match(desktop.body, /ClearWrite Desktop/);

    const api = response();
    assert.equal(serveStatic({ method: "GET", url: "/dashboard" }, api, { root: web, mobileRoot: mobile }), false);

    const traversal = response();
    assert.equal(serveStatic({ method: "GET", url: "/mobile/../package.json" }, traversal, { mobileRoot: mobile }), true);
    assert.equal(traversal.status, 404);
    return { staticHosting: "ok", checks: 6 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const metric = { recall: { value: null, correct: 0, n: 0 }, translation: { value: null, n: 0 }, diagnosed: { count: 0, n: 0 } };
const pagination = { total: 0, limit: 10, offset: 0, hasMore: false };
const savedWord = {
  id: "follow-up", word: "follow up on", pos: "phrasal verb", phonetic: "ˈfɒləʊ ʌp ɒn",
  zh: "跟进", meaning: "To take further action on something.", synonyms: "check in on",
  collocations: "follow up on a request", example: "I’ll follow up on your request tomorrow.",
  example2: "She followed up on the email this morning.", learningStatus: "learning",
  note: "Use after an earlier conversation or request.",
  srs: { id: 1, total_reviews: 2, due_date: "2026-11-24", interval_days: 3 },
};
const savedWords = [savedWord,
  { id: "make-room", word: "make room for", pos: "phrase", zh: "为……腾出空间", meaning: "To make space for something." },
  { id: "revisit", word: "revisit", pos: "verb", zh: "重新审视", meaning: "To consider something again." },
  ...Array.from({ length: 18 }, (_, index) => ({ id: `word-${index + 1}`, word: `word ${index + 1}`, zh: "示例词条" })),
];
const reportId = "0123456789abcdef01234567";
const savedCoachReport = { savedId: reportId, generatedAt: "2026-11-26T09:12:00+08:00", language: "en", days: 90, totalChecks: 1, sampled: false, truncated: false, markdown: "# Synthetic skills report\n\nReview the example [S1].", evidenceIds: ["fixture-evidence"], evidence: [{ entryId: "fixture-evidence", timestamp: "2026-11-26T09:12:00+08:00", original: "Example", correction: "Example" }] };
const FIXTURES = {
  "/runtime": { runtime: "local", storage: { database: "sqlite", assets: "markdown" } },
  "/status-message": { content: "" },
  "/dashboard": { days: 30, summary: [], events: [], pagination, coverage: [], undated: 0, patterns: [], savedMaterial: { grammar: 0, ask: 0 }, effort: { daily: [], weekly: [], monthly: [], momentum: { current: 0, previous: 0, percent: null } }, priorities: [] },
  "/dashboard/growth": {
    filters: { start: "", end: "", module: "all", category: "all", errorType: "all", status: "all" },
    taxonomy: {}, asOf: new Date().toISOString(),
    inventory: { words: 0, grammar: 0, notes: 0, reports: 0 },
    metrics: metric, previous: { filters: {}, metrics: metric },
    categories: [], errorTypes: [], series: {}, comparisons: { modules: [], types: [] },
    retention: { total: 0, distribution: {}, available: true },
    diagnosis: { patterns: [], recall: metric.recall, writingChecks: 0 },
    priorities: [], recent: [], total: 0, undated: 0, coverage: [],
  },
  "/dashboard/records": { records: [], total: 0, offset: 0, limit: 10, hasMore: false },
  "/dashboard/record": { record: null, history: [] },
  "/dashboard/practice-log": { count: 1, markdown: "# Practice log\n\n## Practice — 2026-11-26T09:12:00+08:00\n- Question: fixture-internal-id\n- Prompt: Please translate this sample.\n- Your answer: I write a sample.\n- Correct answer: I wrote a sample.\n- Reference answer: I wrote a sample.\n- Score: 82\n- Feedback: Use the past tense.\n- Strengths: Clear meaning.\n- Improvements: Tense.\n" },
  "/review/due": { cards: [{ ...savedWord, id: 1, prompt: savedWord.zh, answer: savedWord.word,
    masked_example: "I’ll ____ your request tomorrow.", vocab_details: { phonetic: savedWord.phonetic,
      collocations: savedWord.collocations, examples: [savedWord.example, savedWord.example2] } }] },
  "/review/check": { correct: true, answer: savedWord.word,
    ratings: Object.fromEntries(["again", "hard", "good", "easy"].map((rating, index) => [rating, { intervalDays: index + 1 }])) },
  "/review/grade": { persistence: { saved: true } },
  "/vocab/seed": { ok: true },
  "/word/lookup": { data: savedWord },
  "/word/add": { persistence: { saved: true } },
  "/ask/notes": { notes: [] },
  "/ask/notes/read": { notes: [], content: "" },
  "/ask/notes/delete": { ok: true },
  "/ask": { data: { answer: "Fixture answer" } },
  "/ask/save": { ok: true },
  "/grammar": {
    result: {
      originalText: "She go to work by train every day.",
      correction: "She goes to work by train every day.",
      refine: "She takes the train to work every day.",
      diagnoses: [{ error_type: "Subject–verb agreement", severity: "Moderate", explanation: "Use goes with she in the present simple." }],
    },
    persistence: { saved: false, requiresConfirmation: true },
  },
  "/grammar/save": { persistence: { saved: true } },
  "/translation": { data: { translation: "She takes the train to work every day.", notes: "" } },
  "/practice/generate": { data: { questions: [{ id: "fixture-practice", prompt_zh: "她每天坐火车去上班。" }], mode: "sentence" } },
  "/practice/evaluate": { data: { score: 82, verdict: "good", corrected_answer: "She takes the train to work every day.", feedback_zh: "注意主谓一致。", strengths_zh: [], improvements_zh: [], reference_answer: "She takes the train to work every day." }, persistence: { saved: true } },
  "/handbook": { days: 90, search: "", errorType: "", diagnosis: "all", coverage: {}, categories: [], pagination, entries: [] },
  "/handbook/reports": [],
  "/handbook/rule": { ok: true },
  "/coach": { days: 90, checks: 0, patterns: [], coverage: {} },
  "/coach/reports": [{ savedId: reportId, generatedAt: savedCoachReport.generatedAt, language: "en", days: 90, totalChecks: 1 }],
  [`/coach/reports/${reportId}`]: savedCoachReport,
  "/coach/explain": { explanation: "" },
  "/coach/report": savedCoachReport,
  "/settings/llm": { profiles: [], activeProfileId: "" },
  "/settings/files": { paths: { vocabularyFile: "", reviewLog: "", askNotesDir: "", practiceLog: "", handbookReports: "" } },
  "/settings/llm/test": { ok: true },
};

const POST_FIXTURES = new Set(["/review/check", "/review/grade", "/vocab/seed", "/word/add", "/ask/notes/delete", "/ask", "/ask/save", "/grammar", "/grammar/save", "/translation", "/practice/generate", "/practice/evaluate", "/handbook/rule", "/coach/explain", "/coach/report", "/settings/llm/test"]);
const unexpectedRequests = [];

// Optional --screenshots=DIR writes real browser captures for visual review.
const screenshotArg = process.argv.find((arg) => arg.startsWith("--screenshots="));
const screenshotDir = screenshotArg ? path.resolve(process.cwd(), screenshotArg.slice("--screenshots=".length)) : null;

const WIDTHS = [320, 360, 390, 430];
const ROUTES = [
  "/home", "/write", "/words", "/words?tab=lookup", "/words?view=card", "/practice", "/ask", "/review",
  "/me", "/me/overview", "/me/practice-log", "/me/handbook", "/me/coach", "/me/notes", "/settings",
];
const IMMERSIVE = new Set(["/ask", "/review", "/words?view=card"]);

function resolveChrome() {
  const explicit = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 3 || !fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isFile() && /^(chrome\.exe|chrome|headless_shell|chrome-headless-shell\.exe)$/.test(entry.name)) found.push(full);
      else if (entry.isDirectory()) walk(full, depth + 1);
    }
  };
  walk(path.join(os.homedir(), ".cache", "puppeteer"), 0);
  return found.sort().at(-1);
}

async function attachFixtures(page, origin) {
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    try {
      const url = new URL(request.url());
      if (url.origin !== origin) { await request.abort(); return; }
      // With base "/mobile/" every app asset is under that prefix; everything
      // else on this origin is a Local Runtime endpoint and gets a fixture.
      if (url.pathname.startsWith("/mobile/")) { await request.continue(); return; }
      if (url.pathname === "/favicon.ico" && request.method() === "GET") { await request.respond({ status: 404 }); return; }
      const known = Object.hasOwn(FIXTURES, url.pathname) || url.pathname === "/vocab/words";
      const expectedMethod = POST_FIXTURES.has(url.pathname) ? "POST" : "GET";
      if (!known || request.method() !== expectedMethod) {
        unexpectedRequests.push(`${request.method()} ${url.pathname}`);
        await request.respond({ status: 404, contentType: "application/json", body: JSON.stringify({ error: { code: "UNEXPECTED_FIXTURE_REQUEST", message: "No matching API fixture" } }) });
        return;
      }
      let body = FIXTURES[url.pathname];
      if (url.pathname === "/review/check") {
        const posted = JSON.parse(request.postData() || "{}");
        body = { ...body, correct: String(posted.answer || "").trim().toLowerCase() === savedWord.word.toLowerCase() };
      }
      if (url.pathname === "/practice/generate" && JSON.parse(request.postData()).focusDescription) {
        body = { ...body, data: { ...body.data, inferredFocusAreas: ["conjunctions"], focusAreas: ["verb-tense", "articles", "conjunctions"] } };
      }
      if (url.pathname === "/practice/evaluate" && JSON.parse(request.postData()).answer === "I go to work by train.") {
        body = { ...body, data: { ...body.data, reference_answer: undefined } };
      }
      if (url.pathname === "/vocab/words") {
        const query = url.searchParams.get("q")?.toLowerCase() ?? "";
        const limit = Number(url.searchParams.get("limit"));
        const offset = Number(url.searchParams.get("offset"));
        const matches = savedWords.filter((word) => word.word.includes(query));
        body = { words: matches.slice(offset, offset + limit), total: matches.length,
          totalSaved: savedWords.length, offset, limit, overview: { due: 0, retained: 0 } };
      }
      await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    } catch (error) {
      if (!request.isInterceptResolutionHandled()) {
        await request.respond({ status: 503, contentType: "application/json", body: JSON.stringify({ error: error.message }) });
      }
    }
  });
}

const hosting = staticHostingChecks();
const executablePath = resolveChrome();
if (!executablePath) throw new Error("No Chrome/Chromium found. Set PUPPETEER_EXECUTABLE_PATH or install a Puppeteer browser.");

const server = await createServer({
  configFile: "apps/mobile/vite.config.ts",
  server: { host: "127.0.0.1", port: 0, strictPort: false },
  logLevel: "error",
});
await server.listen();
const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
const base = `${origin}/mobile/`;
const browser = await puppeteer.launch({ headless: true, executablePath, args: ["--no-sandbox"] });

const failures = [];
const pageErrors = [];
let renders = 0;
let darkMode = null;
let interactions = null;

try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await attachFixtures(page, origin);

  for (const width of WIDTHS) {
    await page.setViewport({ width, height: 780, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    for (const route of ROUTES) {
      await page.goto(`${base}#${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".app .screen", { timeout: 15000 });
      await page.waitForFunction((hash) => location.hash === hash, { timeout: 5000 }, `#${route}`);
      await new Promise((resolve) => setTimeout(resolve, 90));
      renders += 1;
      const result = await page.evaluate(() => {
        const doc = document.documentElement;
        const vw = doc.clientWidth;
        const overflow = doc.scrollWidth - vw;
        const offenders = [];
        if (overflow > 1) {
          for (const el of document.querySelectorAll("body *")) {
            const rect = el.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            const style = getComputedStyle(el);
            if (style.position === "fixed" || style.visibility === "hidden" || style.display === "none") continue;
            if (rect.right <= vw + 1 && rect.left >= -1) continue;
            let parent = el.parentElement;
            let scrollable = false;
            while (parent && parent !== document.body) {
              if (/(auto|scroll)/.test(getComputedStyle(parent).overflowX)) { scrollable = true; break; }
              parent = parent.parentElement;
            }
            if (scrollable) continue;
            offenders.push({ tag: el.tagName.toLowerCase(), cls: String(el.className || "").slice(0, 60), left: Math.round(rect.left), right: Math.round(rect.right) });
          }
        }
        const nav = document.querySelector(".bottom-nav");
        const navItems = [...document.querySelectorAll(".bottom-nav .nav-item")].map((el) => {
          const rect = el.getBoundingClientRect();
          return { w: Math.round(rect.width), h: Math.round(rect.height), current: el.getAttribute("aria-current") };
        });
        const smallTargets = [];
        const zoomRisks = [];
        for (const el of document.querySelectorAll("button, a[href], [role='button'], summary, input, select, textarea")) {
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) continue;
          const style = getComputedStyle(el);
          if (style.visibility === "hidden" || style.display === "none") continue;
          if (Math.min(rect.width, rect.height) < 24) {
            smallTargets.push({ tag: el.tagName.toLowerCase(), cls: String(el.className || "").slice(0, 60), w: Math.round(rect.width), h: Math.round(rect.height) });
          }
        }
        for (const el of document.querySelectorAll("input, textarea, select")) {
          const rect = el.getBoundingClientRect();
          if (!rect.width || !rect.height) continue;
          const type = (el.type || "").toLowerCase();
          const textEntry = el.tagName === "TEXTAREA" || ["text", "search", "email", "tel", "url", "password", "number", ""].includes(type);
          if (textEntry && parseFloat(getComputedStyle(el).fontSize) < 16) zoomRisks.push({ tag: el.tagName.toLowerCase(), fontSize: getComputedStyle(el).fontSize });
        }
        return {
          vw, overflow, offenders: offenders.slice(0, 6), navItems,
          navPointerEvents: nav ? getComputedStyle(nav).pointerEvents : null,
          immersive: document.querySelector(".app")?.classList.contains("app--no-nav") || false,
          viewportMeta: document.querySelector('meta[name="viewport"]')?.getAttribute("content") || "",
          smallTargets: smallTargets.slice(0, 6), zoomRisks: zoomRisks.slice(0, 6),
          activeNav: navItems.findIndex((item) => item.current === "page"),
        };
      });
      const checks = {
        noHorizontalOverflow: result.overflow <= 1,
        fiveNavigationTargets: result.navItems.length === 5,
        navigationTargetsLargeEnough: result.navItems.every((item) => item.w >= 44 && item.h >= 44),
        wcagTargetMinimum: result.smallTargets.length === 0,
        noIosZoomRisk: result.zoomRisks.length === 0,
        viewportFitCover: result.viewportMeta.includes("viewport-fit=cover"),
        immersiveHidesNav: IMMERSIVE.has(route) ? result.immersive && result.navPointerEvents === "none" : !result.immersive,
      };
      const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
      if (failed.length) failures.push({ width, route, failed, overflow: result.overflow, offenders: result.offenders, smallTargets: result.smallTargets, zoomRisks: result.zoomRisks });
    }
  }

  // ---- single-width behaviour checks on a freshly loaded document ----
  await page.setViewport({ width: 390, height: 780, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${origin}/mobile/?smoke=1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".app .screen", { timeout: 15000 });
  await page.waitForFunction(() => typeof window.__igtInsets === "function" && typeof window.__igtTheme === "function", { timeout: 5000 });

  // The layout is independent, but the palette must stay aligned with the
  // desktop ClearWrite tokens (DESIGN.md §2 / apps/web/src/visual-system.css).
  const lightPalette = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const read = (name) => root.getPropertyValue(name).trim();
    return {
      canvas: read("--canvas"), surface: read("--surface"), ink: read("--ink"),
      line: read("--line"), primary: read("--primary"), brand: read("--brand"),
      brandInk: read("--brand-ink"), primarySoft: read("--primary-soft"),
      successSoft: read("--success-soft"), danger: read("--danger"),
    };
  });
  assert.deepEqual(lightPalette, {
    canvas: "#F8F7F3", surface: "#FFFFFF", ink: "#292524",
    line: "#E7E5E4", primary: "#18181B", brand: "#15803D",
    brandInk: "#15803D", primarySoft: "#F0FDF4",
    successSoft: "#F0FDF4", danger: "#B91C1C",
  }, "mobile palette drifted from the ClearWrite web tokens");

  assert.match(await page.$eval(".app", node => getComputedStyle(node).backgroundImage), /radial-gradient/);
  const colorsSession = await page.createCDPSession();
  try {
    await colorsSession.send("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
    assert.equal(await page.$eval(".app", node => getComputedStyle(node).backgroundImage), "none");
  } finally {
    await colorsSession.send("Emulation.setEmulatedMedia", { features: [] });
    await colorsSession.detach();
  }

  // System dark mode is applied by the native shell callback, not by a CSS
  // media query alone, so the shell stays authoritative on Android.
  await page.evaluate(() => window.__igtTheme("dark"));
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "dark", { timeout: 3000 });
  // Buttons animate `background` for .16s; sample after the transition settles.
  await new Promise((resolve) => setTimeout(resolve, 260));
  darkMode = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const hero = document.querySelector(".card--hero");
    const heroButton = document.querySelector(".card--hero .btn--secondary");
    return {
      theme: document.documentElement.getAttribute("data-theme"),
      canvas: root.getPropertyValue("--canvas").trim(),
      ink: root.getPropertyValue("--ink").trim(),
      primary: root.getPropertyValue("--primary").trim(),
      brand: root.getPropertyValue("--brand").trim(),
      themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
      heroInk: hero ? getComputedStyle(hero).color : null,
      heroBackground: hero ? getComputedStyle(hero).backgroundImage : null,
      heroButton: heroButton ? getComputedStyle(heroButton).backgroundColor : null,
    };
  });
  assert.equal(darkMode.theme, "dark");
  assert.equal(darkMode.canvas, "#1C1917");
  assert.equal(darkMode.ink, "#F8F7F3");
  assert.equal(darkMode.themeColor, "#1C1917");
  // Night mode is derived from the same warm-neutral / forest-green hues. Hero cards
  // stay a dark green with light text and a contrasting light action button.
  assert.equal(darkMode.primary, "#4ADE80");
  assert.equal(darkMode.brand, "#4ADE80");
  assert.equal(darkMode.heroInk, "rgb(248, 247, 243)");
  assert.match(darkMode.heroBackground, /rgb\(14, 90, 51\)/);
  assert.equal(darkMode.heroButton, "rgb(248, 247, 243)");
  await page.evaluate(() => window.__igtTheme("light"));
  await page.waitForFunction(() => document.documentElement.getAttribute("data-theme") === "light", { timeout: 3000 });

  // Safe-area insets and the soft keyboard are owned by the native shell.
  await page.evaluate(() => window.__igtInsets(24, 0, 18, 0));
  const insetTop = await page.evaluate(() => document.documentElement.style.getPropertyValue("--inset-top"));
  assert.equal(insetTop, "24px");
  await page.evaluate(() => document.documentElement.setAttribute("data-igt-ime", "true"));
  // Older shells inject visibility only; the page must estimate a keyboard
  // shrink on its own before a height-injecting shell is installed.
  await page.waitForFunction(() => parseFloat(document.documentElement.style.getPropertyValue("--ime-height")) > 0, { timeout: 3000 });
  await page.evaluate(() => document.documentElement.style.setProperty("--ime-height", "320px"));
  const imeHidden = await page.evaluate(() => getComputedStyle(document.querySelector(".bottom-nav")).pointerEvents);
  assert.equal(imeHidden, "none");
  // The edge-to-edge WebView keeps its full height behind the IME, so the
  // app column must shrink by the injected keyboard height instead.
  const imeLayout = await page.evaluate(() => ({
    appBottom: Math.round(document.querySelector(".app").getBoundingClientRect().bottom),
    viewport: window.innerHeight,
  }));
  assert.ok(Math.abs(imeLayout.viewport - 320 - imeLayout.appBottom) <= 1,
    `app must end above the soft keyboard (bottom ${imeLayout.appBottom}, viewport ${imeLayout.viewport})`);
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-igt-ime", "false");
    document.documentElement.style.setProperty("--ime-height", "0px");
  });
  const imeVisible = await page.evaluate(() => getComputedStyle(document.querySelector(".bottom-nav")).pointerEvents);
  assert.equal(imeVisible, "auto");

  // Bottom navigation + Android back handling.
  await page.evaluate(() => location.hash = "#/home");
  await page.waitForFunction(() => location.hash === "#/home", { timeout: 3000 });
  await page.evaluate(() => document.querySelectorAll(".bottom-nav .nav-item")[3].click());
  await page.waitForFunction(() => location.hash === "#/words", { timeout: 3000 });
  const active = await page.$eval(".bottom-nav .nav-item[aria-current='page']", (el) => el.textContent.trim());
  assert.ok(active.length > 0, "active destination must be marked for screen readers");
  const backResult = await page.evaluate(() => ({ handled: window.__igtBack(), hash: location.hash }));
  assert.equal(backResult.handled, true);
  assert.equal(backResult.hash, "#/home");

  // Drafts survive a WebView reload; shared text from another app lands in the composer.
  await page.$eval(".bottom-nav .nav-fab", (icon) => icon.closest("button").click());
  await page.waitForFunction(() => location.hash === "#/write", { timeout: 3000 });
  await page.waitForSelector("textarea.field-textarea", { timeout: 5000 });
  await page.setViewport({ width: 320, height: 400, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const writingNav = await page.$eval(".bottom-nav .nav-fab", (icon) => {
    const { left, width } = icon.getBoundingClientRect();
    return { centered: Math.abs(left + width / 2 - innerWidth / 2) < 1, current: icon.closest("button").getAttribute("aria-current") };
  });
  assert.deepEqual(writingNav, { centered: true, current: "page" });
  assert.equal(await page.$eval(".dock-actions .btn--primary", node => getComputedStyle(node).backgroundColor), "rgb(24, 24, 27)");
  const writingActionReachable = await page.$eval(".dock-actions .btn--primary", (button) => {
    const { left, width, top, height, bottom } = button.getBoundingClientRect();
    const navTop = document.querySelector(".bottom-nav").getBoundingClientRect().top;
    // Probe several points in the part of the button that stays above the bar:
    // short-screen rounding and transient overlays can cover a single centre point.
    const visibleHeight = Math.min(bottom, navTop) - top;
    const hits = [0.5, 0.25, 0.75].map((fraction) => {
      const y = Math.min(top + height * fraction, navTop - 1);
      const hit = document.elementFromPoint(left + width / 2, y);
      return hit && button.contains(hit);
    });
    return bottom <= navTop + 8 && visibleHeight > height * 0.5 && hits.some(Boolean);
  });
  assert.ok(writingActionReachable, "Writing's sticky action must remain tappable above the bottom bar on a short screen");
  await page.setViewport({ width: 390, height: 780, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.type("textarea.field-textarea", "Draft survives a reload");
  const persisted = await page.evaluate(() => localStorage.getItem("igt.mobile.draft.write") || "");
  assert.match(persisted, /Draft survives a reload/);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("textarea.field-textarea", { timeout: 10000 });
  const restored = await page.$eval("textarea.field-textarea", (el) => el.value);
  assert.match(restored, /Draft survives a reload/);

  await page.evaluate(() => { location.hash = "#/home"; });
  await page.waitForFunction(() => location.hash === "#/home", { timeout: 3000 });
  await page.waitForFunction(() => typeof window.__igtShared === "function", { timeout: 5000 });
  await page.evaluate(() => window.__igtShared("Shared from Android"));
  await page.waitForFunction(() => location.hash === "#/write", { timeout: 5000 });
  await page.waitForSelector("textarea.field-textarea", { timeout: 5000 });
  await page.waitForFunction(() => document.querySelector("textarea.field-textarea")?.value === "Shared from Android", { timeout: 5000 });
  await page.$eval(".dock-actions .btn--primary", (button) => button.click());
  await page.waitForSelector("ol.writing-why-list li", { timeout: 5000 });
  assert.equal(await page.$eval("ol.writing-why-list", (list) => getComputedStyle(list).listStyleType), "decimal");
  assert.deepEqual(await page.$eval("ol.writing-why-list li p", (note) => ({
    text: note.textContent,
    fontSize: getComputedStyle(note).fontSize,
    whiteSpace: getComputedStyle(note).whiteSpace,
    fits: note.scrollWidth <= note.clientWidth,
  })), { text: "Use goes with she in the present simple.", fontSize: "16px", whiteSpace: "pre-line", fits: true });

  await page.evaluate(() => { location.hash = "#/me/practice-log"; });
  await page.waitForSelector(".practice-log-record", { timeout: 5000 });
  assert.match(await page.$eval(".practice-log-record", el => el.textContent), /82\/100/);
  await page.click(".practice-log-record");
  await page.waitForSelector(".practice-log-detail", { timeout: 5000 });
  assert.match(await page.$eval(".practice-log-detail", el => el.textContent), /Use the past tense/);
  assert.deepEqual(await page.$eval(".practice-log-reference", node => {
    const style = getComputedStyle(node);
    return [style.backgroundColor, style.borderColor, getComputedStyle(node.querySelector(".card-kicker")).color];
  }), ["rgb(240, 253, 244)", "rgb(21, 128, 61)", "rgb(21, 128, 61)"]);
  assert.doesNotMatch(await page.$eval(".practice-log-detail", el => el.textContent), /fixture-internal-id/);
  await page.evaluate(() => {
    window.__testExport = [];
    window.IgtBridge = {
      saveMarkdown(filename, text) { window.__testExport.push({ filename, text }); setTimeout(() => window.dispatchEvent(new CustomEvent("igt:export-result", { detail: "saved" })), 25); return true; },
      share(text) { window.__testShare = text; },
    };
  });
  await page.click('button[name="share-practice-entry"]');
  assert.match(await page.evaluate(() => window.__testShare), /I wrote a sample/);
  await page.click('button[name="export-practice-entry"]');
  await page.waitForFunction(() => window.__testExport.length === 1);
  await page.waitForFunction(() => !document.querySelector('button[name="export-practice-entry"]').disabled);
  assert.equal(await page.evaluate(() => window.__testExport[0].filename), "clearwrite-practice-entry.md");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".practice-log-detail", { hidden: true });
  await page.click('button[name="export-practice-log"]');
  await page.waitForFunction(() => window.__testExport.length === 2);
  assert.match(await page.evaluate(() => window.__testExport[1].text), /fixture-internal-id/);
  await page.evaluate(() => { location.hash = "#/me/coach"; });
  await page.waitForSelector('button[name="open-coach-report"]');
  await page.click('button[name="open-coach-report"]');
  await page.waitForSelector('button[name="export-coach-report"]');
  assert.match(await page.$eval(".sheet-body", el => el.textContent), /Synthetic skills report/);
  assert.doesNotMatch(await page.$eval(".sheet-body", el => el.textContent), /\[S1\]/);
  await page.click('button[name="export-coach-report"]');
  await page.waitForFunction(() => window.__testExport.length === 3);
  assert.equal(await page.evaluate(() => window.__testExport[2].filename), "english-skills-report.md");
  await page.evaluate(() => { delete window.IgtBridge; });

  await page.evaluate(() => { location.hash = "#/words"; });
  await page.waitForSelector(".words-row:not(:disabled)");
  const listScroll = await page.$eval(".words-row:nth-of-type(20)", (row) => {
    row.scrollIntoView({ block: "center" });
    const scrollTop = row.closest(".screen").scrollTop;
    row.click();
    return scrollTop;
  });
  assert.ok(listScroll > 0, "the card opens from a scrolled list");
  await page.waitForFunction(() => document.querySelector(".word-card h2")?.textContent === "word 17");
  await page.waitForSelector(".words-dock .btn:last-child:not(:disabled)");
  await page.click(".words-dock .btn:last-child");
  await page.waitForFunction(() => document.querySelector(".word-card h2")?.textContent === "word 18");
  assert.match(await page.$eval(".words-dock", (el) => el.textContent), /21 \/ 21/);
  assert.equal(await page.evaluate(() => window.__igtBack()), true);
  await page.waitForSelector(".words-search input", { visible: true });
  const restoredList = await page.$eval(".words-row:nth-of-type(20)", (row) => ({
    page: document.querySelector(".words-layout .words-pager > span").textContent,
    scrollTop: row.closest(".screen").scrollTop,
    focused: document.activeElement === row,
  }));
  assert.deepEqual(restoredList, { page: "1 / 2", scrollTop: listScroll, focused: true });
  await page.type(".words-search input", "follow");
  await page.waitForFunction(() => {
    const rows = document.querySelectorAll(".words-row");
    return rows.length === 1 && !rows[0].disabled && rows[0].textContent.includes("follow up on");
  });
  await page.click(".words-row");
  await page.waitForFunction((word) => document.querySelector(".word-card h2")?.textContent === word, {}, savedWord.word);
  assert.equal(await page.$(".word-card details"), null, "word cards must omit review history");
  const cardAccents = await page.$eval(".word-card", (card) => ({
    rail: getComputedStyle(card.querySelector(".word-card-heading")).borderInlineStartWidth,
    labels: Array.from(card.querySelectorAll(".word-field h3"), (label) => getComputedStyle(label).color),
  }));
  assert.equal(cardAccents.rail, "3px");
  assert.equal(new Set(cardAccents.labels).size, 5, "word card field titles use five distinct accents");
  assert.equal(cardAccents.labels[0], cardAccents.labels[4], "Meaning and Examples share the vocabulary accent");
  assert.equal(await page.evaluate(() => window.__igtBack()), true);
  await page.waitForSelector(".words-search input");
  assert.equal(await page.$eval(".words-search input", (input) => input.value), "follow");

  await page.click(".words-lookup-row .btn");
  await page.waitForSelector(".words-layout .field-wrap input");
  await page.type(".words-layout .field-wrap input", "follow up on");
  await page.click(".words-layout .btn--primary");
  await page.waitForSelector(".word-card .btn--primary");
  await page.click(".word-card .btn--primary");
  await page.waitForSelector(".word-card > div > .badge");
  assert.equal(await page.evaluate(() => window.__igtBack()), true);
  await page.waitForSelector(".words-search input");

  await page.waitForFunction(() => {
    const review = document.querySelector(".words-action-card");
    return /1 word due|1 个单词待复习/.test(review?.textContent) && !review.querySelector(".btn--primary").disabled;
  });
  await page.click(".words-action-card .btn--primary:not(:disabled)");
  await page.waitForSelector(".review-prompt");
  assert.doesNotMatch(await page.$eval(".review-prompt", (el) => el.textContent), /fɒləʊ|follow up on/);
  // Recall aids are exactly Play audio + Show IPA; the example hint is gone.
  const promptText = await page.$eval(".review-prompt", (el) => el.textContent);
  assert.match(promptText, /Play audio|播放音频/);
  assert.doesNotMatch(promptText, /Example hint|例句提示/);
  await page.click(".review-prompt .words-hints .chip:nth-child(2)");
  await page.waitForFunction(() => document.querySelector(".review-hint-text")?.textContent.includes("fɒləʊ"));
  await page.type(".review-prompt input", savedWord.word);
  await page.click(".review-dock .btn--primary");
  await page.waitForSelector(".review-dock .grade--good");
  // The verdict must be unmistakable: tinted banner + icon + explicit label.
  await page.waitForSelector(".review-verdict--correct");
  assert.match(await page.$eval(".review-verdict", (el) => el.textContent), /Correct|回答正确/);
  assert.equal(await page.$eval(".word-card h2", (el) => el.textContent), savedWord.word);
  // "Again" re-queues the card inside this session instead of finishing it.
  await page.click(".review-dock .grade--again");
  await page.waitForSelector(".review-prompt");
  assert.match(await page.$eval(".review-progress", (el) => el.textContent), /2 \/ 2/);
  assert.doesNotMatch(await page.$eval(".review-prompt", (el) => el.textContent), /fɒləʊ|follow up on/);
  await page.type(".review-prompt input", savedWord.word);
  await page.click(".review-dock .btn--primary");
  await page.waitForSelector(".review-dock .grade--good");
  await page.click(".review-dock .grade--good");
  await page.waitForSelector(".metric-grid .metric");
  assert.match(await page.$eval(".metric-grid", (el) => el.textContent), /1again/);
  assert.match(await page.$eval(".metric-grid", (el) => el.textContent), /1good/);

  await page.setViewport({ width: 320, height: 780, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(`${base}#/practice`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hero-action button");
  await page.locator(() => [...document.querySelectorAll(".screen button")]
    .find(button => /^(Setup|设置)$/.test(button.textContent.trim()))).click();
  const focusChips = '[aria-labelledby="mobile-practice-focus"] button';
  await page.waitForSelector(focusChips);
  const topics = await page.$$(focusChips);
  await topics[0].click();
  await topics[1].click();
  assert.deepEqual(await page.$$eval(focusChips, buttons => buttons.map(button => button.getAttribute("aria-pressed"))), ["true", "true", "false"]);
  assert.deepEqual(await page.$$eval(focusChips, buttons => buttons.map(button => {
    const style = getComputedStyle(button);
    return [style.backgroundColor, style.borderColor];
  })), [
    ["rgb(240, 253, 244)", "rgb(21, 128, 61)"], ["rgb(240, 253, 244)", "rgb(21, 128, 61)"],
    ["rgb(255, 255, 255)", "rgb(231, 229, 228)"],
  ]);
  const description = "I struggle to join two contrasting ideas.";
  await page.locator("#mobile-practice-description").fill(description);
  assert.equal(await page.$eval("#mobile-practice-description", input => input === document.activeElement), true);
  await page.locator(() => [...document.querySelectorAll("button")]
    .find(button => /^(Save setup|保存设置)$/.test(button.textContent.trim()))).click();
  const startWithFocus = page.waitForRequest(request => new URL(request.url()).pathname === "/practice/generate");
  await page.click(".hero-action button");
  const firstSelection = JSON.parse((await startWithFocus).postData());
  assert.deepEqual(firstSelection.focusAreas, ["verb-tense", "articles"]);
  assert.equal(firstSelection.focusDescription, description);
  await page.waitForSelector(".focus-card");
  assert.equal(await page.$(".practice-ask"), null);
  await page.locator(".screen textarea").fill("She take the train to work every day.");
  await page.click(".screen .card .btn--primary");
  await page.waitForSelector(".practice-ask summary");
  const answerRows = await page.$$eval(".screen .card-kicker", nodes => nodes
    .filter(node => /^(REFERENCE|参考译文|YOUR VERSION REFINED|你的句子可以改成)$/.test(node.textContent.trim()))
    .map(node => node.nextElementSibling.textContent.trim()));
  assert.deepEqual(answerRows, ["She takes the train to work every day.", "She takes the train to work every day."]);
  await page.click(".practice-ask summary");
  await page.type(".practice-ask textarea", "Why does takes need an s?");
  const outgoingAsk = page.waitForRequest(request => new URL(request.url()).pathname === "/ask");
  await page.click(".practice-ask button[type=submit]");
  const postedAsk = JSON.parse((await outgoingAsk).postData());
  assert.equal(postedAsk.question, "Why does takes need an s?");
  assert.equal(postedAsk.messages.length, 1);
  for (const value of ["她每天坐火车去上班。", "She take the train to work every day.", "She takes the train to work every day.", "注意主谓一致。"]) {
    assert.ok(postedAsk.messages[0].answer.includes(value));
  }
  await page.waitForSelector(".practice-ask .bubble--ai .rich-text");
  assert.match(await page.$eval(".practice-ask .bubble--ai", el => el.textContent), /Fixture answer/);
  assert.ok(await page.evaluate(() => document.querySelector(".screen").scrollWidth <= innerWidth));
  const nextWithFocus = page.waitForRequest(request => new URL(request.url()).pathname === "/practice/generate");
  await page.locator(() => [...document.querySelectorAll(".screen button")]
    .find(button => /^(Next question|下一题)$/.test(button.textContent.trim()))).click();
  const nextSelection = JSON.parse((await nextWithFocus).postData());
  assert.deepEqual(nextSelection.focusAreas, ["verb-tense", "articles", "conjunctions"]);
  assert.equal(nextSelection.focusDescription, undefined);
  await page.waitForSelector(".practice-ask", { hidden: true });
  await page.waitForSelector(".screen .field-textarea:not(:disabled)");
  await page.locator(".screen textarea").fill("I go to work by train.");
  await page.click(".screen .card .btn--primary");
  await page.waitForSelector(".practice-ask summary");
  const labels = await page.$$eval(".screen .card-kicker", nodes => nodes.map(node => node.textContent.trim()));
  assert.ok(labels.some(label => /^(YOUR VERSION REFINED|你的句子可以改成)$/.test(label)));
  assert.ok(!labels.some(label => /^(REFERENCE|参考译文)$/.test(label)));

  interactions = {
    darkMode: darkMode.theme, insetTop, imeHidden, imeVisible,
    backHandled: backResult.handled, writingActionReachable, draftRestored: true, shareIntake: true,
    vocabularyPaging: true, wordCardOmitsHistory: true, vocabularyLookup: true, vocabularyReview: true, practiceAsk: true,
  };

  // Real browser captures at a representative phone size. Purely additive:
  // without --screenshots this smoke test only performs assertions.
  if (screenshotDir) {
    fs.mkdirSync(screenshotDir, { recursive: true });
    const shot = async (name) => {
      await new Promise((resolve) => setTimeout(resolve, 240));
      await page.screenshot({ path: path.join(screenshotDir, `${name}.png`) });
    };
    const open = async (route) => {
      await page.goto(`${base}#${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction((hash) => location.hash === hash, { timeout: 5000 }, `#${route}`);
      await page.waitForSelector(".app .screen", { timeout: 5000 });
    };

    await page.evaluate(() => window.__igtTheme?.("light"));
    await open("/home");
    await shot("01-today-light");
    await page.evaluate(() => window.__igtTheme?.("dark"));
    await shot("02-today-dark");
    await page.evaluate(() => window.__igtTheme?.("light"));

    await open("/write");
    await page.waitForSelector("textarea.field-textarea", { timeout: 5000 });
    await page.click("textarea.field-textarea");
    await page.keyboard.down("Control");
    await page.keyboard.press("KeyA");
    await page.keyboard.up("Control");
    await page.keyboard.type("She go to work by train every day.");
    await page.click(".dock-actions .btn--primary");
    await page.waitForSelector(".result-text--strong", { timeout: 8000 });
    await shot("03-writing-result");

    await page.evaluate(() => localStorage.removeItem("igt.mobile.draft.word.search"));
    await open("/words");
    await page.waitForSelector(".words-row:not(:disabled)");
    await shot("04-vocabulary");
    await page.click(".words-row");
    await page.waitForSelector(".word-card");
    await shot("08-word-card");
    await page.evaluate(() => window.__igtTheme?.("dark"));
    await shot("12-word-card-dark");
    await page.evaluate(() => window.__igtTheme?.("light"));
    await open("/review");
    await page.waitForSelector(".review-prompt");
    await shot("09-review-prompt");
    await page.type(".review-prompt input", savedWord.word);
    await page.click(".review-dock .btn--primary");
    await page.waitForSelector(".review-dock .grade");
    await shot("10-review-answer");
    await page.evaluate(() => window.__igtTheme?.("dark"));
    await shot("11-review-answer-dark");
    await page.evaluate(() => window.__igtTheme?.("light"));
    // Same-hash goto would not remount the session; leave and re-enter.
    await open("/words");
    await open("/review");
    await page.waitForSelector(".review-prompt");
    await page.type(".review-prompt input", "wrong guess");
    await page.click(".review-dock .btn--primary");
    await page.waitForSelector(".review-verdict--wrong");
    assert.match(await page.$eval(".review-verdict", (el) => el.textContent), /Incorrect|回答错误/);
    await shot("13-review-wrong");
    await open("/practice");
    await shot("05-practice");
    await open("/me");
    await shot("06-my-learning");
    await open("/ask");
    await shot("07-ask-immersive");
    interactions.screenshots = screenshotDir;
  }
} finally {
  await browser.close();
  await server.close();
}

const report = { hosting, renders, widths: WIDTHS, routes: ROUTES.length, darkMode, interactions, pageErrors, unexpectedRequests, failures };
console.log(JSON.stringify(report, null, 2));
console.log(`\nMobile app smoke: ${renders} renders, ${failures.length} failed layout checks, ${pageErrors.length} page errors.`);
if (failures.length || pageErrors.length || unexpectedRequests.length) process.exitCode = 1;
