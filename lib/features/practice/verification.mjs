import { createHash } from "node:crypto";
import { PRACTICE_CONTENT_COLUMNS, practiceContent } from "./canonical-bank.mjs";
import { isStandardPracticeQuestionId } from "./question-ids.mjs";

const contexts = new Set(["home", "dining", "shopping", "entertainment", "social", "health", "work", "transit", "travel", "services"]);
const difficulties = new Set(["easy", "standard", "challenge"]);
const hintKeys = new Set(["simple", "intermediate", "complete"]);
// Existing live content is authoritative. This exact known legacy array is
// tracked instead of being silently normalized. No new malformed values pass.
const knownMetadataException = {
  id: "practice-202611-0117", field: "learning_goal",
  sha256: "1d8fc6ceb1f94c6326d6d5483d258fcb2e179e9869325b245d105c2219bf69fd",
};

export const contentHash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const nonblank = value => typeof value === "string" && Boolean(value.trim());

export function validatePracticeSnapshot(snapshot) {
  if (snapshot?.version !== 1 || !Array.isArray(snapshot.questions) || !snapshot.questions.length) throw new Error("Invalid Practice export format");
  if (contentHash(snapshot.questions) !== snapshot.content_sha256) throw new Error("Practice export content hash mismatch. Use the explicit export command after reviewing live changes.");
  const ids = new Set(), prompts = new Set(), exceptions = [];
  let previous = "";
  for (const row of snapshot.questions) {
    const fail = field => { throw new Error(`Invalid Practice export row ${typeof row?.id === "string" ? row.id : "(unknown)"}/${field}`); };
    if (!isObject(row) || Object.keys(row).length !== PRACTICE_CONTENT_COLUMNS.length || PRACTICE_CONTENT_COLUMNS.some(key => !Object.hasOwn(row, key))) fail("columns");
    if (!isStandardPracticeQuestionId(row.id) || ids.has(row.id) || row.id <= previous) fail("id/order");
    if (!nonblank(row.prompt_zh) || prompts.has(row.prompt_zh)) fail("prompt_zh");
    if (!nonblank(row.reference_answer)) fail("reference_answer");
    if (!difficulties.has(row.difficulty)) fail("difficulty");
    if (!contexts.has(row.context)) fail("context");
    if (!nonblank(row.generated_by)) fail("generated_by");
    if (![0, 1].includes(row.active)) fail("active");
    let fields, hints;
    try { fields = JSON.parse(row.practice_fields_json); hints = JSON.parse(row.hint_json); } catch { fail("json"); }
    if (!isObject(fields) || Object.hasOwn(fields, "_legacy")) fail("practice_fields_json");
    for (const [key, values] of Object.entries(fields)) {
      if (Array.isArray(values) && values.length && values.every(nonblank)) continue;
      if (row.id === knownMetadataException.id && key === knownMetadataException.field && contentHash(values) === knownMetadataException.sha256) {
        exceptions.push(`${row.id}/${key}`);
      } else fail(`practice_fields_json.${key}`);
    }
    if (!isObject(hints) || Object.entries(hints).some(([key, value]) => !hintKeys.has(key) || typeof value !== "string")) fail("hint_json");
    ids.add(row.id); prompts.add(row.prompt_zh); previous = row.id;
  }
  return { questions: ids.size, metadataExceptions: exceptions };
}

// Compare only content/activation; usage counters remain private live state.
// Report identifiers and field names, not the actual learner content.
export function comparePracticeRows(actual, expected) {
  const expectedById = new Map(expected.map(row => [row.id, practiceContent(row)]));
  const seen = new Set(), differences = [];
  for (const row of actual) {
    if (seen.has(row.id)) { differences.push({ id: row.id, field: "duplicate" }); continue; }
    seen.add(row.id);
    const baseline = expectedById.get(row.id);
    if (!baseline) { differences.push({ id: row.id, field: "unexpected" }); continue; }
    for (const field of PRACTICE_CONTENT_COLUMNS) if (row[field] !== baseline[field]) differences.push({ id: row.id, field });
  }
  for (const id of expectedById.keys()) if (!seen.has(id)) differences.push({ id, field: "missing" });
  return differences;
}

export function assertPracticeRowsMatch(actual, expected, label) {
  const differences = comparePracticeRows(actual, expected);
  if (differences.length) throw new Error(`${label}: ${differences.length} content difference(s): ${differences.slice(0, 12).map(({ id, field }) => `${id}/${field}`).join(", ")}. Review the authoritative database; no content was changed.`);
}
