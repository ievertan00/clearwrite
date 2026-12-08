import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";
import { getInstalledBrowsers } from "@puppeteer/browsers";
import { preview } from "vite";
import Database from "better-sqlite3";
import { runMigrations } from "../../lib/db/migrations.mjs";
import { selectPracticeQuestions, publicPracticeQuestion } from "../../lib/features/practice/question-bank.mjs";
import { matchesHandbookTarget } from "../../lib/features/practice/handbook-targets.mjs";

const db = new Database(":memory:");
await runMigrations(db, path.join(import.meta.dirname, "..", "..", "migrations"));
const captures = path.join(process.cwd(), ".cache", "practice-browser");
fs.mkdirSync(captures, { recursive: true });
const server = await preview({ configFile: "apps/web/vite.config.ts", preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  let executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || await puppeteer.executablePath();
  if (!process.env.PUPPETEER_EXECUTABLE_PATH && !fs.existsSync(executablePath)) {
    const configuration = await puppeteer.configuration();
    const installed = (await getInstalledBrowsers({ cacheDir: configuration.cacheDirectory }))
      .filter(browser => browser.browser === "chrome" && fs.existsSync(browser.executablePath))
      .sort((a, b) => b.buildId.localeCompare(a.buildId, undefined, { numeric: true }));
    executablePath = installed[0]?.executablePath || executablePath;
  }
  browser = await puppeteer.launch({ headless: true,
    executablePath,
    args: ["--no-sandbox"],
  });
  const port = server.httpServer.address().port;
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  let selection;
  let selectedQuestions;
  let evaluationInput;
  let askInput;
  let savedAsk;
  const distinctRevision = "Could you confirm the arrangements?";
  let failEvaluation = false;
  let failModelSettings = false;
  await page.setRequestInterception(true);
  page.on("request", async request => {
    const route = new URL(request.url()).pathname;
    const respond = data => request.respond({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
    if (route === "/runtime") return respond({ runtime: "local", storage: { database: "sqlite", assets: "markdown" } });
    if (route === "/status-message") return respond({ message: "" });
    if (route === "/settings/llm") {
      if (failModelSettings) {
        return request.respond({ status: 503, contentType: "application/json", body: JSON.stringify({
          error: { code: "UNAVAILABLE", message: "Model settings are unavailable. Restart IGT and try again.", retryable: true },
        }) });
      }
      const profile = { id: "fixture", name: "Practice fixture", provider: "local", models: { flash: "fixture", pro: "fixture" } };
      return respond({ provider: profile.provider, providers: {}, profiles: [profile], activeProfileId: profile.id });
    }
    if (route === "/handbook" && new URL(request.url()).searchParams.get("limit") === "1") {
      return respond({ categories: failModelSettings ? [] : [
        { errorType: "Vocabulary / Collocation", checks: 5 },
        { errorType: "Grammar / Modifier Placement", checks: 2 },
      ] });
    }
    if (route === "/practice/generate") {
      selection = JSON.parse(request.postData());
      const inferredFocusAreas = selection.focusDescription ? ["conjunctions"] : [];
      const focusAreas = [...new Set([...(selection.focusAreas || []), ...inferredFocusAreas])];
      const questions = selectPracticeQuestions(db, { ...selection, focusAreas }).map(publicPracticeQuestion);
      selectedQuestions = questions;
      return respond({ data: { questions, focusAreas, inferredFocusAreas } });
    }
    if (route === "/ask") {
      askInput = JSON.parse(request.postData());
      return respond({ data: { answer: "## Fixture follow-up answer\n\nUse this phrasing in a request." } });
    }
    if (route === "/ask/save") {
      savedAsk = JSON.parse(request.postData());
      return respond({ saved: true });
    }
    if (route === "/practice/evaluate") {
      if (failEvaluation) {
        failEvaluation = false;
        return request.respond({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Please retry.", retryable: true } }) });
      }
      const { question, hints_used } = JSON.parse(request.postData());
      evaluationInput = { question, hints_used };
      const stored = db.prepare("SELECT reference_answer FROM practice_questions WHERE id = ?").get(question.id);
      const revision = question.id === selectedQuestions[0].id ? stored.reference_answer
        : question.id === selectedQuestions[1].id ? "   " : distinctRevision;
      return respond({ data: { score: 88, verdict: "good", feedback_zh: "意思准确，请注意语气。", corrected_answer: revision, reference_answer: stored.reference_answer, strengths_zh: ["意思清楚"], improvements_zh: ["注意正式语气"] } });
    }
    return request.continue();
  });
  for (const [name, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844], ["mobile-model-error", 390, 844]]) {
    failModelSettings = name === "mobile-model-error";
    await page.setViewport({ width, height });
    await page.goto(`http://127.0.0.1:${port}/?smoke=${name}#practice`, { waitUntil: "networkidle0" });
    await page.waitForSelector("#practice-count");
    const desktopGuide = name === "desktop";
    await page.waitForFunction(open => document.querySelector(".practice-guide").open === open, {}, desktopGuide);
    assert.equal(await page.$eval(".practice-generate", node => getComputedStyle(node).backgroundColor), "rgb(24, 24, 27)");
    assert.equal(await page.$(".switches"), null);
    assert.equal(await page.$eval("#practice-focus-description", node => node.getBoundingClientRect().height), 180);
    assert.equal(await page.$$eval(".practice-topic", nodes => nodes.filter(node => node.getClientRects().length).length), 6);
    assert.equal(await page.$eval(".practice-topic", node => node.dataset.topic), failModelSettings ? "verb-tense" : "collocations");
    assert.equal(await page.$eval(".practice-config", (node, desktop) => {
      const [heading, composer, settings, guide] = [...node.children].map(child => child.getBoundingClientRect());
      const input = node.querySelector("textarea").getBoundingClientRect();
      const topics = node.querySelector(".practice-topics").getBoundingClientRect();
      return heading.left === composer.left && heading.bottom < composer.top
        && composer.left === settings.left && composer.width === settings.width
        && input.bottom < topics.top && composer.bottom < settings.top
        && (desktop ? composer.right < guide.left && composer.top === guide.top && settings.bottom === guide.bottom
          && guide.width <= heading.width * .28
          : guide.left === settings.left && settings.bottom < guide.top);
    }, desktopGuide), true);
    assert.equal(await page.$$eval(".practice-setting select", nodes => {
      const widths = nodes.map(node => node.getBoundingClientRect().width);
      return Math.max(...widths) - Math.min(...widths) < 1;
    }), true);
    if (name === "desktop") {
      await page.click(".learner-language-menu summary");
      await page.click('[data-language="zh-CN"]');
      await page.waitForFunction(() => document.querySelector(".practice-composer h2").textContent === "你想练习什么？");
      assert.equal(await page.$eval(".practice-page-heading h1", node => node.textContent), "把英语用起来。");
      assert.equal(await page.$eval(".practice-generate", node => node.textContent), "开始练习");
      assert.match(await page.$eval("#practice-focus-description", node => node.placeholder), /现在完成时/);
      for (const narrowWidth of [1024, 768, 320]) {
        await page.setViewport({ width: narrowWidth, height });
        await page.waitForFunction(() => !document.querySelector(".practice-guide").open);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Practice overflows at ${narrowWidth}px`);
      }
      await page.setViewport({ width: 390, height });
      assert.ok(await page.evaluate(() => {
        const root = document.documentElement;
        root.style.fontSize = "200%";
        const workspace = document.querySelector(".practice-config");
        const fits = workspace.scrollWidth <= workspace.clientWidth;
        root.style.removeProperty("font-size");
        return fits;
      }), "The Practice workspace must fit at 200% text size");
      await page.setViewport({ width, height });
      await page.waitForFunction(() => document.querySelector(".practice-guide").open);
      await page.click(".learner-language-menu summary");
      await page.click('[data-language="en"]');
      await page.waitForFunction(() => document.documentElement.lang === "en");
    }
    await page.focus(".practice-guide summary");
    await page.keyboard.press("Enter");
    assert.equal(await page.$eval(".practice-guide", node => node.open), !desktopGuide);
    await page.keyboard.press("Enter");
    assert.equal(await page.$eval(".practice-guide", node => node.open), desktopGuide);
    const moreTopics = '[aria-controls="practice-more-topics"]';
    await page.focus(moreTopics);
    await page.keyboard.press("Enter");
    assert.equal(await page.$eval("#practice-more-topics", node => node.hidden), false);
    await page.click('[data-topic="word-forms"]');
    assert.equal(await page.$eval('[data-topic="word-forms"]', node => node.getAttribute("aria-pressed")), "true");
    await page.waitForFunction(() => {
      const topic = document.querySelector('[data-topic="word-forms"]');
      const style = getComputedStyle(topic);
      return style.backgroundColor === "rgb(240, 253, 244)" && style.borderColor === "rgb(21, 128, 61)"
        && getComputedStyle(topic.querySelector(".icon")).color === "rgb(21, 128, 61)";
    });
    await page.focus(".practice-topic-actions button:last-child");
    await page.keyboard.press("Enter");
    assert.equal((await page.$$(".practice-topic[aria-pressed=true]")).length, 0);
    await page.focus(moreTopics);
    await page.keyboard.press("Enter");
    assert.equal(await page.$eval("#practice-more-topics", node => node.hidden), true);

    await page.select("#practice-count", "10");
    await page.select("#practice-difficulty", "challenge");
    await page.select("#practice-context", "work");
    assert.match(await page.$eval(".practice-session-summary", node => node.textContent), /10 questions.*Challenge.*Work/);
    if (name !== "mobile-model-error") {
      await page.focus('[data-topic="verb-tense"]');
      await page.keyboard.press("Space");
      assert.equal(await page.$eval('[data-topic="verb-tense"]', node => node.getAttribute("aria-pressed")), "true");
      if (name === "desktop") await page.click('[data-topic="conjunctions"]');
      else await page.type("#practice-focus-description", "I struggle to join two contrasting ideas.");
    }
    await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
    await page.screenshot({ path: path.join(captures, `${name}-setup.png`), fullPage: true });
    if (failModelSettings) {
      await page.waitForSelector(".practice-model-actions .model-switch-error");
      const actionsClear = await page.$eval(".practice-model-actions", node => {
        const error = node.querySelector(".model-switch-error").getBoundingClientRect();
        const start = node.querySelector(".practice-generate").getBoundingClientRect();
        return error.bottom <= start.top;
      });
      assert.ok(actionsClear, "The model settings error must leave room for Start practice");
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.click('button.practice-generate');
    await page.waitForSelector('#practice-input');
    if (failModelSettings) await page.waitForSelector(".practice-question .model-switch-error");
    assert.equal(selection.mode, "sentence"); assert.equal(selection.count, 10);
    assert.equal(selection.style, "all"); assert.equal(selection.difficulty, "challenge"); assert.equal(selection.context, "work");
    assert.deepEqual(selection.focusAreas, { desktop: ["verb-tense", "conjunctions"], mobile: ["verb-tense"] }[name]);
    assert.equal(selection.focusDescription, name === "mobile" ? "I struggle to join two contrasting ideas." : undefined);
    if (selection.focusAreas) {
      assert.ok(selectedQuestions.every((q) => matchesHandbookTarget(q, "Tense") || matchesHandbookTarget(q, "Conjunction/Connector")));
    }
    assert.equal(selectedQuestions.length, 10);
    assert.equal(await page.$('#practice-hint-list li'), null);
    assert.equal(await page.$eval('.practice-question button.primary', node => node.disabled), true);
    for (let index = 0; index < selectedQuestions.length; index++) {
      assert.equal(await page.$(".practice-ask"), null);
      const reference = db.prepare('SELECT reference_answer FROM practice_questions WHERE id = ?').get(selectedQuestions[index].id).reference_answer;
      const hints = selectedQuestions[index].hints;
      const hintCount = index === 0 ? [hints.simple, hints.intermediate, hints.complete].filter(Boolean).length : 0;
      assert.equal(await page.$$eval('#practice-hint-list li', nodes => nodes.length), 0);
      if (index === 0) {
        for (let hint = 0; hint < hintCount; hint++) {
          await page.focus('.practice-hints button');
          await page.keyboard.press('Space');
          await page.waitForFunction(count => document.querySelectorAll('#practice-hint-list li').length === count, {}, hint + 1);
        }
        if (hintCount) assert.equal(await page.$eval('.practice-hints button', node => node.disabled), true);
        assert.ok(!(await page.$eval('.practice-question', node => node.textContent)).includes(reference));
        await page.screenshot({ path: path.join(captures, `${name}-hints.png`), fullPage: true });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await page.type('#practice-input', 'Please confirm the arrangements.');
      if (index === 0) {
        failEvaluation = true;
        await page.click('.practice-question button.primary');
        await page.waitForFunction(() => document.body.textContent.includes('Could not review this answer'));
        assert.equal(await page.$eval('#practice-input', node => node.value), 'Please confirm the arrangements.');
      }
      await page.click('.practice-question button.primary');
      await page.waitForFunction(() => document.body.textContent.includes('意思准确'));
      const answers = await page.$$eval('.evaluation-correction, .evaluation-reference', rows => rows.map(row => [
        row.querySelector('h4').textContent, row.querySelector('p').textContent,
      ]));
      const expectedRevision = index === 0 ? reference : index === 1 ? "No revision provided." : distinctRevision;
      assert.deepEqual(answers, [["Suggested revision", expectedRevision], ["Reference answer", reference]]);
      assert.equal(evaluationInput.hints_used, hintCount);
      await page.waitForFunction(() => !document.querySelector('.practice-question button.primary').disabled);
      if (index === 0) {
        await page.evaluate(() => document.activeElement?.blur());
        await page.screenshot({ path: path.join(captures, `${name}-feedback.png`), fullPage: true });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await page.$eval(".practice-ask", node => node.open), false);
        await page.focus(".practice-ask summary");
        await page.keyboard.press("Enter");
        await page.type("#grammar-follow-up-input", "Why is this phrasing more natural?");
        await page.click(".practice-ask button[type=submit]");
        await page.waitForSelector(".grammar-follow-up-turn");
        assert.equal(askInput.question, "Why is this phrasing more natural?");
        assert.equal(askInput.messages.length, 1);
        assert.equal(askInput.messages[0].question, "Practice feedback context");
        for (const value of [selectedQuestions[index].prompt_zh, "Please confirm the arrangements.", reference, "意思准确"]) {
          assert.ok(askInput.messages[0].answer.includes(value));
        }
        assert.match(await page.$eval(".grammar-follow-up-turn", node => node.textContent), /Fixture follow-up answer/);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (name === "desktop") {
          await page.type("#grammar-follow-up-input", "Can I use a different verb?");
          await page.click(".practice-ask button[type=submit]");
          await page.waitForFunction(() => document.querySelectorAll(".grammar-follow-up-turn").length === 2);
          await page.click(".grammar-follow-up-turn:last-of-type button");
          await page.waitForSelector(".grammar-follow-up-save [role=status]");
          assert.match(savedAsk.messages[0].answer, /\*\*Chinese prompt:\*\*[^\n]+\n\n\*\*My translation:\*\*/);
          assert.match(savedAsk.messages[0].answer, /\*\*What worked\*\*\n\n- 意思清楚/);
          assert.match(savedAsk.messages[0].answer, /\*\*Answer\*\*\n\n## Fixture follow-up answer/);
        }
      }
      // Locate the next action by its displayed label rather than unrelated shell controls.
      await page.evaluate(() => [...document.querySelectorAll('button')].find(button => /^(Next question|Finish session)$/.test(button.textContent.trim()))?.click());
      if (index < selectedQuestions.length - 1) await page.waitForFunction(() => document.querySelector('#practice-input')?.value === '');
    }
    await page.waitForSelector("#practice-count");
    if (failModelSettings) {
      failModelSettings = false;
      await page.click(".practice-model-actions .model-switch-error button");
      await page.waitForSelector(".practice-model-actions .model-switch-error", { hidden: true });
      assert.equal(await page.$eval(".practice-model-actions .model-switcher", button => button.disabled), false);
    }
  }
  await page.goto(`http://127.0.0.1:${port}/#practice?targetErrorType=${encodeURIComponent("Grammar / Article Usage")}&returnDays=30`, { waitUntil: "networkidle0" });
  assert.equal(await page.$eval(".practice-target a", node => node.hash), "#handbook?errorType=Grammar+%2F+Article+Usage&days=30");
  await page.focus(".practice-generate");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#practice-input");
  assert.equal(selection.targetErrorType, "Grammar / Article Usage");
  assert.ok(selectedQuestions.every((question) => matchesHandbookTarget(question, selection.targetErrorType)));
  assert.deepEqual(errors, []);
  console.log("Practice desktop/mobile smoke ok; screenshots in .cache/practice-browser");
} finally {
  await browser?.close();
  await server.close();
  db.close();
}
