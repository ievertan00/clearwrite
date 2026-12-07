import { errorPayload } from "../contracts/errors.mjs";

// Exception messages and codes are untrusted (providers, filesystem, SQLite).
// Only fixed, application-owned messages may cross the HTTP error boundary.
const messages = new Map(Object.entries({
  INVALID_REQUEST: "Check the request parameters and try again.",
  NOT_FOUND: "The requested item was not found.",
  BODY_TOO_LARGE: "Request body exceeds the 2 MB limit.",
  INTERNAL_ERROR: "The request could not be completed. Please try again.",
  LLM_ERROR: "The model request failed. Check model settings and try again.",
  LLM_TIMEOUT: "The model did not respond in time. Try again or choose a faster model.",
  LLM_UPSTREAM_ERROR: "The model provider returned a server error. Please try again shortly.",
  LLM_OUTPUT_TRUNCATED: "The model ran out of output tokens before finishing. Try a shorter input or choose another model.",
  INVALID_GRAMMAR_FEEDBACK: "The model returned incomplete or inconsistent grammar feedback. Try again or choose another model.",
  RATE_LIMITED: "The model is busy or its quota is exhausted. Please try again later.",
  LLM_BUDGET_EXCEEDED: "The configured model request or daily allowance has been reached. Check the local budget settings.",
  MODEL_PROFILE_NOT_FOUND: "Saved model configuration was not found. Choose another model.",
  REVIEW_LOG_NOT_SAVED: "Review log not saved. Check the configured file location.",
  ASK_NOTES_ERROR: "The Ask note could not be accessed. Refresh and try again.",
  ASK_SAVE_FAILED: "The Ask note could not be saved. Please try again.",
  ASK_CHINESE_TITLE_REQUIRED: "Could not generate a Chinese note title. Please retry saving.",
  ASK_NOTE_TOO_LARGE: "This note exceeds the reading limit.",
  ASK_LIBRARY_FULL: "The Ask notes folder exceeds the reading limit.",
  PICKER_FAILED: "Could not open the path picker.",
  HANDBOOK_DELETE_ERROR: "This saved check could not be deleted. Refresh the log or try again.",
  HANDBOOK_REPORT_ERROR: "Reports could not be loaded. Please try again.",
  HANDBOOK_CATEGORY_EMPTY: "No examples are available for this category.",
  HANDBOOK_CHANGED: "Your examples have changed. Refresh the handbook and try again.",
  HANDBOOK_RULE_UNAVAILABLE: "The explanation could not be generated. Please try again.",
  VOCABULARY_UNAVAILABLE: "Could not read saved vocabulary. Check the vocabulary file in Settings.",
  INVALID_LLM_RESPONSE: "The dictionary service returned an incomplete or invalid response. Please try again.",
  WORD_NOT_FOUND: "No English entry was found. Check the spelling or try another word.",
  INVALID_ENGLISH_COUNTERPART: "Could not find an English equivalent. Please try another expression.",
  COACH_REPORT_EMPTY: "Save a Grammar check or Practice answer in this window before generating a report.",
  COACH_REPORT_UNAVAILABLE: "The report could not be generated. Check model settings and try again.",
  COACH_REPORT_TRUNCATED: "The model stopped before completing the report. Use a shorter time window or adjust the report budget.",
  COACH_REPORT_TIMEOUT: "The model did not finish the report in time. Please try again or choose a faster model.",
  COACH_REPORT_INVALID_JSON: "The model returned an unreadable report. Please regenerate the report.",
  COACH_REPORT_INVALID_EVIDENCE: "The report evidence could not be validated. Please regenerate the report.",
  COACH_REPORT_INVALID_STRUCTURE: "The report structure was incomplete. Please regenerate the report.",
  COACH_REPORT_LANGUAGE_MISMATCH: "The report language did not match your selection. Please regenerate it.",
  COACH_REPORT_STORAGE: "The saved report could not be accessed.",
  COACH_PATTERN_EMPTY: "This pattern needs more saved Grammar checks in the selected window.",
  COACH_CHANGED: "Your saved checks have changed. Refresh the patterns and try again.",
  COACH_EXPLANATION_UNAVAILABLE: "The explanation could not be generated. Please try again.",
}));

export function publicStatus(value, fallback = 500) {
  return Number.isInteger(value) && value >= 400 && value <= 599 ? value : fallback;
}

export function publicError(error, status = 500, fallbackCode = "INTERNAL_ERROR") {
  let code = error?.code === "LLM_BUDGET_EXCEEDED" ? error.code : status === 429 ? "RATE_LIMITED" : messages.has(error?.code) ? error.code : fallbackCode;
  if (!messages.has(code)) code = "INTERNAL_ERROR";
  return errorPayload(code, messages.get(code), code !== "LLM_BUDGET_EXCEEDED" && (status === 429 || status >= 500));
}
