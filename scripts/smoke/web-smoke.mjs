import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { preview } from "vite";

const server = await preview({
  root: "apps/web",
  configFile: "apps/web/vite.config.ts",
  preview: { host: "127.0.0.1", port: 4173 },
});
const coachReport = {
  days: 0, language: "zh-CN", totalChecks: 2, sampled: false, truncated: false,
  generatedAt: new Date().toISOString(), markdown: "# Synthetic coach report",
  evidenceIds: [], evidence: [],
};
try {
  const browser = await puppeteer.launch({
    headless: true,
    ...(process.env.PUPPETEER_EXECUTABLE_PATH ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH } : {}),
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    let askRequestBody;
    let askSaveBody;
    let reviewGradeBody;
    let practiceGenerateBody;
    const handbookRequests = [];
    await page.setRequestInterception(true);
    page.on("request", async (request) => {
      const path = new URL(request.url()).pathname;
      if (path === "/runtime") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ runtime: "local", storage: { database: "sqlite", assets: "markdown" } }) });
      } else if (path === "/status-message") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ content: "Local runtime ready." }) });
      } else if (path === "/dashboard") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ days: 30, summary: [], events: [], pagination: { total: 0, limit: 10, offset: 0, hasMore: false }, coverage: [], undated: 0, patterns: [], savedMaterial: { grammar: 0, ask: 0 }, effort: { daily: [], weekly: [], monthly: [], momentum: { current: 0, previous: 0, percent: null } }, priorities: [] }) });
      } else if (path === "/coach") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ days: 90, checks: 2, patterns: [], coverage: { grammar: 2, unclassified: 0, excludedOtherSources: 0, undated: 0 } }) });
      } else if (path === "/coach/reports") {
        await request.respond({ status: 200, contentType: "application/json", body: "[]" });
      } else if (path === "/coach/report" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify(coachReport) });
      } else if (path === "/handbook") {
        const params = new URL(request.url()).searchParams;
        handbookRequests.push(params.get("errorType") || "");
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ days: 90, search: "", errorType: params.get("errorType") || "", diagnosis: "all", coverage: { grammar: 1, excludedOtherSources: 0, unclassified: 0, undated: 0 }, categories: [{ errorType: "Articles", checks: 1 }], pagination: { total: 1, limit: 10, offset: 0, hasMore: false }, entries: [{ entryId: "smoke-grammar", timestamp: "2026-10-30T10:00:00Z", userInput: "I bought book.", correction: "I bought a book.", diagnoses: [{ error_type: "Articles", explanation: "Use an article before a singular countable noun." }] }] }) });
      } else if (path === "/vocab/seed" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) });
      } else if (path === "/review/due") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ cards: [{ id: 1, word: "consolidate", zh: "巩固；合并", meaning: "combine into one", example: "We consolidated the notes.", pos: "verb" }] }) });
      } else if (path === "/review/check" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ correct: true, answer: "consolidate", ratings: { again: { intervalDays: 1 }, hard: { intervalDays: 2 }, good: { intervalDays: 4 }, easy: { intervalDays: 7 } } }) });
      } else if (path === "/review/grade" && request.method() === "POST") {
        reviewGradeBody = JSON.parse(request.postData() || "{}");
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ correct: true, judgement: "self-report", persistence: { saved: true }, next: { intervalDays: 2 } }) });
      } else if (path === "/grammar" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { originalText: "I suggested him to join.", correction: "I suggested that he join.", refine: "I suggested he join.", diagnoses: [], remember: ["suggest + that clause"] }, persistence: { saved: false, requiresConfirmation: true } }) });
      } else if (path === "/grammar/save" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ persistence: { saved: true, entryId: "smoke-entry" } }) });
      } else if (path === "/translation" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { translation: "Could you clarify the deadline?" } }) });
      } else if (path === "/word/lookup") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { word: "consolidate", pos: "verb", meaning: "combine into one", zh: "巩固；合并", example: "We consolidated the notes." } }) });
      } else if (path === "/word/add" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ persistence: { saved: true } }) });
      } else if (path === "/practice/generate" && request.method() === "POST") {
        practiceGenerateBody = JSON.parse(request.postData() || "{}");
        const question = { id: "sentence-smoke", kind: "sentence", prompt_zh: "请说明截止日期", difficulty: practiceGenerateBody.difficulty, style: practiceGenerateBody.style, context: practiceGenerateBody.context };
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { mode: practiceGenerateBody.mode, questions: [question] } }) });
      } else if (path === "/practice/evaluate" && request.method() === "POST") {
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { score: 88, reference_answer: "Could you clarify the deadline?", corrected_answer: "Could you clarify the deadline?", feedback_zh: "表达清楚。" }, persistence: { saved: true } }) });
      } else if (path === "/ask" && request.method() === "POST") {
        askRequestBody = JSON.parse(request.postData() || "{}");
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ data: { answer: "Use the present perfect for a present connection." } }) });
      } else if (path === "/ask/save" && request.method() === "POST") {
        askSaveBody = JSON.parse(request.postData() || "{}");
        await request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({ saved: true, vaultFile: "Present perfect.md", turnCount: 1 }) });
      } else {
        await request.continue();
      }
    });
    await page.goto("http://127.0.0.1:4173/#dashboard", { waitUntil: "networkidle0" });
    assert.match(await page.title(), /ClearWrite/);
    assert.equal(await page.$eval(".brand", (node) => node.textContent), "ClearWrite");
    await page.waitForSelector(".site-footer [role=status]");
    assert.equal(await page.$eval(".site-footer", footer => footer.textContent.trim()), "Local runtime ready.");
    for (const width of [390, 1280]) {
      await page.setViewport({ width, height: 800 });
      assert.equal(await page.$eval(".site-footer-status", node =>
        getComputedStyle(node).textAlign === "left"
        && node.getBoundingClientRect().left === node.parentElement.getBoundingClientRect().left), true);
    }
    const writingLink = ".nav-primary > a[href='#grammar']";
    const expressLink = ".nav-primary > a[href='#translation']";
    const primaryLinks = ".nav-primary > a";
    const mainLinks = `${primaryLinks}, .nav-tools > .my-learning-link`;
    const navGaps = () => page.$$eval(primaryLinks, links => links.slice(1).map((link, index) =>
      link.querySelector(".nav-item-icon").getBoundingClientRect().left
      - links[index].querySelector("span").getBoundingClientRect().right));
    const assertEvenNav = async () => {
      const gaps = await navGaps();
      assert.ok(gaps.length === 5 && Math.min(...gaps) > 0 && Math.max(...gaps) - Math.min(...gaps) < 1,
        `Even visible spacing within the six left tabs (${gaps.join(", ")}px)`);
    };
    assert.equal(await page.$eval(writingLink, node => node.textContent.trim()), "Writing");
    assert.equal(await page.$eval(expressLink, node => node.textContent.trim()), "Express");
    assert.deepEqual(await page.$$eval(mainLinks, links => links.map(link => link.textContent.trim())),
      ["Writing", "Express", "Vocabulary", "Practice", "Ask", "Chat", "My learning"]);
    const [askIcon, chatIcon] = await page.$$eval(".nav-primary a:is([href='#ask'], [href='#chat']) svg", icons =>
      icons.map(icon => ({ path: icon.querySelector("path").getAttribute("d"), hidden: icon.getAttribute("aria-hidden") })));
    assert.notEqual(askIcon.path, chatIcon.path);
    assert.equal(askIcon.hidden, "true");
    await page.setViewport({ width: 1141, height: 800 });
    await page.click("#learner-language summary");
    await page.click("#learner-language [data-language='zh-CN']");
    assert.deepEqual(await page.$$eval(mainLinks, links => links.map(link => link.textContent.trim())),
      ["写作", "表达", "词汇", "练习", "提问", "聊天", "我的学习"]);
    await assertEvenNav();
    assert.ok(await page.$eval(".nav-utility", node => node.getBoundingClientRect().right <= innerWidth));
    await page.click("#learner-language summary");
    await page.click("#learner-language [data-language='en']");
    for (const width of [1141, 1321, 1501, 1280]) {
      await page.setViewport({ width, height: 800 });
      await assertEvenNav();
      assert.ok(await page.$eval(".nav-utility", node => {
        const navigation = document.querySelector(".nav-primary").getBoundingClientRect();
        const tools = document.querySelector(".nav-tools").getBoundingClientRect();
        const learning = document.querySelector(".nav-tools > .my-learning-link").getBoundingClientRect();
        const settings = node.querySelector(".settings-link").getBoundingClientRect();
        return navigation.right <= tools.left && tools.left === learning.left
          && learning.right < settings.left && node.getBoundingClientRect().right <= innerWidth;
      }), `Top-level navigation fits at ${width}px`);
    }
    await page.click(writingLink);
    await page.waitForSelector(`${writingLink}[aria-current=page]`);
    assert.match(await page.$eval("h1", (node) => node.textContent), /Write with clarity/);
    await page.focus(expressLink);
    await page.keyboard.press("Enter");
    await page.waitForSelector(`${expressLink}[aria-current=page]`);
    assert.match(await page.$eval("h1", node => node.textContent), /Find the right words/);
    await page.goBack();
    await page.waitForSelector(`${writingLink}[aria-current=page]`);
    assert.equal(await page.$eval("textarea", (node) => node.labels?.[0]?.textContent), "Your English sentence");
    await page.focus("textarea");
    assert.equal(await page.$eval(":focus", (node) => node.tagName), "TEXTAREA");
    await page.setViewport({ width: 390, height: 844 });
    assert.equal(await page.$eval(".menu-toggle", (node) => node.getAttribute("aria-expanded")), "false");
    await page.click(".menu-toggle");
    assert.equal(await page.$eval(".menu-toggle", (node) => node.getAttribute("aria-expanded")), "true");
    await page.click(".nav-primary > .nav-link[href='#word-lookup']");
    assert.equal(await page.$eval(".menu-toggle", (node) => node.getAttribute("aria-expanded")), "false");
    await page.click(".menu-toggle");
    await page.click(expressLink);
    await page.waitForFunction(() => location.hash === "#translation");
    assert.equal(await page.$eval(expressLink, node => node.getAttribute("aria-current")), "page");
    assert.equal(await page.$eval(".menu-toggle", (node) => node.getAttribute("aria-expanded")), "false");
    await page.goto("http://127.0.0.1:4173/#coach", { waitUntil: "networkidle0" });
    assert.match(await page.$eval("h1", (node) => node.textContent), /Learning reports/);
    for (const route of ["translation", "word-lookup", "word-review", "practice", "ask", "handbook", "coach"]) {
      await page.goto(`http://127.0.0.1:4173/#${route}`, { waitUntil: "networkidle0" });
      await page.waitForSelector("h1", { timeout: 3000 });
      const heading = await page.$("h1");
      if (!heading) console.log(`body for #${route}:`, (await page.$eval("body", (node) => node.textContent)).slice(0, 240));
      assert.ok(heading, `missing heading for #${route}`);
    }
    await page.goto("http://127.0.0.1:4173/#ask", { waitUntil: "networkidle0" });
    assert.equal(await page.$eval("textarea", (node) => node.labels?.[0]?.textContent), "What would you like to understand?");
    await page.type("textarea", "How should I use the present perfect?");
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("Use the present perfect"));
    assert.deepEqual(askRequestBody.messages, []);
    assert.equal(askRequestBody.question, "How should I use the present perfect?");
    await page.click(".ask-save-menu > summary");
    await page.click(".ask-save-menu button.secondary[data-saved]");
    await page.waitForFunction(() => document.body.textContent.includes("Saved to Markdown notes"));
    assert.equal(askSaveBody.messages.length, 1);
    assert.equal(askSaveBody.messages[0].question, "How should I use the present perfect?");
    await page.goto("http://127.0.0.1:4173/#grammar", { waitUntil: "networkidle0" });
    await page.type("textarea", "I suggested him to join.");
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("I suggested that he join."));
    await page.click("button.primary.save-review");
    await page.waitForFunction(() => document.body.textContent.includes("Saved to your review log."));
    await page.goto("http://127.0.0.1:4173/#translation", { waitUntil: "networkidle0" });
    await page.type("textarea", "请说明截止日期");
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("Could you clarify the deadline?"));
    await page.goto("http://127.0.0.1:4173/#word-lookup", { waitUntil: "networkidle0" });
    assert.equal(await page.$eval("input", (node) => node.labels?.[0]?.textContent), "English or Chinese word or phrase");
    await page.type("input", "consolidate");
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("consolidate"));
    await page.click(".lookup-result button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("Saved to your vocabulary"));
    await page.goto("http://127.0.0.1:4173/#practice", { waitUntil: "networkidle0" });
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("请说明截止日期"));
    assert.equal(practiceGenerateBody.mode, "sentence");
    await page.type("textarea", "Could you clarify the deadline?");
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("88"));
    await page.goto("http://127.0.0.1:4173/#coach", { waitUntil: "networkidle0" });
    await page.goto("http://127.0.0.1:4173/#practice", { waitUntil: "networkidle0" });
    assert.equal(await page.$('.switches'), null);
    await page.select("#practice-difficulty", "easy");
    await page.select("#practice-context", "work");
    await page.click("button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("请说明截止日期"));
    assert.equal(practiceGenerateBody.difficulty, "easy");
    assert.equal(practiceGenerateBody.style, "all");
    assert.equal(practiceGenerateBody.context, "work");
    await page.goto("http://127.0.0.1:4173/#coach", { waitUntil: "networkidle0" });
    await page.click(".coach-actions button.primary");
    await page.waitForFunction(() => document.body.textContent.includes("Synthetic coach report"));
    await page.goto("http://127.0.0.1:4173/#handbook", { waitUntil: "networkidle0" });
    await page.waitForFunction(() => document.body.textContent.includes("Articles"));
    await page.select(".handbook-filters label:last-of-type select", "Articles");
    await page.click(".handbook-refine summary");
    await page.waitForFunction(() => document.body.textContent.includes("Use an article"));
    assert.ok(handbookRequests.includes("Articles"));
    await page.goto("http://127.0.0.1:4173/#word-review", { waitUntil: "networkidle0" });
    await page.waitForFunction(() => document.body.textContent.includes("巩固；合并"));
    assert.equal(await page.$eval(".review-prompt h2", (node) => node.textContent), "巩固；合并");
    await page.type("#review-answer", "consolidate");
    await page.click("button.primary.review-check");
    await page.waitForFunction(() => document.body.textContent.includes("consolidate"));
    assert.equal(await page.$eval(".review-expression-title h2", (node) => node.textContent), "consolidate");
    await page.click('.review-rating-button[data-rating="good"]');
    await page.waitForFunction(() => document.body.textContent.includes("Review session complete."));
    assert.equal(reviewGradeBody.rating, "good");
    const android = await browser.newPage();
    await android.setViewport({ width: 320, height: 780 });
    await android.setUserAgent({ userAgent: "Mozilla/5.0 (Linux; Android 16) Mobile ClearWriteAndroid/1" });
    await android.setRequestInterception(true);
    android.on("request", request => {
      const url = new URL(request.url());
      if (url.origin !== "http://127.0.0.1:4173") return request.abort();
      if (url.pathname === "/" || url.pathname.startsWith("/assets/")) return request.continue();
      return request.respond({ status: 200, contentType: "application/json", body: "{}" });
    });
    await android.goto("http://127.0.0.1:4173/#grammar", { waitUntil: "domcontentloaded", timeout: 10000 });
    const androidWriting = ".android-dock a[href='#grammar']";
    const androidExpress = ".android-dock a[href='#translation']";
    await android.waitForSelector(`${androidWriting}[aria-current]`);
    await android.click(androidExpress);
    await android.waitForSelector(`${androidExpress}[aria-current]`);
    assert.equal(await android.$eval("h1", node => node.textContent), "Express");
    assert.equal(await android.$(".android-section-tabs"), null);
    assert.ok(await android.$$eval(".android-dock a", links =>
      links.length === 6 && links.every(link => link.getBoundingClientRect().width >= 44)));
    console.log("web smoke ok");
  } finally {
    await browser.close();
  }
} finally {
  await server.httpServer.close();
}
