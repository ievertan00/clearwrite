import test from "node:test";
import assert from "node:assert/strict";
import Database from "better-sqlite3";
import path from "node:path";
import { runMigrations } from "../lib/db/migrations.mjs";
import { selectPracticeQuestions, decodePracticeQuestion } from "../lib/features/practice/question-bank.mjs";
import { registerPracticeRoutes } from "../lib/server/routes/practice.mjs";
import { practiceQuestionId } from "../lib/features/practice/question-ids.mjs";
import { evaluatePracticeAnswer } from "../lib/application/practice-evaluation.mjs";
import { dispatch } from "../lib/server/router.mjs";
import { matchesHandbookTarget } from "../lib/features/practice/handbook-targets.mjs";

const db = new Database(":memory:");
test.after(() => db.close());
await runMigrations(db, path.join(import.meta.dirname, "..", "migrations"));
const attempts = [];
let llmCalls = 0;
let lastInput;
let lastSystemPrompt;
let providerFails = false;
let classification;
registerPracticeRoutes({
  selectQuestions: filters => selectPracticeQuestions(db, filters),
  findQuestion: id => decodePracticeQuestion(db.prepare("SELECT *, 'sentence' AS kind FROM practice_questions WHERE id = ?").get(id)),
  getLLMManager: async () => {
    llmCalls++;
    if (providerFails) throw new Error("Provider unavailable");
    return { generateWithFallback: async (input, systemPrompt, options) => {
      lastInput = JSON.parse(input);
      lastSystemPrompt = systemPrompt;
      if (options.jsonSchema.properties.focusAreas) return JSON.stringify(classification);
      return JSON.stringify({ score: 74, verdict: "needs_work", corrected_answer: lastInput.reference_answer,
        reference_answer: "A replacement invented by the model.",
        feedback_zh: "检查时间和语气。", strengths_zh: ["意思清楚"], improvements_zh: ["检查时间标记"] });
    } };
  },
  persistPracticeAttempt: async attempt => { attempts.push(attempt); return attempts.length; },
  appendPracticeLog: async () => { throw new Error("Log unavailable"); },
});

async function request(url, body) {
  let status, payload;
  const req = { method: "POST", url, setTimeout() {}, on(event, cb) {
    if (event === "data") cb(JSON.stringify(body)); if (event === "end") cb();
  } };
  await dispatch(req, { setTimeout() {}, writeHead(value) { status = value; }, end(value) { payload = JSON.parse(value); } });
  return { status, body: payload };
}

test("bank selection needs no LLM or learner history and hides references", async () => {
  const before = llmCalls;
  const result = await request("/practice/generate", { count: 10, difficulty: "standard", style: "formal", context: "work-study" });
  assert.equal(result.status, 200); assert.ok(result.body.data.questions.length > 0); assert.ok(result.body.data.questions.length <= 10);
  assert.equal(result.body.data.requested_count, 10); assert.equal(llmCalls, before);
  for (const q of result.body.data.questions) {
    assert.equal(q.kind, "sentence"); assert.equal(q.style, "formal"); assert.equal(q.context, "work");
    assert.equal(q.reference_answer, undefined);
    assert.equal(q.alternative_note, undefined);
    assert.equal(q.hints_json, undefined);
    assert.equal(q.served_count, undefined);
    assert.ok(q.practice_fields.grammar_point.length);
    assert.equal(q.practice_fields._legacy, undefined);
    assert.ok(q.hints.complete);
    assert.deepEqual(q.metadata, decodePracticeQuestion(db.prepare("SELECT * FROM practice_questions WHERE id = ?").get(q.id)).metadata);
  }
});

test("hint usage and language categories survive evaluation without imposing reference wording", async () => {
  const question = { id: practiceQuestionId("language-g08.5-3") };
  const result = await request("/practice/evaluate", { question, answer: "I remembered that I had locked the door, but checked anyway.", hints_used: 2 });
  assert.equal(result.status, 200);
  assert.equal(attempts.at(-1).feedback.hints_used, 2);
  assert.equal(attempts.at(-1).feedback.focus_id, undefined);
  assert.equal(lastInput.language_categories.situation, "daily-life");
  assert.equal(lastInput.alternative_guidance, undefined);
  assert.match(lastSystemPrompt, /accepting equivalent translations/);
  const before = llmCalls;
  for (const hints_used of [-1, 4, 1.5, "2"]) assert.equal((await request("/practice/evaluate", { question, answer: "Hello", hints_used })).status, 400);
  assert.equal(llmCalls, before);
});

test("a natural-language issue retrieves bank questions by the inferred topics", async () => {
  const description = "I keep leaving out a and the";
  const before = llmCalls;
  classification = { focusAreas: ["articles"] };
  const result = await request("/practice/generate", { focusDescription: description, count: 10 });
  assert.equal(result.status, 200);
  assert.equal(llmCalls, before + 1);
  assert.deepEqual(lastInput, { description });
  assert.deepEqual(result.body.data.inferredFocusAreas, ["articles"]);
  assert.deepEqual(result.body.data.focusAreas, ["articles"]);
  assert.equal(result.body.data.focusDescription, undefined);
  assert.ok(result.body.data.questions.length > 0 && result.body.data.questions.length < 10);
  assert.ok(result.body.data.questions.every((q) => matchesHandbookTarget(q, "Articles")));

  const combined = await request("/practice/generate", { focusDescription: description, focusAreas: ["verb-tense"] });
  assert.deepEqual(combined.body.data.focusAreas, ["verb-tense", "articles"]);
});

test("unclear or invalid classifications leave the bank untouched", async () => {
  const countServed = () => db.prepare("SELECT sum(served_count) AS total FROM practice_questions").get().total;
  const before = countServed();
  classification = { focusAreas: [] };
  const unclear = await request("/practice/generate", { focusDescription: "English", focusAreas: ["articles"] });
  assert.equal(unclear.status, 422);
  assert.equal(unclear.body.error.code, "PRACTICE_FOCUS_UNRECOGNIZED");
  classification = { focusAreas: ["invented"] };
  assert.equal((await request("/practice/generate", { focusDescription: "English" })).status, 502);
  const callsBeforeInvalidInput = llmCalls;
  for (const focusDescription of [null, {}, "a".repeat(501)]) {
    assert.equal((await request("/practice/generate", { focusDescription })).status, 400);
  }
  assert.equal(llmCalls, callsBeforeInvalidInput);
  assert.equal(countServed(), before);
});

test("removed modes and invalid filters are rejected before provider access", async () => {
  for (const body of [{ mode: "word" }, { mode: "choice" }, { count: 11 }, { count: 1.5 }, { style: "invented" }, { context: "unknown" }, { difficulty: "hard" }]) {
    assert.equal((await request("/practice/generate", body)).status, 400);
  }
});

test("evaluation resolves bank content and records result and categories", async () => {
  const question = { id: practiceQuestionId("language-g01.4-2"), prompt_zh: "tampered", reference_answer: "tampered" };
  const result = await request("/practice/evaluate", { question, answer: "Please confirm meeting time." });
  assert.equal(result.status, 200); assert.equal(result.body.data.score, 74);
  const stored = db.prepare("SELECT * FROM practice_questions WHERE id = ?").get(question.id);
  assert.equal(lastInput.chinese_prompt, stored.prompt_zh);
  assert.equal(lastInput.reference_answer, stored.reference_answer);
  assert.equal(lastInput.style, decodePracticeQuestion(stored).style);
  assert.equal(result.body.data.reference_answer, stored.reference_answer);
  assert.equal(attempts.at(-1).referenceAnswer, stored.reference_answer);
  assert.equal(attempts.at(-1).activityType, "practice-sentence");
  assert.equal(attempts.at(-1).contextLabel, "work");
  assert.equal(attempts.at(-1).feedback.question_id, question.id);
  assert.equal(attempts.at(-1).feedback.difficulty, stored.difficulty);
  assert.equal(result.body.persistence.saved, false);
});

test("missing answers and unknown IDs never reach the LLM", async () => {
  const before = llmCalls;
  for (const body of [{ question: { id: "unknown" }, answer: "Hi" }, { question: { id: practiceQuestionId("language-g01.4-2") }, answer: "  " }, { question: { kind: "choice" }, answer: "A" }]) {
    assert.equal((await request("/practice/evaluate", body)).status, 400);
  }
  assert.equal(llmCalls, before);
});

test("provider errors leave attempts untouched and selection remains available", async () => {
  providerFails = true;
  const before = attempts.length;
  const result = await request("/practice/evaluate", { question: { id: practiceQuestionId("language-g01.4-2") }, answer: "Hello" });
  assert.equal(result.status, 500); assert.equal(attempts.length, before);
  assert.equal((await request("/practice/generate", { count: 3 })).status, 200);
  providerFails = false;
});

test("native seed evaluation uses canonical learning targets without legacy annotations", async () => {
  const result = await request("/practice/evaluate", {
    question: { id: practiceQuestionId("native-027-mixed-conditional-01"), practice_fields: { grammar_point: ["tampered"] } },
    answer: "If I hadn't drunk so much coffee last night, I wouldn't be so tired now.", hints_used: 1,
  });
  assert.equal(result.status, 200);
  assert.deepEqual(lastInput.practice_fields.grammar_point, ["Past condition with present result"]);
  assert.deepEqual(lastInput.practice_fields.mood, ["counterfactual"]);
  assert.equal(lastInput.practice_fields._legacy, undefined);
  assert.equal(attempts.at(-1).targetPattern, "Past condition with present result");
  assert.equal(attempts.at(-1).feedback.hints_used, 1);
});


const submission = { id: "practice-test", answer: "  I bought a book.  " };
const question = {
  id: submission.id,
  prompt_zh: "我买了一本书。",
  reference_answer: "I bought a book.",
};

function dependencies() {
  return {
    findQuestion: async () => question,
    getLLMManager: async () => ({
      generateWithFallback: async () => JSON.stringify({
        score: 100, verdict: "correct", corrected_answer: question.reference_answer,
      }),
    }),
  };
}

test("provider failure prevents both attempt and log writes", async () => {
  const failure = new Error("Provider unavailable");
  await assert.rejects(evaluatePracticeAnswer(submission, {
    ...dependencies(),
    getLLMManager: async () => { throw failure; },
    persistPracticeAttempt: () => assert.fail("Unexpected attempt write"),
    appendPracticeLog: () => assert.fail("Unexpected log write"),
  }), failure);
});

test("attempt write failure prevents the practice log from running", async () => {
  const failure = new Error("Database unavailable");
  const appendPracticeLog = test.mock.fn();
  await assert.rejects(evaluatePracticeAnswer(submission, {
    ...dependencies(),
    persistPracticeAttempt: async () => { throw failure; },
    appendPracticeLog,
  }), failure);
  assert.equal(appendPracticeLog.mock.callCount(), 0);
});

test("a log failure preserves the evaluation and the persisted attempt", async () => {
  const savedAttempts = [];
  const result = await evaluatePracticeAnswer(submission, {
    ...dependencies(),
    persistPracticeAttempt: async (attempt) => { savedAttempts.push(attempt); },
    appendPracticeLog: async () => { throw new Error("Log unavailable"); },
  });
  assert.equal(result.data.score, 100);
  assert.equal(result.persistence.saved, false);
  assert.match(result.persistence.warning, /Practice Log/);
  assert.equal(savedAttempts.length, 1);
  assert.equal(savedAttempts[0].learnerAnswer, "I bought a book.");
});
