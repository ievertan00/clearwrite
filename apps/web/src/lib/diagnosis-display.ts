/**
 * Presentation-only helpers for the Writing / Refine check "Why" list.
 *
 * Some models put an internal "Original: ... -> Correction: ... Explanation: ..."
 * template into `diagnoses[].explanation`, which reads as one dense mixed-language
 * line. Nothing here changes the stored feedback: unrecognised text is returned
 * verbatim so no explanation is ever lost.
 */

export type DiagnosisDisplay = {
  before: string | null;
  after: string | null;
  note: string;
  optional: boolean;
};

export type QuotedPart = { value: string; quote: boolean };

const ORIGINAL_LABEL = /^(?:Original|原句|原文)\s*[:：]\s*/i;
const CORRECTED_LABEL = /^(?:Correction|Corrected|改为|修正|修改)\s*[:：]\s*/i;
const EXPLANATION_LABEL = /(?:Explanation|说明|原因|解释)\s*[:：]\s*/i;
const OPTIONAL_LABEL = /^(?:Optional|可选)\s*[:：]\s*/i;
const ARROW = /\s*(?:->|=>|→|➜|⟶)\s*/;

function cleanPhrase(value: string, label: RegExp): string {
  return value
    .replace(label, "")
    .trim()
    .replace(/[.;。,，]\s*$/, "")
    .trim()
    .replace(/^(['"`])([\s\S]*)\1$/, "$2")
    .replace(/^“([\s\S]*)”$/, "$1")
    .replace(/^‘([\s\S]*)’$/, "$1");
}

export function parseDiagnosisExplanation(raw: string): DiagnosisDisplay {
  const source = String(raw ?? "").trim();
  let note = source;
  const optional = OPTIONAL_LABEL.test(note);
  if (optional) note = note.replace(OPTIONAL_LABEL, "").trim();

  // A bare "Explanation:" prefix is an internal field name, not learner-facing copy.
  const leadingLabel = /^(?:Explanation|说明|原因|解释)\s*[:：]\s*/i.exec(note);
  if (leadingLabel) {
    return { before: null, after: null, note: note.slice(leadingLabel[0].length).trim(), optional };
  }

  const label = EXPLANATION_LABEL.exec(note);
  if (label && note.slice(label.index + label[0].length).trim()) {
    const head = note.slice(0, label.index).trim().replace(/[.;。]\s*$/, "");
    const tail = note.slice(label.index + label[0].length).trim();
    const arrow = ARROW.exec(head);
    if (arrow) {
      const left = head.slice(0, arrow.index).trim();
      const right = head.slice(arrow.index + arrow[0].length).trim();
      if (ORIGINAL_LABEL.test(left) && CORRECTED_LABEL.test(right)) {
        const before = cleanPhrase(left, ORIGINAL_LABEL);
        const after = cleanPhrase(right, CORRECTED_LABEL);
        if (before && after) return { before, after, note: tail, optional };
      }
    }
  }
  return { before: null, after: null, note, optional };
}

/** Split a mixed-language sentence so quoted English examples can be styled without altering the text. */
export function splitQuotedText(text: string): QuotedPart[] {
  // Apostrophes between letters belong to the word. A straight opening quote
  // can touch surrounding Chinese prose, but cannot start inside an English word.
  const pattern = /(?<![\p{Script=Latin}\p{N}])'(?:[^'\r\n]|(?<=\p{L})'(?=\p{L})){1,120}'(?![\p{Script=Latin}\p{N}])|‘(?:[^’\r\n]|(?<=\p{L})’(?=\p{L})){1,120}’|"[^"\r\n]{1,120}"|`[^`\r\n]{1,120}`|“[^”\r\n]{1,120}”/gu;
  const parts: QuotedPart[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) parts.push({ value: text.slice(cursor, index), quote: false });
    parts.push({ value: match[0], quote: true });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push({ value: text.slice(cursor), quote: false });
  return parts.length ? parts : [{ value: text, quote: false }];
}
