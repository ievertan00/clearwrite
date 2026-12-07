import assert from "node:assert/strict";
import puppeteer from "puppeteer";
import { createServer } from "vite";
import fs from "node:fs";
import path from "node:path";

// Fixture APIs only: no provider calls or writes to the user's notes.
const server = await createServer({ configFile: "apps/web/vite.config.ts", server: { host: "127.0.0.1", port: 0 } });
await server.listen();
let browser;
try {
  browser = await puppeteer.launch({ headless: true, ...(process.env.PUPPETEER_EXECUTABLE_PATH ? { executablePath: process.env.PUPPETEER_EXECUTABLE_PATH } : {}), args: ["--no-sandbox"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  const metadata = { title: "现在完成时：since 和 for", category: "Grammar", tags: ["present-perfect", "since-for"], metadataSource: "ai" };
  const content = `---\ntitle: ${JSON.stringify(metadata.title)}\ntags: ${JSON.stringify(metadata.tags)}\ncategory: "Grammar"\nmetadataSource: "ai"\n---\n\nUse since for a starting point.`;
  const practiceNote = `**Date**: 2026-12-04 10:53

## Practice feedback

Chinese prompt: 由于我还没收到数据，目前无法完成报告。
My translation: I can't finish the report because that I haven't received the data yet.
Suggested revision: I can't finish the report because I haven't received the data yet.
Reference translation: Because I haven't received the data yet, I can't finish the report.
Feedback: because 后面直接接从句。
What worked: 时态使用正确。
整体句意清晰。
What to improve: 删除多余的 that。

## Previous discussion

Question: 连词有哪些？
Answer: ## 直接回答

英语中的连词可以连接单词和句子。

## Follow-up question

什么时候可以用 that？

## Answer

Use that to introduce a content clause.`;
  const notes = [
    { id: "truncated-filename.md", modifiedAt: "2026-10-26T01:00:00Z", bytes: content.length, content, ...metadata },
    { id: "because 的用法.md", modifiedAt: "2026-10-25T01:00:00Z", bytes: practiceNote.length, content: practiceNote },
  ];
  let saved;
  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const url = new URL(request.url());
    const json = (body) => request.respond({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    if (url.pathname === "/ask/notes") return json({ directory: "Fixture notes", notes });
    if (url.pathname === "/ask") return json({ data: { ...metadata, answer: "Use since for a starting point.", related: [] } });
    if (url.pathname === "/ask/save") { saved = JSON.parse(request.postData()); return json({ saved: true, metadata, vaultFile: notes[0].id }); }
    if (["/runtime", "/status-message", "/settings/llm"].includes(url.pathname)) return json({});
    await request.continue();
  });
  await page.setViewport({ width: 1440, height: 1000 });
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`;
  const output = path.join(process.cwd(), ".cache", "ask-metadata");
  fs.mkdirSync(output, { recursive: true });
  await page.goto(`${origin}/#ask?view=notes`, { waitUntil: "networkidle0" });
  await page.waitForSelector(".ask-note-link");
  assert.equal(await page.$$eval(".ask-note-link", (els) => els.length), 2);
  await page.click('.ask-note-link[data-note-id="because 的用法.md"]');
  await page.waitForSelector("#ask-note-reader[open] .md");
  assert.deepEqual(await page.$$eval("#ask-note-reader .md > p > strong", labels => labels.map(label => label.textContent)),
    ["Date", "Chinese prompt:", "My translation:", "Suggested revision:", "Reference translation:", "Feedback:", "What worked", "What to improve", "Question:", "Answer"]);
  assert.deepEqual(await page.$$eval("#ask-note-reader .md li", items => items.map(item => item.textContent)),
    ["时态使用正确。", "整体句意清晰。", "删除多余的 that。"]);
  assert.ok(await page.$$eval("#ask-note-reader .md h3", headings => headings.some(heading => heading.textContent === "直接回答")));
  for (const width of [1440, 390, 320]) {
    await page.setViewport({ width, height: 1000 });
    assert.ok(await page.$eval(".ask-note-card", el => el.scrollWidth <= el.clientWidth));
    assert.ok(await page.$eval(".ask-note-card", el =>
      Math.abs(el.querySelector("header").getBoundingClientRect().left - el.querySelector(".md").getBoundingClientRect().left) < 1));
    await page.screenshot({ path: path.join(output, `practice-note-${width}.png`) });
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector("#ask-note-reader[open]", { hidden: true });
  await page.setViewport({ width: 1440, height: 1000 });
  await page.locator(() => [...document.querySelectorAll(".ask-category-tabs button")]
    .find(button => button.textContent.trim().startsWith("Grammar"))).click();
  await page.locator(() => [...document.querySelectorAll(".ask-topic-filters button")]
    .find(button => button.textContent.trim().startsWith("since-for"))).click();
  assert.equal(await page.$$eval(".ask-note-link", (els) => els.length), 1);
  await page.click(".ask-note-link");
  assert.match(await page.$eval("#ask-note-reader", (el) => el.textContent), /truncated-filename/);
  assert.doesNotMatch(await page.$eval("#ask-note-reader .md", (el) => el.textContent), /metadataSource|tags:/);
  for (const width of [1440, 390, 320]) {
    await page.setViewport({ width, height: 1000 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: path.join(output, `notes-${width}.png`), fullPage: true });
  }
  await page.setViewport({ width: 1440, height: 1000 });
  await page.goto(`${origin}/#ask`, { waitUntil: "networkidle0" });
  await page.type(".ask-composer textarea", "When do I use since?");
  await page.click(".ask-composer button.primary");
  await page.waitForSelector(".ask-answer");
  await page.click(".ask-save-menu summary");
  await page.click(".ask-save-action button");
  await page.waitForFunction(() => document.querySelector(".ask-save-menu summary")?.textContent.includes("Saved to notes"));
  assert.deepEqual(saved.messages[0].tags, metadata.tags);
  assert.equal(saved.messages[0].category, "Grammar");
  assert.deepEqual(errors, []);
  console.log("Ask metadata browser smoke passed: filters, legacy notes, reader, save payload, 1440/390/320.");
} finally {
  await browser?.close();
  await server.close();
}
