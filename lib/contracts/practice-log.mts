export type PracticeLogResponse = { count: number; markdown: string };

export function readPracticeLogResponse(value: unknown): PracticeLogResponse {
  if (!value || typeof value !== "object") throw new Error("Practice log is unavailable.");
  const { count, markdown } = value as Partial<PracticeLogResponse>;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0 || typeof markdown !== "string") throw new Error("Practice log is unavailable.");
  return { count, markdown };
}

const fields = {
  "Context": "context", "Difficulty": "difficulty", "Style": "style", "Language focus": "focus", "Hints used": "hints",
  "Handbook target": "target", "Evidence": "evidence", "Prompt": "prompt", "Your answer": "answer",
  "Correct answer": "corrected", "Reference answer": "reference", "Score": "score", "Feedback": "feedback",
  "Strengths": "strengths", "Improvements": "improvements",
} as const;
type Field = (typeof fields)[keyof typeof fields];
const aliases: Record<string, Field> = { corrected_answer: "corrected", feedback_zh: "feedback", strengths_zh: "strengths", improvements_zh: "improvements" };
const continuation = new Set<Field>(["prompt", "answer", "corrected", "reference", "feedback", "strengths", "improvements", "evidence"]);
export type PracticeLogEntry = { id: string; timestamp: string; fields: Partial<Record<Field, string>>; score: number | null };

// Only recognized Practice records are presented in the study UI. The full
// original/enriched Markdown remains available for an explicit export.
export function parsePracticeLogEntries(markdown: string): PracticeLogEntry[] {
  const entries: PracticeLogEntry[] = [];
  let current: PracticeLogEntry | null = null;
  let active: Field | null = null;
  let canonical = new Set<Field>();
  function finish() {
    if (!current?.fields.answer?.trim()) return;
    for (const key of Object.keys(current.fields) as Field[]) current.fields[key] = current.fields[key]?.trim();
    const score = current.fields.score || "";
    const numeric = /^\d+(?:\.\d+)?$/.test(score) ? Number(score) : NaN;
    current.score = Number.isFinite(numeric) && numeric >= 0 && numeric <= 100 ? numeric : null;
    entries.push(current);
  }
  markdown.replace(/\r\n?/g, "\n").split("\n").forEach((line, index) => {
    if (/^##\s+/.test(line)) {
      finish();
      const heading = /^## Practice\s+[·—–-]\s+(.+)$/.exec(line);
      current = heading ? { id: `practice-${index}`, timestamp: heading[1].trim(), fields: {}, score: null } : null;
      active = null; canonical = new Set();
      return;
    }
    if (!current) return;
    const pair = /^\s*[-*]\s+([^:]+):\s*(.*)$/.exec(line);
    if (pair) {
      const key = pair[1].trim();
      const official = Object.hasOwn(fields, key);
      const field = official ? fields[key as keyof typeof fields] : Object.hasOwn(aliases, key) ? aliases[key] : undefined;
      active = null;
      if (!field) return; // internal/unknown metadata is preserved only in export
      if (official || !canonical.has(field)) {
        current.fields[field] = pair[2];
        if (official) canonical.add(field);
        if (continuation.has(field)) active = field;
      }
      return;
    }
    if (active) current.fields[active] = `${current.fields[active] || ""}\n${line}`;
  });
  finish();
  return entries;
}

export function practiceEntryMarkdown(entry: PracticeLogEntry): string {
  const lines = [`## Practice — ${entry.timestamp}`];
  for (const [label, key] of Object.entries(fields)) {
    const value = entry.fields[key];
    if (key === "score" && entry.score === null) continue;
    if (value) lines.push(`- ${label}: ${value}`);
  }
  return `${lines.join("\n")}\n`;
}
