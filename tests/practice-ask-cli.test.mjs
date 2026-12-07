import assert from "node:assert/strict";
import { test } from "node:test";
import { api } from "../lib/cli/api-client.mjs";
import { runPractice } from "../lib/cli/commands/practice.mjs";

test("CLI Practice opens Ask after feedback and resumes at the next question", async (t) => {
  const first = { id: "first", prompt_zh: "她每天坐火车去上班。" };
  const second = { id: "second", prompt_zh: "昨天我走路去上班。" };
  const evaluation = {
    score: 82,
    corrected_answer: "She takes the train to work every day.",
    reference_answer: "She goes to work by train every day.",
    feedback_zh: "注意主谓一致。",
  };
  const checked = [];
  const inputs = [
    "She take the train to work every day.", "ask Why does takes need an s?",
    "y", "Can I say rides?", "n", "n", "", "q",
  ];
  t.mock.method(api, "generatePractice", async () => ({ data: { questions: [first, second] } }));
  t.mock.method(api, "evaluatePractice", async (question) => {
    checked.push(question.id);
    return { data: evaluation };
  });
  const reset = t.mock.method(api, "resetAsk", async () => {});
  const ask = t.mock.method(api, "callAsk", async () => ({ data: { answer: "Fixture answer" } }));

  await runPractice(["2"], {
    askLine: async (_rl, prompt) => {
      assert.ok(inputs.length, `Unexpected CLI prompt: ${prompt}`);
      if (inputs.length === 7) assert.match(prompt, /ask 追问/);
      if (inputs.length === 1) assert.match(prompt, /你的英文表达/);
      return inputs.shift();
    },
    setSigint: () => {},
  });

  assert.deepEqual(inputs, []);
  assert.deepEqual(checked, ["first"]);
  assert.equal(reset.mock.callCount(), 2);
  assert.equal(ask.mock.callCount(), 2);
  const [initial] = ask.mock.calls[0].arguments;
  for (const value of [first.prompt_zh, "She take the train to work every day.", evaluation.corrected_answer,
    evaluation.reference_answer, evaluation.feedback_zh, "Why does takes need an s?"]) {
    assert.ok(initial.includes(value));
  }
  assert.equal(ask.mock.calls[1].arguments[0], "Can I say rides?");
});
