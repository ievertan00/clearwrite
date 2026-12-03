import { useRef, useState } from "react";
import { useGuideCopy, GuideText, type LearnerLanguage } from "../components/learner-language";
import { Icon } from "../components/Icon";
import { State } from "../components/Page";
import { ModelSwitcher } from "../components/model-settings";
import { CorrectionText } from "../components/CorrectionText";
import { DetailSection } from "../components/DetailSection";
import { CopyButton } from "../components/CopyButton";
import { parseDiagnosisExplanation, splitQuotedText } from "../lib/diagnosis-display";
import { webApi } from "../api/client";
import { GrammarFollowUp } from "./GrammarFollowUp";
import { androidApp } from "./AndroidWorkspace";
import { hasInconsistentGrammarCorrection, hasUsableGrammarCorrection } from "../../../../lib/domain/grammar-consistency.mjs";
import "./Writing.css";

export function Grammar() {
  const { t, language } = useGuideCopy();
  const [feedbackOverride, setFeedbackOverride] = useState<LearnerLanguage>();
  const feedbackLanguage = feedbackOverride ?? language;
  const [checkedLanguage, setCheckedLanguage] = useState<LearnerLanguage>(feedbackLanguage);
  const [text, setText] = useState("");
  const [result, setResult] = useState<any>();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState("");
  const [checkedText, setCheckedText] = useState("");
  const [saving, setSaving] = useState(false);
  const [didSave, setDidSave] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function submit() {
    if (!text.trim() || busy || saving) return;
    const submitted = text.trim();
    setBusy(true);
    setSaved("");
    setResult(undefined);
    setDidSave(false);
    try {
      const response = await webApi.checkGrammar(submitted, feedbackLanguage);
      const feedback = response.result || response.data;
      if (hasInconsistentGrammarCorrection(feedback, submitted)) {
        throw new Error(feedbackLanguage === "zh-CN" ? "模型识别出了错误，但未提供修正。请重新检查或切换模型。" : "The model identified errors but did not provide a correction. Please check again or choose another model.");
      }
      if (feedbackLanguage === "zh-CN" && response.language !== "zh-CN") {
        throw new Error("当前 Local Runtime 未确认中文释义设置，请重启 Local Runtime 后重试。");
      }
      setResult(response);
      setCheckedLanguage(feedbackLanguage);
      setCheckedText(submitted);
    } catch (e: any) {
      setResult({ error: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const data = result?.result || result?.data;
    if (!data || saving || didSave) return;
    setSaving(true);
    try {
      const response = await webApi.saveGrammar(checkedText, data);
      setDidSave(Boolean(response.persistence?.saved));
      setSaved(
        response.persistence?.saved
          ? "Saved to your review log."
          : "Your review log was not saved. Try again.",
      );
    } catch (e: any) {
      setSaved("Could not save: " + e.message);
    } finally {
      setSaving(false);
    }
  }

  const data = result?.result || result?.data;
  const feedbackText = (en: string, zh: string) => checkedLanguage === "zh-CN" ? zh : en;
  const correction = hasUsableGrammarCorrection(data, checkedText) ? data.correction : "";
  const noCorrection = feedbackText("No correction needed.", "无需修正。");
  const diagnoses: string[] = (Array.isArray(data?.diagnoses) ? data.diagnoses : []).map((item: any) => {
    const explanation = typeof item === "string" ? item : item?.explanation || item?.message;
    return String(explanation || "").trim() || feedbackText("No explanation provided.", "暂无释义。");
  });
  const evaluation = (() => {
    const supplied = typeof data?.evaluate === "string" ? data.evaluate.trim() : "";
    if (
      supplied &&
      !/^(?:no evaluation provided|the original sentence could not be assessed|unable to assess)/i.test(
        supplied,
      )
    )
      return supplied;
    const input = String(data?.originalText || checkedText).trim();
    const normalize = (value: string) =>
      value
        .replace(/\s+/g, " ")
        .replace(/[.!?]+$/, "")
        .toLowerCase();
    const issues = Array.isArray(data?.diagnoses) ? data.diagnoses : [];
    if (input && data?.correction && normalize(input) !== normalize(data.correction)) {
      const count = Math.max(1, issues.length);
      return feedbackText(`The original sentence contains ${count === 1 ? "an error" : "several errors"}.`, count === 1 ? "原句存在一处错误。" : "原句存在多处错误。");
    }
    if (issues.length) {
      return feedbackText("The original sentence is understandable overall, with some wording that could be improved.", "原句整体可以理解，部分措辞可以优化。");
    }
    if (input && data?.refine && normalize(input) !== normalize(data.refine)) {
      return feedbackText("The original sentence is grammatically correct. The suggested change is an optional improvement to naturalness.", "原句语法正确，建议修改仅用于提升表达的自然度。");
    }
    return feedbackText("The original sentence is grammatically correct and clear.", "原句语法正确，表达清晰。");
  })();

  return (
    <div className={`grammar-page${result ? " has-result" : ""}`}>
      {androidApp ? <h1 className="android-page-title">{t("Refine check")}</h1> : <div className="grammar-intro">
        <span className="writing-badge"><Icon name="spark" /><GuideText text="AI-Powered Writing Enhancer" /></span>
        <h1>
          Write with clarity<span className="accent-dot">.</span>
        </h1>
        <p><GuideText text="Refine your tone, catch subtle grammar nuances, and learn standard phrasing with contextual feedback." /></p>
      </div>}
      <form
        className="grammar-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        aria-busy={busy}
      >
        <label className="sr-only" htmlFor="grammar-input">
          {t("Your English sentence")}
        </label>
        <textarea
          ref={inputRef}
          id="grammar-input"
          value={text}
          disabled={busy}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (
              (event.ctrlKey || event.metaKey) &&
              event.key === "Enter" &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder={t("Write something in English…")}
          aria-describedby="grammar-hint"
        />
        <div className="composer-actions">
          <span id="grammar-hint" className="sr-only">
            {busy ? t("Checking grammar and wording…") : t("Try writing it yourself first. Use AI feedback as your continuous learning guide.")}
          </span>
          <div className="grammar-composer-controls">
            <ModelSwitcher disabled={busy || saving} />
            <label className="response-language-control" htmlFor="grammar-feedback-language">
              <GuideText text="Feedback language" />
              <select id="grammar-feedback-language" title={t("Applies to your next check. English examples stay in English.")} value={feedbackLanguage} disabled={busy || saving} onChange={event => setFeedbackOverride(event.target.value as LearnerLanguage)}>
                <option value="zh-CN" lang="zh-CN">中文解释</option>
                <option value="en" lang="en">English</option>
              </select>
            </label>
          </div>
          <button className="primary" type="submit" aria-busy={busy} disabled={busy || saving || !text.trim()}>
            {busy ? (
              <>
                <span className="loading-spinner" />
                {t("Checking…")}
              </>
            ) : (
              <>
                <GuideText text="Check my English" />
                <Icon name="arrow" />
              </>
            )}
          </button>
        </div>
      </form>
      {result?.error && (
        <State title={t("Could not check your English. Try again.")} detail={result.error} />
      )}
      {data && (
        <div className="correction-detail" aria-live="polite">
          <p className="grammar-feedback-language-note">{language === "zh-CN" ? "释义语言：" : "Feedback language: "}{checkedLanguage === "zh-CN" ? "中文" : "English"}{checkedLanguage !== feedbackLanguage && (language === "zh-CN" ? " · 下次检查时应用新语言" : " · New language applies on the next check")}</p>
          <DetailSection variant="evaluate" icon="info" title="Evaluate">
            <p>{evaluation}</p>
          </DetailSection>
          <DetailSection
            variant="correction"
            icon="check"
            title="Correction"
            action={<CopyButton value={correction} label="Correction" />}
          >
            <p>{correction ? <CorrectionText original={checkedText} correction={correction} /> : noCorrection}</p>
          </DetailSection>
            <DetailSection
              variant="natural"
              icon="spark"
              title="More natural"
              action={data.refine ? <CopyButton value={data.refine} label="More natural wording" /> : undefined}
            >
              <p>{data.refine || "No alternative wording provided."}</p>
            </DetailSection>
          <DetailSection variant="why" icon="info" title="Why">
            {diagnoses.length ? (
              <ol className="grammar-why-list">
                {diagnoses.map((explanation, index) => {
                  const display = parseDiagnosisExplanation(explanation);
                  return (
                    <li key={index} className="grammar-why-item">
                      {display.optional && (
                        <div className="grammar-why-head">
                          <span className="grammar-why-optional">{feedbackText("Optional", "可选润色")}</span>
                        </div>
                      )}
                      {display.before && display.after && (
                        <div className="grammar-why-change">
                          <span className="grammar-why-phrase grammar-why-before">
                            <span className="grammar-why-label">{feedbackText("Original", "原句")}</span>
                            <del>{display.before}</del>
                          </span>
                          <span className="grammar-why-arrow" aria-hidden="true">→</span>
                          <span className="grammar-why-phrase grammar-why-after">
                            <span className="grammar-why-label">{display.optional ? feedbackText("More natural", "更自然") : feedbackText("Corrected", "改为")}</span>
                            <span>{display.after}</span>
                          </span>
                        </div>
                      )}
                      <p className="grammar-why-note">
                        {splitQuotedText(display.note).map((part, partIndex) =>
                          part.quote
                            ? <span className="grammar-why-quote" key={partIndex}>{part.value}</span>
                            : <span key={partIndex}>{part.value}</span>,
                        )}
                      </p>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p>{feedbackText("No explanation provided.", "暂无释义。")}</p>
            )}
          </DetailSection>
          <DetailSection variant="remember" icon="idea" title="Remember">
            <p>{data.remember || feedbackText("No reminder provided.", "暂无学习提示。")}</p>
          </DetailSection>
          <div className="correction-actions">
            <p className="review-save-hint"><Icon name="bookmark" />{t("Save this feedback to your personalized learning log for revision later.")}</p>
            <button
              className="primary save-review"
              aria-busy={saving}
              onClick={save}
              disabled={busy || saving || didSave}
            >
              <Icon name={didSave ? "check" : "bookmark"} />
              {saving ? t("Saving…") : didSave ? t("Saved to review log") : t("Save to review log")}
            </button>
            {saved && (
              <p className={didSave ? "sr-only" : "status"} role="status">
                {saved}
              </p>
            )}
          </div>
          <GrammarFollowUp key={JSON.stringify([checkedText, data])} context={[
            `Original sentence: ${checkedText}`,
            `Evaluation: ${evaluation}`,
            `Correction: ${correction || noCorrection}`,
            data.refine ? `More natural: ${data.refine}` : "",
            `Why: ${diagnoses.join("\n") || "No explanation provided."}`,
            `Remember: ${data.remember || "No reminder provided."}`,
          ].filter(Boolean).join("\n\n")} />
        </div>
      )}
    </div>
  );
}
