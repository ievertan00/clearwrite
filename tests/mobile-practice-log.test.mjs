import test from "node:test";
import assert from "node:assert/strict";
import { parsePracticeLogEntries, practiceEntryMarkdown, readPracticeLogResponse } from "../lib/contracts/practice-log.mts";
import { startMarkdownExport, MAX_MARKDOWN_BYTES } from "../apps/mobile/src/markdown-export.mts";

const markdown = ["# Learning log", "## Practice — 2026-12-01T10:00:00+08:00", "- Mode: practice-sentence", "- Question: private-question-id", "- Prompt: 练习", "- Your answer: First line", "Second line", "- corrected_answer: Legacy correction", "- Correct answer: Revised answer", "- Reference answer: Reference", "- Score: 88", "- Feedback: Try again", "- A useful detail", "- strengths_zh: Good structure", "- Improvements: Improve tense", "- internal_field: hidden-value", "## Other material", "- Your answer: Not a practice entry", "## Practice — unknown", "- Your answer: An answer", "- Score: 101"].join("\r\n");

test("practice entries preserve answers and multiline feedback without exposing internal fields", () => {
  const entries = parsePracticeLogEntries(markdown);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].score, 88);
  assert.equal(entries[0].fields.answer, "First line\nSecond line");
  assert.equal(entries[0].fields.corrected, "Revised answer");
  assert.equal(entries[0].fields.feedback, "Try again\n- A useful detail");
  assert.equal(entries[0].fields.strengths, "Good structure");
  assert.equal(entries[1].score, null);
  const shared = practiceEntryMarkdown(entries[0]);
  assert.match(shared, /Revised answer/);
  assert.doesNotMatch(shared, /private-question-id|hidden-value|Legacy correction/);
  assert.doesNotMatch(practiceEntryMarkdown(entries[1]), /Score: 101/);
});

test("practice entries accept the log writer's middle-dot heading", () => {
  const entries = parsePracticeLogEntries(["## Practice · 2026-12-01T10:00:00+08:00", "- Prompt: 练习", "- Your answer: A synthetic answer"].join("\n"));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].fields.prompt, "练习");
  assert.equal(entries[0].fields.answer, "A synthetic answer");
});

test("practice log API distinguishes invalid response from a genuine empty log", () => {
  assert.deepEqual(readPracticeLogResponse({ count: 0, markdown: "" }), { count: 0, markdown: "" });
  for (const bad of [null, {}, { count: -1, markdown: "" }, { count: 1 }, { count: "1", markdown: "" }]) assert.throws(() => readPracticeLogResponse(bad));
  assert.deepEqual(parsePracticeLogEntries("# Empty log"), []);
});

test("Android exports use the native picker and never fall back to an unsupported WebView download", () => {
  const calls = [];
  const download = (...args) => calls.push(["download", ...args]);
  const bridge = { saveMarkdown: (...args) => { calls.push(["native", ...args]); return true; } };
  assert.equal(startMarkdownExport("clearwrite-log.md", markdown, bridge, download), "native-pending");
  assert.deepEqual(calls, [["native", "clearwrite-log.md", markdown]]);
  assert.equal(startMarkdownExport("clearwrite-log.md", markdown, {}, download), "unavailable");
  assert.equal(startMarkdownExport("clearwrite-log.md", markdown, { saveMarkdown: () => false }, download), "rejected");
  assert.equal(calls.length, 1);
  assert.equal(startMarkdownExport("clearwrite-log.md", markdown, undefined, download), "download-started");
  assert.deepEqual(calls.at(-1), ["download", "clearwrite-log.md", markdown]);
});

test("invalid filename, empty and oversized export requests are rejected before calling the bridge", () => {
  const bridge = { saveMarkdown: () => assert.fail("invalid export dispatched") };
  const download = () => assert.fail("invalid export downloaded");
  for (const [filename, content] of [["../record.md", markdown], ["record.html", markdown], ["record.md", ""], ["record.md", "a".repeat(MAX_MARKDOWN_BYTES + 1)]]) {
    assert.equal(startMarkdownExport(filename, content, bridge, download), "rejected");
  }
});
