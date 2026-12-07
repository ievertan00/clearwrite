import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";
import { preview } from "vite";
import { formatReviewEntry } from "../../lib/db/review-log.mjs";

const multilineExplanation = "动词 discuss 是及物动词，不需要加介词 about。\n较长的英文片段也应自动折行：internationalization-and-localization-checklist-for-client-reporting。";
const contractionExplanation = "'I think we can't finish' is grammatically correct but slightly less direct than 'I don't think we'll be able to finish'.";

const server = await preview({ configFile: "apps/web/vite.config.ts", preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await puppeteer.launch({ headless: true, ...(process.env.PUPPETEER_EXECUTABLE_PATH ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH } : {}), args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let saves = 0;
  let askRequests = [];
  let noteRequests = [];
  let failQuestion = true;
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const route = new URL(request.url()).pathname;
    if (route === "/grammar") {
      await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ result: {
        originalText: "I suggested him to join the call.",
        evaluate: "Your meaning is clear. The verb pattern needs a small correction.",
        correction: "I suggested that he join the call.",
        refine: "I suggested he join the call.",
        diagnoses: [
          { error_type: "Grammar / Sentence Structure", severity: "Moderate", explanation: "Replace 'suggested him to join' with 'suggested that he join': suggest takes a that-clause here." },
          { error_type: "Phrasing", severity: "Minor", explanation: `Optional: ${contractionExplanation}` },
          { error_type: "Grammar / Preposition Usage", severity: "Minor", explanation: `Original: 'discussed about' -> Correction: 'discussed'. Explanation: ${multilineExplanation}` },
        ],
        remember: "Use suggest with a that-clause.",
      }, persistence: { saved: false, requiresConfirmation: true } }) });
    } else if (route === "/grammar/save") {
      saves++;
      const { text, data } = JSON.parse(request.postData());
      assert.equal(data.evaluate, "Your meaning is clear. The verb pattern needs a small correction.");
      const markdown = formatReviewEntry({ originalText: text, data, source: "grammar" });
      assert.match(markdown, /\*\*Grammar \/ Sentence Structure\*\* \(Moderate\)/);
      assert.match(markdown, /\*\*Phrasing\*\* \(Minor\): Optional:/);
      await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ persistence: { saved: true } }) });
    } else if (route === "/ask") {
      const body = JSON.parse(request.postData());
      askRequests.push(body);
      assert.match(body.messages[0].answer, /Original sentence: I suggested him to join the call\./);
      assert.match(body.messages[0].answer, /Correction: I suggested that he join the call\./);
      assert.match(body.messages[0].answer, /suggest takes a that-clause here/);
      if (failQuestion) {
        failQuestion = false;
        await request.respond({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Provider temporarily unavailable" }) });
      } else await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { title: "Suggest patterns", answer: `Use **suggest + that-clause**. Answer ${askRequests.length}.`, tags: ["verb-pattern"], category: "Grammar" } }) });
    } else if (route === "/ask/save") {
      const body = JSON.parse(request.postData());
      noteRequests.push(body);
      assert.equal(body.messages.length, 1);
      assert.match(body.messages[0].answer, /Original sentence: I suggested him to join the call\./);
      await request.respond({ status: noteRequests.length === 1 ? 503 : 200, contentType: "application/json", body: JSON.stringify(noteRequests.length === 1 ? { error: "Save temporarily unavailable" } : { saved: true }) });
    } else if (route === "/runtime") {
      await request.respond({ status: 200, contentType: "application/json", body: "{}" });
    } else await request.continue();
  });
  const address = server.httpServer.address();
  await page.setViewport({ width: 1280, height: 1000 });
  await page.goto(`http://127.0.0.1:${address.port}/#grammar`, { waitUntil: "networkidle0" });
  await page.type("#grammar-input", "I suggested him to join the call.");
  await page.click(".grammar-composer button[type=submit]");
  await page.waitForSelector(".grammar-why-list li");
  assert.equal(await page.$eval("ol.grammar-why-list", (node) => getComputedStyle(node).listStyleType), "decimal");
  assert.deepEqual(await page.$$eval(".detail-section h2", (nodes) => nodes.map((node) => node.textContent)), ["Evaluate", "Correction", "More natural", "Why", "Remember"]);
  assert.doesNotMatch(await page.$eval(".grammar-why-list", (node) => node.textContent), /Sentence Structure|Preposition Usage|Phrasing|Moderate|Minor/);
  assert.equal(await page.$eval(".grammar-why-optional", (node) => node.textContent), "Optional");
  // Plain prose stays verbatim; only the model's inline template is split into a change + note.
  assert.deepEqual(await page.$$eval(".grammar-why-note", (nodes) => nodes.map((node) => node.textContent)), [
    "Replace 'suggested him to join' with 'suggested that he join': suggest takes a that-clause here.",
    contractionExplanation,
    multilineExplanation,
  ]);
  assert.deepEqual(await page.$$eval(".grammar-why-item:nth-child(2) .grammar-why-quote", (nodes) => nodes.map((node) => node.textContent)), [
    "'I think we can't finish'",
    "'I don't think we'll be able to finish'",
  ]);
  assert.equal(await page.$$eval(".grammar-why-change", (nodes) => nodes.length), 1);
  assert.match(await page.$eval(".grammar-why-before", (node) => node.textContent), /discussed about/);
  assert.match(await page.$eval(".grammar-why-after", (node) => node.textContent), /discussed/);
  assert.equal(saves, 0);
  assert.equal(await page.$(".detail-original"), null);
  // Exercise the real result page rather than making its container artificially tall.
  for (const width of [1728, 1280, 390, 320]) {
    await page.setViewport({ width, height: 844 });
    const typography = await page.$eval(".grammar-why-item:last-child .grammar-why-note", (note) => {
      const style = getComputedStyle(note);
      const itemEdge = note.closest(".grammar-why-item").getBoundingClientRect().right;
      return {
        matchesResultBody: [".detail-evaluate .detail-copy", ".detail-remember .detail-copy"]
          .every(selector => style.fontSize === getComputedStyle(document.querySelector(selector)).fontSize),
        whiteSpace: style.whiteSpace,
        wraps: note.clientHeight >= parseFloat(style.lineHeight) * 1.9,
        fits: note.scrollWidth <= note.clientWidth,
        fillsColumn: Math.abs(note.getBoundingClientRect().right - itemEdge) < 1,
      };
    });
    assert.deepEqual(typography, { matchesResultBody: true, whiteSpace: "pre-line", wraps: true, fits: true, fillsColumn: true });
    await page.evaluate(() => window.scrollTo({ top: 350, behavior: "instant" }));
    await page.waitForFunction(() => window.scrollY > 100);
    assert.equal(await page.$eval(".topbar", node => Math.round(node.getBoundingClientRect().top)), 0, `Navigation remains visible after scrolling real feedback at ${width}px`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `No horizontal overflow at ${width}px`);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.setViewport({ width: 1280, height: 1000 });
  if (process.argv.includes("--screenshots")) {
    const referenceDir = path.join(process.cwd(), "artifacts", "grammar-verification");
    fs.mkdirSync(referenceDir, { recursive: true });
    for (const width of [320, 768, 1024, 1440]) {
      await page.setViewport({ width, height: 1000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, `No horizontal overflow at ${width}px`);
      await page.screenshot({ path: path.join(referenceDir, `writing-${width}.png`), fullPage: true });
    }
    await page.setViewport({ width: 1280, height: 1000 });
  }
  await page.focus("#grammar-input");
  await page.keyboard.down("Control");
  await page.keyboard.press("A");
  await page.keyboard.up("Control");
  await page.type("#grammar-input", "An edited draft.");
  await page.select(".grammar-follow-up-controls select", "en");
  await page.type("#grammar-follow-up-input", "Why not use to join?");
  await page.click(".grammar-follow-up-composer button[type=submit]");
  await page.waitForSelector(".grammar-follow-up-error");
  assert.equal(await page.$eval("#grammar-follow-up-input", node => node.value), "Why not use to join?");
  assert.equal(await page.$(".grammar-follow-up-turn"), null);
  await page.click(".grammar-follow-up-composer button[type=submit]");
  await page.waitForSelector(".grammar-follow-up-turn");
  assert.equal(noteRequests.length, 0, "Answers must not auto-save");
  assert.equal(askRequests[1].language, "en");
  await page.type("#grammar-follow-up-input", "Can I omit that?");
  await page.focus("#grammar-follow-up-input");
  await page.keyboard.down("Control");
  await page.keyboard.press("Enter");
  await page.keyboard.up("Control");
  await page.waitForFunction(() => document.querySelectorAll(".grammar-follow-up-turn").length === 2);
  assert.equal(askRequests[2].messages[1].question, "Why not use to join?");
  assert.match(askRequests[2].messages[1].answer, /Answer 2/);
  await page.click(".grammar-follow-up-turn:last-of-type button");
  await page.waitForSelector(".grammar-follow-up-save .grammar-follow-up-error");
  await page.click(".grammar-follow-up-turn:last-of-type button");
  await page.waitForFunction(() => document.querySelector(".grammar-follow-up-turn:last-of-type button")?.disabled);
  await page.waitForFunction(() => document.querySelector(".grammar-follow-up-turn:last-of-type [role=status]")?.textContent.includes("Saved"));
  assert.deepEqual(noteRequests[0], noteRequests[1], "Save retries must preserve content identity");
  assert.match(noteRequests[1].messages[0].answer, /Previous discussion[\s\S]*Why not use to join\?/);
  assert.match(noteRequests[1].messages[0].answer, /Follow-up question\n\nCan I omit that\?/);
  assert.match(noteRequests[1].messages[0].answer, /Answer 3/);
  const capture = process.argv.includes("--screenshots");
  const outputDir = path.join(process.cwd(), "artifacts", "grammar-verification");
  if (capture) {
    fs.mkdirSync(outputDir, { recursive: true });
    await page.screenshot({ path: path.join(outputDir, "desktop.png"), fullPage: true });
  }
  await page.setViewport({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  if (capture) await page.screenshot({ path: path.join(outputDir, "mobile.png"), fullPage: true });
  await page.click(".save-review");
  await page.waitForFunction(() => document.querySelector(".save-review")?.textContent.includes("Saved to review log"));
  assert.equal(saves, 1);
  assert.deepEqual(errors, []);
  console.log("Grammar browser smoke passed: grammar context, multi-turn follow-ups, failure recovery, explicit Ask note save/retry, desktop/mobile, review log.");
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.httpServer.close((error) => error ? reject(error) : resolve()));
}
