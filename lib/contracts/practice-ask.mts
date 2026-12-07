type PracticeFeedback = {
  corrected_answer?: string;
  reference_answer?: string;
  feedback_zh?: string;
  strengths_zh?: string[];
  improvements_zh?: string[];
};

export const practiceAskTitle = "Practice feedback";

const fieldLabels = [
  "Chinese prompt", "My translation", "Suggested revision", "Reference translation",
  "Feedback", "What worked", "What to improve",
];

function formatField(label: string, value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    const items = value.map(item => item.trim()).filter(Boolean);
    return items.length ? `**${label}**\n\n${items.map(item => `- ${item.replace(/\s*\r?\n\s*/g, " ")}`).join("\n")}` : "";
  }
  return value?.trim() ? `**${label}:** ${value.trim()}` : "";
}

export function formatPracticeAskContext(prompt: string, answer: string, feedback: PracticeFeedback) {
  const fields = [
    prompt, answer, feedback.corrected_answer, feedback.reference_answer,
    feedback.feedback_zh, feedback.strengths_zh, feedback.improvements_zh,
  ];
  return fields.map((value, index) => formatField(fieldLabels[index], value)).filter(Boolean).join("\n\n");
}

const legacyContext = /(^## Practice feedback\r?\n\r?\n)(Chinese prompt: [\s\S]*?)(?=\r?\n## (?:Previous discussion|Follow-up question|Answer)\r?$|(?![\s\S]))/m;
const legacyField = new RegExp(`^(${fieldLabels.join("|")}):[ \\t]+`, "m");
const legacyDiscussion = /(^## Previous discussion\r?\n\r?\n)([\s\S]*?)(?=\r?\n## Follow-up question\r?$|(?![\s\S]))/m;

export function formatSavedPracticeAskNote(source: string) {
  // Older snapshots have one field per source line. Add Markdown block breaks only to that format.
  if (!legacyContext.test(source)) return source;
  return source.replace(legacyContext, (_, heading: string, body: string) => {
    // split() keeps the captured labels between their corresponding values.
    const fields = body.split(legacyField);
    const blocks = [];
    for (let index = 1; index < fields.length; index += 2) {
      const label = fields[index];
      const value = fields[index + 1];
      blocks.push(formatField(label, label === "What worked" || label === "What to improve" ? value.split(/\r?\n/) : value));
    }
    return heading + blocks.filter(Boolean).join("\n\n") + "\n";
  }).replace(legacyDiscussion, (_, heading: string, body: string) =>
    heading + body.replace(/^Question: ([\s\S]*?)\r?\nAnswer: /gm, "**Question:** $1\n\n**Answer**\n\n"),
  );
}
