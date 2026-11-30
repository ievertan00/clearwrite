export type ChatCorrection = { original: string; correction: string; note: string };
export type ChatTurn = { user: string; assistant: string; corrections: ChatCorrection[] };
export type ChatScenario = "free" | "daily" | "work" | "travel" | "interview";
export type ChatSession = { id: string; scenario: ChatScenario; turns: ChatTurn[] };
export type ChatResponse = { data: { reply: string; corrections: ChatCorrection[] } };
export const chatScenarios: Array<{ id: ChatScenario; en: string; zh: string }> = [
  { id: "free", en: "Free conversation", zh: "自由对话" },
  { id: "daily", en: "Daily life", zh: "日常生活" },
  { id: "work", en: "Workplace", zh: "职场" },
  { id: "travel", en: "Travel", zh: "旅行" },
  { id: "interview", en: "Interview", zh: "面试" },
];
export function chatPayload(session: ChatSession, text: string) {
  return { text, scenario: session.scenario, history: session.turns.slice(-8).map(({ user, assistant }) => ({ user, assistant })) };
}
