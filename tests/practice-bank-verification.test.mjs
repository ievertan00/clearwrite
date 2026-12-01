import test from "node:test";
import assert from "node:assert/strict";
import { PRACTICE_SNAPSHOT } from "../lib/features/practice/canonical-bank.mjs";
import { validatePracticeSnapshot, comparePracticeRows, assertPracticeRowsMatch, contentHash } from "../lib/features/practice/verification.mjs";

function fixture() {
  const questions = [{ id: "practice-202612-0001", prompt_zh: "synthetic prompt", reference_answer: "Synthetic answer.", difficulty: "standard", context: "work", practice_fields_json: '{"grammar_point":["example"]}', hint_json: '{"simple":"example"}', generated_by: "fixture", active: 1 }];
  return { version: 1, questions, content_sha256: contentHash(questions) };
}
function rehash(snapshot) { snapshot.content_sha256 = contentHash(snapshot.questions); return snapshot; }

test("published Practice export has a valid checksum, structure and only the known exception", () => {
  const report = validatePracticeSnapshot(PRACTICE_SNAPSHOT);
  assert.equal(report.questions, PRACTICE_SNAPSHOT.questions.length);
  assert.ok(report.metadataExceptions.every(value => value === "practice-202611-0117/learning_goal"));
});

test("edited content without a fresh checksum fails export verification", () => {
  const snapshot = fixture(); snapshot.questions[0].reference_answer = "Changed.";
  assert.throws(() => validatePracticeSnapshot(snapshot), /hash mismatch/);
});

test("recomputed checksum cannot hide structural or identity errors", () => {
  for (const [field, value] of [["id", "legacy-id"], ["context", "work-study"], ["active", 2], ["practice_fields_json", '{"learning_goal":[{}]}'], ["hint_json", '{"unsupported":"hint"}']]) {
    const snapshot = fixture(); snapshot.questions[0][field] = value;
    assert.throws(() => validatePracticeSnapshot(rehash(snapshot)), /Invalid Practice export row/);
  }
  const duplicate = fixture(); duplicate.questions.push({ ...duplicate.questions[0] });
  assert.throws(() => validatePracticeSnapshot(rehash(duplicate)), /id\/order/);
});

test("authority comparison detects missing, extra and altered content while ignoring served counters", () => {
  const expected = fixture().questions;
  assert.deepEqual(comparePracticeRows([{ ...expected[0], served_count: 43 }], expected), []);
  assert.deepEqual(comparePracticeRows([{ ...expected[0], reference_answer: "different" }], expected), [{ id: expected[0].id, field: "reference_answer" }]);
  assert.deepEqual(comparePracticeRows([], expected), [{ id: expected[0].id, field: "missing" }]);
  assert.deepEqual(comparePracticeRows([...expected, { ...expected[0], id: "practice-202612-0002" }], expected), [{ id: "practice-202612-0002", field: "unexpected" }]);
  assert.throws(() => assertPracticeRowsMatch([{ ...expected[0], reference_answer: "private diagnostic text" }], expected, "Authority"), error => /reference_answer/.test(error.message) && !error.message.includes("private diagnostic text"));
});
