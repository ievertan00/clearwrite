import { useEffect, useRef, useState } from "react";
import { androidApp } from "./AndroidWorkspace";
import { webApi } from "../api/client";
import { Icon } from "../components/Icon";
import { GuideText, useGuideCopy } from "../components/learner-language";
import { ModelSwitcher } from "../components/model-settings";
import { Heading, Panel, State } from "../components/Page";
import { formatPracticeAskContext, practiceAskTitle } from "../../../../lib/contracts/practice-ask.mts";
import { practiceFocusLabels, type PracticeFocusArea } from "../../../../lib/contracts/practice-focus.mts";
import { GrammarFollowUp } from "./GrammarFollowUp";
import { PracticeSetup, categoryName, difficultyName } from "./PracticeSetup";

export function Practice() {
  const { language, t } = useGuideCopy();
  const params = new URLSearchParams(location.hash.split("?")[1] || "");
  const targetErrorType = params.get("targetErrorType") || "";
  const returnDays = ["0", "30", "90"].includes(params.get("returnDays") || "") ? params.get("returnDays")! : "90";
  const handbookHref = `#handbook?${new URLSearchParams({ errorType: targetErrorType, days: returnDays })}`;
  const [context, setContext] = useState("all");
  const [focusAreas, setFocusAreas] = useState<PracticeFocusArea[]>([]);
  const [focusDescription, setFocusDescription] = useState("");
  const [sessionFocus, setSessionFocus] = useState<PracticeFocusArea[]>([]);
  const [count, setCount] = useState(3);
  const [difficulty, setDifficulty] = useState(() => ["easy", "standard", "challenge"].includes(params.get("difficulty") || "") ? params.get("difficulty")! : "standard");
  const [hintsUsed, setHintsUsed] = useState(0);
  const [generationError, setGenerationError] = useState("");
  const [sessionNotice, setSessionNotice] = useState("");
  const [saveWarning, setSaveWarning] = useState("");
  const [questions, setQuestions] = useState<any[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState<any>();
  const [busy, setBusy] = useState(false);
  const evaluationRequestId = useRef(0);
  async function generate() {
    if (busy) return;
    evaluationRequestId.current += 1;
    setBusy(true);
    setGenerationError("");
    setSessionNotice("");
    setSaveWarning("");
    try {
      const description = focusDescription.trim();
      const result = await webApi.generatePractice("sentence", count, difficulty, "all", context, targetErrorType, focusAreas, description);
      const generated = result.data?.questions || [];
      if (!generated.length) {
        if (focusAreas.length || description) throw new Error(t("No questions match these filters. Try changing the focus areas, difficulty, or context."));
        throw new Error(targetErrorType ? "No questions match this target at the selected difficulty and context. Try another difficulty, choose all contexts or return to Handbook." : "No questions match these categories. Try a different difficulty or context.");
      }
      if (generated.length < count)
        setSessionNotice(
          `Prepared ${generated.length} of ${count} questions available for these categories.`,
        );
      setEvaluation(undefined);
      setQuestions(generated);
      setSessionFocus(result.data?.focusAreas || focusAreas);
      setIndex(0);
      setHintsUsed(0);
      setAnswer("");
    } catch (e: any) {
      setGenerationError(
        e.code === "REQUEST_TIMEOUT"
          ? "Preparing questions took too long. Please try again."
          : e.code === "PRACTICE_FOCUS_UNRECOGNIZED"
            ? t("Describe a specific English difficulty or give an example.")
            : e.message || "Practice could not be generated. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function evaluate() {
    const question = questions[index];
    if (!question || !answer.trim() || busy) return;
    const requestId = ++evaluationRequestId.current;
    setEvaluation(undefined);
    setSaveWarning("");
    setBusy(true);
    try {
      const result = await webApi.evaluatePractice(question, answer, hintsUsed);
      if (requestId !== evaluationRequestId.current) return;
      setEvaluation(result.data);
      setSaveWarning(result.persistence?.saved === false ? result.persistence.warning : "");
    } catch (e: any) {
      if (requestId !== evaluationRequestId.current) return;
      setEvaluation({ error: e.message });
    } finally {
      if (requestId === evaluationRequestId.current) setBusy(false);
    }
  }

  const question = questions[index];
  const prompt = question?.prompt_zh;
  const hints = question
    ? [question.hints?.simple, question.hints?.intermediate, question.hints?.complete].filter(
        Boolean,
      )
    : [];
  const hintLabels = ["Simple hint", "Intermediate hint", "Complete pattern"];

  return (
    <>
      {question && (androidApp ? <h1 className="android-page-title">{t("Sentence translation")}</h1> : <Heading
        eyebrow="PRACTICE"
        title="Put your English to work."
        detail={<GuideText text="Try translating a Chinese sentence into English before checking the AI feedback. Use the suggestions to revise your answer and try a new sentence of your own." />}
      />)}
      {targetErrorType && <section className="practice-target" aria-label={t("Handbook learning target")}>
        <h2>{targetErrorType}</h2>
        <p>{t("Related sentence practice from your Handbook. Your overall translation score and hints used will be recorded separately from mastery of this pattern.")}</p>
        <a href={handbookHref}>{t("Return to this Handbook category")}</a>
        {!question && <a href="#practice">{t("Practise without this target")}</a>}
      </section>}
      {!question && (
        <PracticeSetup
          count={count} setCount={setCount}
          difficulty={difficulty} setDifficulty={setDifficulty}
          context={context} setContext={setContext}
          focusAreas={focusAreas} setFocusAreas={setFocusAreas}
          focusDescription={focusDescription} setFocusDescription={setFocusDescription}
          busy={busy} generationError={generationError} generate={generate}
        />
      )}
      {question && (
        <Panel
          title={"Question " + (index + 1) + " of " + questions.length}
          icon="practice"
          className="practice-question"
        >
          {sessionNotice && (
            <p className="practice-warning" role="status">
              {sessionNotice}
            </p>
          )}
          {sessionFocus.length > 0 && <p className="practice-mode-hint">
            {t("Grammar focus")} · {practiceFocusLabels(sessionFocus, language === "zh-CN" ? "zh" : "en").join(" · ")}
          </p>}
          <div
            className="practice-progress"
            aria-label={"Question " + (index + 1) + " of " + questions.length}
          >
            <span style={{ width: ((index + 1) / questions.length) * 100 + "%" }} />
          </div>
          <div className="practice-prompt">
            <span className="review-kicker">
              {difficultyName[question.difficulty]} · {categoryName[question.style]} ·{" "}
              {categoryName[question.context]}
            </span>
            <h2>{prompt}</h2>
            <p>{t("Translate this sentence into English.")}</p>
            {question.focus_id && (
              <p className="practice-mode-hint">
                {question.focus_id} · {question.focus}
              </p>
            )}
          </div>
          {hints.length > 0 && (
            <section className="practice-hints" aria-label="Optional translation hints">
              <button
                type="button"
                className="secondary"
                disabled={busy || hintsUsed >= hints.length || !!(evaluation && !evaluation.error)}
                aria-controls="practice-hint-list"
                onClick={() => setHintsUsed((n) => Math.min(n + 1, hints.length))}
              >
                {hintsUsed < hints.length
                  ? `Show ${hintLabels[hintsUsed].toLowerCase()}`
                  : "All hints shown"}
              </button>
              <p className="practice-mode-hint">
                {hintsUsed}/3 hints used · The complete pattern leaves the translation for you.
              </p>
              <ol id="practice-hint-list" aria-live="polite" aria-relevant="additions">
                {hints.slice(0, hintsUsed).map((hint, i) => (
                  <li key={i}>
                    <strong>{hintLabels[i]}</strong>
                    <p>{hint}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <label className="form-label" htmlFor="practice-input">
            Your translation in English
          </label>
          <div className="practice-input-composer">
          <textarea
            id="practice-input"
            value={answer}
            disabled={busy}
            onChange={(e) => {
              setAnswer(e.target.value);
              setEvaluation(undefined);
              setSaveWarning("");
            }}
            placeholder={t("Write your translation in English…")}
          />
          <div className="input-bottom-toolbar">
          <ModelSwitcher disabled={busy} />
          <button className="primary" onClick={evaluate} aria-busy={busy} disabled={busy || !answer.trim()}>
            {busy ? (
              "Reviewing…"
            ) : (
              <>
                {t("Check answer")}
                <Icon name="arrow" />
              </>
            )}
          </button>
          </div>
          </div>
          {evaluation?.error && (
            <State title={t("Could not review this answer. Try again.")} detail={evaluation.error} />
          )}
          {saveWarning && (
            <p className="practice-warning" role="status">
              {saveWarning}
            </p>
          )}
          {evaluation && !evaluation.error && (
            <PracticeEvaluation
              evaluation={evaluation}
              answer={answer}
              prompt={question.prompt_zh}
              nextLabel={index + 1 < questions.length ? "Next question" : "Finish session"}
              onNext={() => {
                evaluationRequestId.current += 1;
                setBusy(false);
                setIndex((n) => n + 1);
                setHintsUsed(0);
                setAnswer("");
                setEvaluation(undefined);
                setSaveWarning("");
              }}
            />
          )}
        </Panel>
      )}
    </>
  );
}

const practiceVerdicts: Record<string, string> = {
  excellent: "Clear and natural",
  good: "Well expressed",
  needs_work: "Room to improve",
  incorrect: "Give it another look",
};

function PracticeEvaluation({
  evaluation,
  answer,
  prompt,
  nextLabel,
  onNext,
}: {
  evaluation: any;
  answer: string;
  prompt: string;
  nextLabel: string;
  onNext: () => void;
}) {
  const { t } = useGuideCopy();
  const strengths = Array.isArray(evaluation.strengths_zh)
    ? evaluation.strengths_zh.filter(Boolean)
    : [];
  const improvements = Array.isArray(evaluation.improvements_zh)
    ? evaluation.improvements_zh.filter(Boolean)
    : [];
  const score = Number.isFinite(Number(evaluation.score))
    ? Math.max(0, Math.min(100, Number(evaluation.score)))
    : undefined;
  const verdict = practiceVerdicts[evaluation.verdict] || "Your feedback";
  const referenceAnswer = evaluation.reference_answer;
  return (
    <section className="evaluation" aria-label="Practice feedback">
      <div className="evaluation-summary" aria-live="polite">
        {score !== undefined && (
          <div className="evaluation-score">
            <strong>{score}</strong>
            <span>/ 100</span>
          </div>
        )}
        <div>
          <span className="evaluation-phase-label">Your feedback</span>
          <h3>{verdict}</h3>
          <p>
            {evaluation.feedback_zh ||
              "Compare your answer with the revision. Check the meaning and grammar."}
          </p>
        </div>
      </div>
      <div className="evaluation-phases">
        <section className="evaluation-phase">
          <span className="phase-index">01</span>
          <div>
            <h4>Your answer</h4>
            <p>{answer}</p>
          </div>
        </section>
        <section className="evaluation-phase evaluation-correction">
          <span className="phase-index">02</span>
          <div>
            <h4>Suggested revision</h4>
            <p>{evaluation.corrected_answer?.trim() || "No revision provided."}</p>
          </div>
        </section>
        {referenceAnswer && (
          <section className="evaluation-phase evaluation-reference">
            <div>
              <h4>Reference answer</h4>
              <p>{referenceAnswer}</p>
            </div>
          </section>
        )}
        {(strengths.length > 0 || improvements.length > 0) && (
          <section className="evaluation-phase evaluation-notes">
            <span className="phase-index">03</span>
            <div className="evaluation-notes-grid">
              {strengths.length > 0 && (
                <div>
                  <h4>What worked</h4>
                  <ul>
                    {strengths.map((item: string, index: number) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {improvements.length > 0 && (
                <div>
                  <h4>What to work on</h4>
                  <ul>
                    {improvements.map((item: string, index: number) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
      <details className="practice-ask">
        <summary>{t("Ask about this feedback")}</summary>
        <GrammarFollowUp contextTitle={practiceAskTitle} context={formatPracticeAskContext(prompt, answer, evaluation)} />
      </details>
      <button className="secondary evaluation-next" onClick={onNext}>
        {nextLabel}
        <Icon name="arrow" />
      </button>
    </section>
  );
}
