import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDiagnosisExplanation, splitQuotedText } from "../apps/web/src/lib/diagnosis-display.ts";

test("Why splits the model's Original -> Correction template into readable parts", () => {
  const parsed = parseDiagnosisExplanation(
    "Original: 'discussed about' -> Correction: 'discussed'. Explanation: 动词 discuss 是及物动词，后面直接接宾语，不需要加介词 about。",
  );
  assert.deepEqual(parsed, {
    before: "discussed about",
    after: "discussed",
    note: "动词 discuss 是及物动词，后面直接接宾语，不需要加介词 about。",
    optional: false,
  });
});

test("Why accepts Chinese labels, full-width arrows and alternative severity wording", () => {
  const parsed = parseDiagnosisExplanation(
    "原句：“there still have” → 改为：“there are”。说明：在 there be 句型中，be 动词根据后面的主语 details 选择复数形式 are。",
  );
  assert.equal(parsed.before, "there still have");
  assert.equal(parsed.after, "there are");
  assert.match(parsed.note, /details/);
});

test("Why turns an optional prefix into a label without dropping the sentence", () => {
  const parsed = parseDiagnosisExplanation("Optional: use a shorter phrase.");
  assert.equal(parsed.optional, true);
  assert.equal(parsed.note, "use a shorter phrase.");
  assert.equal(parsed.before, null);
});

test("Why strips a bare Explanation prefix", () => {
  assert.equal(parseDiagnosisExplanation("Explanation: 这里用动名词更自然。").note, "这里用动名词更自然。");
});

test("Why keeps ordinary feedback verbatim", () => {
  const text = "Replace 'suggested him to join' with 'suggested that he join': suggest takes a that-clause here.";
  assert.deepEqual(parseDiagnosisExplanation(text), { before: null, after: null, note: text, optional: false });
});

test("Why quote styling never changes the rendered text", () => {
  const text = "通常用 'several times'，不需要加 for。";
  const parts = splitQuotedText(text);
  assert.equal(parts.map(part => part.value).join(""), text);
  assert.equal(parts.filter(part => part.quote).length, 1);
});

test("Why highlights complete examples that contain contractions", () => {
  const original = "'I think we can't finish'";
  const refined = "'I don't think we'll be able to finish'";
  const explanation = " is grammatically correct but slightly less direct than ";
  assert.deepEqual(splitQuotedText(original + explanation + refined), [
    { value: original, quote: true },
    { value: explanation, quote: false },
    { value: refined, quote: true },
  ]);
});

test("Why handles straight and curly quotes next to Chinese prose", () => {
  assert.deepEqual(splitQuotedText("这里用'can't finish'，也可以写成‘we won’t finish’。"), [
    { value: "这里用", quote: false },
    { value: "'can't finish'", quote: true },
    { value: "，也可以写成", quote: false },
    { value: "‘we won’t finish’", quote: true },
    { value: "。", quote: false },
  ]);
  const unquoted = "I can't say we'll finish.";
  assert.deepEqual(splitQuotedText(unquoted), [{ value: unquoted, quote: false }]);
});
