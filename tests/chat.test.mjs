import test from "node:test";
import assert from "node:assert/strict";
import { handleChatTurn, resetChat } from "../lib/features/chat/handler.mjs";

const config = { Prompts: { ChatPrompt: "Conversation so far:\n{{history}}" } };
function model() {
  const calls = [];
  return { calls, async generateWithFallback(message, prompt, options) {
    calls.push({ message, prompt, options });
    return JSON.stringify({ reply: "Tell me more!", corrections: [{ original: "I goed", correction: "I went", note: "Past tense of go." }] });
  } };
}

test("explicit history resumes a client conversation without contaminating CLI history", async () => {
  const llm = model();
  const sessionId = "chat-test";
  resetChat(sessionId);
  const turn = await handleChatTurn({ sessionId, message: "I goed", history: [{ user: "I am travelling", assistant: "Where to?" }], scenario: "travel", config, llm });
  assert.equal(turn.response.corrections[0].correction, "I went");
  assert.match(llm.calls[0].prompt, /I am travelling/);
  assert.match(llm.calls[0].prompt, /travel situation/);
  await handleChatTurn({ sessionId, message: "Hello", config, llm });
  assert.doesNotMatch(llm.calls[1].prompt, /I goed|I am travelling/);
  await handleChatTurn({ sessionId, message: "Next", config, llm });
  assert.match(llm.calls[2].prompt, /Hello/);
  resetChat(sessionId);
});
