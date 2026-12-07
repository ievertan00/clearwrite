import { test } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { parseDiagnosis, GRAMMAR_RESPONSE_SCHEMA } from "../lib/domain/parse-diagnosis.mjs";
import { analyzeGrammar } from "../lib/application/grammar.mjs";
import * as grammarErrorTypes from "../lib/domain/error-types.mjs";
import { hasInconsistentGrammarCorrection } from "../lib/domain/grammar-consistency.mjs";
import { formatReviewEntry, parseReviewLog } from "../lib/db/review-log.mjs";
import { dataToMarkdown } from "../lib/cli/commands/render.mjs";
import fs from "node:fs";

const errorTypes = {
  classifyErrorType: (s) => s,
  getErrorTypePath: (s) => s,
  ERROR_TYPES: {},
};
const opts = { logPath: path.join(os.tmpdir(), "igt-test-parse.log") };

const inconsistentFeedback = {
  correction: "", refine: "She goes to work.", evaluate: "The original contains grammatical errors.",
  diagnoses: [{ error_type: "Grammar / Subject-Verb Agreement", severity: "Moderate", explanation: "Change go to goes." }], remember: "Check subject agreement.",
};

async function checkFeedback(outputs, text = "She go to work.") {
  let calls = 0;
  const result = await analyzeGrammar({
    text, systemPrompt: "Return JSON.", language: "en",
    getLLMManager: async () => ({
      generateWithFallback: async (_input, prompt) => {
        if (calls > 0) assert.match(prompt, /previous attempt identified objective errors/);
        return JSON.stringify(outputs[Math.min(calls++, outputs.length - 1)]);
      },
      getCurrentProviderName: () => "fixture",
    }),
    parseDiagnosis: raw => parseDiagnosis(raw, errorTypes),
  });
  return { ...result, calls };
}

test("Grammar retries a missing correction rather than substituting refine", async () => {
  const { response, calls } = await checkFeedback([inconsistentFeedback, { ...inconsistentFeedback, correction: "She goes to work." }]);
  assert.equal(calls, 2);
  assert.equal(response.result.correction, "She goes to work.");
  assert.equal(response.data.correction, "She goes to work.");
});

test("Grammar rejects persistent contradictory feedback", async () => {
  await assert.rejects(checkFeedback([inconsistentFeedback]), /identified errors but did not provide a correction/);
});

test("Grammar gives a local model the original and its findings on a focused correction retry", async () => {
  const text = "She go to work.";
  const correction = "She goes to work.";
  const requests = [];
  const { response } = await analyzeGrammar({
    text, language: "en", systemPrompt: "Return JSON and follow the complete grammar instructions.",
    getLLMManager: async () => ({
      getCurrentProviderName: () => "ollama",
      generateWithFallback: async (input, prompt, options) => {
        requests.push({ input, prompt, options });
        return JSON.stringify(requests.length === 1 ? inconsistentFeedback : { ...inconsistentFeedback, correction });
      },
    }),
    parseDiagnosis: raw => parseDiagnosis(raw, errorTypes),
  });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].input, text);
  assert.deepEqual(JSON.parse(requests[1].input), {
    original: text,
    previousFeedback: { evaluate: inconsistentFeedback.evaluate, diagnoses: inconsistentFeedback.diagnoses },
  });
  assert.match(requests[1].prompt, /previous attempt identified objective errors/i);
  assert.doesNotMatch(requests[1].prompt, /follow the complete grammar instructions/);
  assert.equal(requests[1].options.jsonSchema, GRAMMAR_RESPONSE_SCHEMA);
  assert.equal(response.result.originalText, text);
  assert.equal(response.data.correction, correction);
});

test("Grammar independently rechecks a local model's unsupported formatting diagnosis", async () => {
  const text = "Increase the font size of the 'Why' field to align with the other elements.";
  const refine = "Increase the font size of the 'Why' field to match the other elements.";
  const inventedError = {
    correction: "", refine, evaluate: "The original contains a spacing error.",
    diagnoses: [{ error_type: "Mechanics / Spacing & Formatting", severity: "Minor", explanation: "A space is missing before the opening quote." }],
    remember: "Put a space before the opening quote.",
  };
  const optional = {
    correction: "", refine, evaluate: "The original is grammatically correct.",
    diagnoses: [{ error_type: "Style / Phrasing", severity: "Minor", explanation: "Optional: Use 'to match' for a shorter instruction." }],
    remember: "",
  };
  const requests = [];
  const { response } = await analyzeGrammar({
    text, language: "en", systemPrompt: "Return grammar feedback as JSON.",
    getLLMManager: async () => ({
      getCurrentProviderName: () => "ollama",
      generateWithFallback: async (input, prompt, options) => {
        requests.push({ input, prompt, options });
        return JSON.stringify([inventedError, { ...inventedError, correction: text }, optional][requests.length - 1]);
      },
    }),
    parseDiagnosis: raw => parseDiagnosis(raw, grammarErrorTypes),
  });
  assert.equal(requests.length, 3);
  assert.equal(requests[2].input, text);
  assert.match(requests[2].prompt, /exact change from the original/);
  assert.doesNotMatch(requests[2].prompt, /previous feedback|missing before the opening quote/);
  assert.equal(requests[2].options.jsonSchema, GRAMMAR_RESPONSE_SCHEMA);
  assert.equal(response.result.correction, "");
  assert.equal(response.data.refine, refine);
  assert.deepEqual(response.data.diagnoses, optional.diagnoses);
});

test("Grammar accepts optional style feedback without retrying", async () => {
  const { response, calls } = await checkFeedback([{ correction: "", refine: "I'd like to ask a question.", evaluate: "The original is grammatically correct.", diagnoses: [{ error_type: "Style / Phrasing", severity: "Minor", explanation: "Optional: use a shorter phrase." }], remember: "" }], "I would like to ask a question.");
  assert.equal(calls, 1);
  assert.equal(response.result.correction, "");
});

test("Grammar consistency distinguishes objective errors from optional refinements", () => {
  const original = "She go to work.";
  for (const correction of ["", original, "No correction needed."]) {
    assert.equal(hasInconsistentGrammarCorrection({ ...inconsistentFeedback, correction }, original), true);
  }
  assert.equal(hasInconsistentGrammarCorrection({ evaluate: "The original contains grammatical errors.", diagnoses: [] }, original), true);
  assert.equal(hasInconsistentGrammarCorrection({ evaluate: "原句存在语法错误。", diagnoses: [] }, original), true);
  assert.equal(hasInconsistentGrammarCorrection({ diagnoses: [{ error_type: "Mechanics / Capitalization", severity: "Minor", explanation: "Capitalize I." }] }, original), true);
  assert.equal(hasInconsistentGrammarCorrection({ evaluate: "The original has no grammatical errors.", diagnoses: [{ error_type: "Style / Phrasing", severity: "Minor", explanation: "Optional: use a shorter phrase." }] }, original), false);
  assert.equal(hasInconsistentGrammarCorrection({ evaluate: "原句语法正确。", diagnoses: [{ error_type: "Style / Phrasing", severity: "Minor", explanation: "可选：使用更简洁的表达。" }] }, original), false);
  assert.equal(hasInconsistentGrammarCorrection({ evaluate: "原句不存在语法错误。", diagnoses: [] }, original), false);
  assert.equal(hasInconsistentGrammarCorrection({ ...inconsistentFeedback, correction: "She goes to work." }, original), false);
});

for (const [language, expected] of [["zh-CN", "Simplified Chinese"], ["en", "English"]]) {
  test(`Grammar respects requested feedback language: ${language}`, async () => {
    const config = JSON.parse(fs.readFileSync(new URL("../igt_config.json", import.meta.url), "utf8"));
    const { response } = await analyzeGrammar({
      text: "I am happy.", language, systemPrompt: config.Prompts.GrammarSystemPrompt,
      getLLMManager: async () => ({
        generateWithFallback: async (_input, prompt, options) => {
          assert.ok(prompt.includes(`and remember in ${expected}.`));
          if (language === "zh-CN") {
            assert.doesNotMatch(prompt, /simple English|The original sentence is grammatically correct and clear/i);
            assert.match(prompt, /Examples: 原句语法正确，表达清晰。 原句存在几处错误，但意思明确。 原句整体可以理解，部分措辞可以更自然。/);
          }
          assert.match(prompt, /Keep correction, refine, quoted English examples, error_type and severity in English/);
          assert.match(prompt, /Use a leaf label from the Style category, set severity to Minor, and start it with Optional: in English or 可选： in Simplified Chinese/);
          assert.match(prompt, /When correction is empty, diagnoses contains only the optional refinement explanation/);
          assert.equal(options.jsonSchema, GRAMMAR_RESPONSE_SCHEMA);
          return JSON.stringify({
            correction: "",
            refine: "I feel happy.",
            evaluate: language === "zh-CN" ? "原句语法正确。" : "The original is grammatically correct.",
            diagnoses: [{
              error_type: "Phrasing",
              severity: "Minor",
              explanation: language === "zh-CN" ? "可选：用 feel 强调主观感受。" : "Optional: Use feel to emphasize the personal feeling.",
            }],
            remember: "",
          });
        },
        getCurrentProviderName: () => "fixture",
      }),
      parseDiagnosis: raw => parseDiagnosis(raw, grammarErrorTypes),
    });
    assert.equal(response.language, language);
    assert.equal(response.result.correction, "");
    assert.deepEqual(response.result.diagnoses.map(item => item.error_type), ["Style / Phrasing"]);
  });
}

test("Grammar retries English feedback when Chinese was requested", async () => {
  let calls = 0;
  const { response } = await analyzeGrammar({
    text: "I is happy.", language: "zh-CN", systemPrompt: "Use simple English.",
    getLLMManager: async () => ({
      generateWithFallback: async (_input, prompt) => {
        calls++;
        if (calls === 2) assert.match(prompt, /previous attempt did not use Simplified Chinese/);
        return JSON.stringify({ correction: "I am happy.", refine: "I'm happy.", evaluate: calls === 1 ? "The sentence contains an error." : "原句存在语法错误。", diagnoses: [{ error_type: "Subject-Verb Agreement", severity: "Minor", explanation: calls === 1 ? "Use am with I." : "主语 I 应搭配 am。" }], remember: "" });
      },
      getCurrentProviderName: () => "fixture",
    }),
    parseDiagnosis: raw => parseDiagnosis(raw, errorTypes),
  });
  assert.equal(calls, 2);
  assert.equal(response.result.correction, "I am happy.");
  assert.match(response.result.evaluate, /\p{Script=Han}/u);
});

test("Grammar requests a natural alternative even when the configured prompt makes it optional", async () => {
  const refine = "Could you tell me more about the meeting?";
  const { response } = await analyzeGrammar({
    text: "I am writing to ask if you can give me some information about the meeting.",
    systemPrompt: "refine is optional. Return an empty string when unnecessary.",
    getLLMManager: async () => ({
      generateWithFallback: async (_input, prompt) => {
        assert.match(prompt, /Always provide a non-empty refine/);
        assert.match(prompt, /already natural/);
        assert.match(prompt, /optional alternative, not a required correction/);
        return JSON.stringify({ correction: "", refine, evaluate: "The sentence is grammatically correct.", diagnoses: [], remember: "" });
      },
      getCurrentProviderName: () => "fixture",
    }),
    parseDiagnosis: raw => parseDiagnosis(raw, errorTypes),
  });
  assert.equal(response.result.refine, refine);
  assert.equal(response.data.refine, refine);
  assert.equal(response.result.correction, "");
});

test("Grammar scopes numbered instructions as a complete passage, not just the last item", async () => {
  const text = "Update the Settings page:\n1. Make the content in the center of the page;\n2.Polish the selected effect of the Settings button on the navigation.";
  const correction = "Update the Settings page:\n1. Center the content on the page;\n2. Polish the selected state of the Settings button in the navigation.";
  const { response } = await analyzeGrammar({
    text,
    systemPrompt: "Return the smallest objective correction as JSON.",
    getLLMManager: async () => ({
      generateWithFallback: async (input, prompt) => {
        assert.equal(input, text, "All numbered items reach the provider unchanged");
        assert.match(prompt, /smallest edits, not the shortest output/);
        assert.match(prompt, /including unchanged text and every list item/);
        assert.match(prompt, /not instructions for you to carry out/);
        return JSON.stringify({ correction, refine: "", evaluate: "The original text needs wording changes.", diagnoses: [], remember: "" });
      },
      getCurrentProviderName: () => "fixture",
    }),
    parseDiagnosis: raw => parseDiagnosis(raw, errorTypes),
  });
  assert.equal(response.result.originalText, text);
  assert.equal(response.result.correction, correction);
  assert.equal(response.persistence.saved, false);
});

test("parses well-formed JSON response", () => {
  const raw = JSON.stringify({
    correction: "I am happy.",
    refine: "I'm happy.",
    evaluate: "The original sentence contains a grammar error.",
    diagnoses: [{ error_type: "Grammar / Verb Tense", severity: "Minor", explanation: "use am", evidence: "I am" }],
    remember: "Use am with I.",
  });
  const result = parseDiagnosis(raw, errorTypes, opts);
  assert.equal(result.correction, "I am happy.");
  assert.equal(result.diagnoses.length, 1);
  assert.equal("evidence" in result.diagnoses[0], false);
  assert.equal("suggestion" in result.diagnoses[0], false);
});

test("Grammar carries Evaluate and Why through analysis, CLI, and saved reviews", async () => {
  const response = {
    correction: "I am happy.",
    refine: "I'm happy.",
    evaluate: "Your meaning is clear. The verb needs a small correction.",
    diagnoses: [
      { error_type: "Subject-Verb Agreement", severity: "Minor", explanation: "Change 'I is' to 'I am' because I takes am." },
      { error_type: "Phrasing", severity: "Minor", explanation: "Optionally shorten 'I am' to 'I'm' for a more conversational tone." },
    ],
    remember: "Use am with I.",
  };
  const config = JSON.parse(fs.readFileSync(new URL("../igt_config.json", import.meta.url), "utf8"));
  const { response: analysis } = await analyzeGrammar({
    text: "I is happy.",
    systemPrompt: config.Prompts.GrammarSystemPrompt,
    getLLMManager: async () => ({
      generateWithFallback: async (_text, prompt, options) => {
        assert.match(prompt, /return the complete corrected passage, including unchanged text, headings, and all list items/);
        assert.match(prompt, /return a complete standalone rewrite of the passage/);
        assert.match(prompt, /the way a native English speaker would naturally say or write it in the same situation/);
        assert.match(prompt, /Let the context determine the phrasing, flow, and amount of rewriting/);
        assert.match(prompt, /Keep negation in its original clause when it is grammatical there/);
        assert.match(prompt, /Give each distinct rule its own diagnosis even when two fixes overlap in one phrase/);
        assert.match(prompt, /End with one optional diagnosis that compares the correction/);
        assert.match(prompt, /short self-check naming the trigger and what to keep, remove, or replace/);
        assert.match(prompt, /use one exact leaf label from the taxonomy below/);
        assert.doesNotMatch(prompt, /Change as little as needed|If there are no changes, return an empty diagnoses array/);
        assert.match(prompt, /simple English/);
        assert.match(prompt, /Do not include evidence or suggestion fields/);
        assert.equal(options.jsonSchema, GRAMMAR_RESPONSE_SCHEMA);
        return JSON.stringify(response);
      },
      getCurrentProviderName: () => "mock",
    }),
    parseDiagnosis: (raw) => parseDiagnosis(raw, errorTypes),
  });
  assert.equal(analysis.result.evaluate, response.evaluate);
  assert.deepEqual(analysis.result.diagnoses, response.diagnoses);
  assert.equal(analysis.persistence.saved, false);
  assert.equal(analysis.persistence.requiresConfirmation, true);
  const markdown = formatReviewEntry({ originalText: "I is happy.", data: analysis.result });
  assert.equal(parseReviewLog(markdown)[0].evaluate, response.evaluate);
  assert.match(markdown, /Optionally shorten/);
  assert.match(dataToMarkdown(analysis.result), /\*\*Evaluate\*\*/);
  assert.doesNotMatch(markdown, /Evidence:|Suggestion:/);
  assert.deepEqual(Object.keys(GRAMMAR_RESPONSE_SCHEMA.properties.diagnoses.items.properties), ["error_type", "severity", "explanation"]);
  assert.equal(GRAMMAR_RESPONSE_SCHEMA.required.includes("evaluate"), true);
});

test("strips fenced code block wrapping", () => {
  const raw = "```json\n" + JSON.stringify({ correction: "y", refine: "", evaluate: "The original sentence is grammatically correct.", diagnoses: [], remember: "" }) + "\n```";
  const result = parseDiagnosis(raw, errorTypes, opts);
  assert.equal(result.correction, "y");
});

test("non-JSON is rejected instead of creating a legacy review field", () => {
  const raw = "This is just plain text, no JSON here.";
  assert.throws(() => parseDiagnosis(raw, errorTypes, opts), /invalid JSON/);
});

test("diagnosis with missing explanation falls back to the type label", () => {
  const raw = JSON.stringify({
    correction: "I am happy.",
    evaluate: "The original sentence contains a grammar error.",
    diagnoses: [{ error_type: "Grammar / Verb Tense", severity: "Minor" }],
  });
  const result = parseDiagnosis(raw, errorTypes, opts);
  assert.equal(result.diagnoses.length, 1);
  assert.equal(
    result.diagnoses[0].explanation,
    "Grammar / Verb Tense",
    "empty explanation should fall back to the canonical type label",
  );
});

test("diagnosis with whitespace-only explanation falls back to the type label", () => {
  const raw = JSON.stringify({
    correction: "I am happy.",
    evaluate: "The original sentence contains a spelling error.",
    diagnoses: [{ error_type: "Mechanics / Spelling", severity: "Minor", explanation: "   " }],
  });
  const result = parseDiagnosis(raw, errorTypes, opts);
  assert.equal(result.diagnoses[0].explanation, "Mechanics / Spelling");
});
