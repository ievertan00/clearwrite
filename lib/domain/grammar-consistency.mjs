// A structural sanity check, not an independent grammar checker. A model can
// still miss errors entirely; this catches contradictions in its own feedback.
import { classifyErrorType, getErrorTypePath } from "./error-types.mjs";

export function hasRequiredGrammarCorrection(data) {
  const evaluation = String(data?.evaluate || "");
  // Match affirmative assessments, rather than any mention of the word error.
  if (/\b(?:contains?|has|have|includes?)\s+(?:(?:a|an|some|several|multiple|many|few|one|two|minor|major|grammatical|grammar|spelling|punctuation|syntactic|mechanical)\s+)*(?:errors?|mistakes?)\b/i.test(evaluation)
    || /(?<!\u4e0d|\u672a|\u6ca1\u6709|\u5e76\u65e0)(?:\u5b58\u5728|\u542b\u6709|\u51fa\u73b0)(?:[^\uff0c\u3002\n]{0,16})(?:\u9519\u8bef|(?:\u8bed\u6cd5|\u62fc\u5199|\u6807\u70b9)\u95ee\u9898)/u.test(evaluation)
    || /\b(?:needs?|requires?)\s+(?:a\s+)?(?:correction|corrections|grammatical correction)\b/i.test(evaluation)) return true;

  return (Array.isArray(data?.diagnoses) ? data.diagnoses : []).some(item => {
    const type = getErrorTypePath(classifyErrorType(String(item?.error_type || ""))) || "";
    const explanation = String(item?.explanation || "");
    if (/^(?:Grammar|Mechanics)(?:\s*[/ >:]|$)/i.test(type)) return true;
    if (/^(?:Moderate|Major)$/i.test(String(item?.severity || ""))) return true;
    // Minor style changes are inherently optional; for other categories the
    // model must explicitly distinguish refinements from actual errors.
    if (/^Style(?:\s*[/ >:]|$)/i.test(type) && /^Minor$/i.test(String(item?.severity || ""))) return false;
    return !/^(?:\s*(?:optional(?:ly)?\b|\u53ef\u9009|\u975e\u5fc5\u987b|\u53ef\u4ee5\u9009\u62e9))/iu.test(explanation);
  });
}

export function hasUsableGrammarCorrection(data, original) {
  const correction = typeof data?.correction === "string" ? data.correction.trim() : "";
  return Boolean(correction && correction !== String(original || "").trim()
    && !/^(?:no correction (?:is )?(?:needed|required|necessary)|none|n\/a|\u65e0\u9700\u4fee\u6b63|\u65e0\u9700\u8ba2\u6b63)[.!\u3002]?$/i.test(correction));
}

export function hasInconsistentGrammarCorrection(data, original) {
  return hasRequiredGrammarCorrection(data) && !hasUsableGrammarCorrection(data, original);
}
