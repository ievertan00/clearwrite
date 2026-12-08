import { useEffect, useRef, useState, type ReactNode } from "react";
import { webApi } from "../api/client";
import { Icon } from "../components/Icon";
import { useGuideCopy } from "../components/learner-language";
import { ModelSwitcher } from "../components/model-settings";
import { Panel, State } from "../components/Page";
import { PRACTICE_FOCUS_DESCRIPTION_LIMIT, practiceFocusAreas, type PracticeFocusArea } from "../../../../lib/contracts/practice-focus.mts";

const defaultTopicCount = 6;
const contexts = ["all", "home", "dining", "shopping", "entertainment", "social", "health", "work", "transit", "travel", "services"];

export const categoryName: Record<string, string> = {
  all: "All contexts",
  casual: "Casual",
  neutral: "Neutral",
  formal: "Formal",
  home: "Home",
  dining: "Dining",
  shopping: "Shopping",
  entertainment: "Entertainment",
  social: "Social",
  health: "Health",
  work: "Work",
  transit: "Transit",
  travel: "Travel",
  services: "Services",
};

export const difficultyName: Record<string, string> = {
  easy: "Easy",
  standard: "Standard",
  challenge: "Challenge",
};

type Props = {
  count: number;
  setCount: (value: number) => void;
  difficulty: string;
  setDifficulty: (value: string) => void;
  context: string;
  setContext: (value: string) => void;
  focusAreas: PracticeFocusArea[];
  setFocusAreas: (value: PracticeFocusArea[]) => void;
  focusDescription: string;
  setFocusDescription: (value: string) => void;
  busy: boolean;
  generationError: string;
  generate: () => void;
};

function PracticeSelect({ id, label, value, onChange, children }: {
  id: string;
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="practice-setting">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {children}
      </select>
    </div>
  );
}

export function PracticeSetup({
  count, setCount, difficulty, setDifficulty, context, setContext,
  focusAreas, setFocusAreas, focusDescription, setFocusDescription, busy, generationError, generate,
}: Props) {
  const { language, t } = useGuideCopy();
  const [topics, setTopics] = useState(() => [...practiceFocusAreas]);
  const [showMore, setShowMore] = useState(false);
  const guideRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const guide = guideRef.current;
    if (!guide) return;
    // Match the two-column breakpoint in the Practice layout.
    const wideLayout = window.matchMedia("(min-width: 68em)");
    const syncGuide = () => { guide.open = wideLayout.matches; };
    syncGuide();
    wideLayout.addEventListener("change", syncGuide);
    return () => wideLayout.removeEventListener("change", syncGuide);
  }, []);

  useEffect(() => {
    let active = true;
    void webApi.getHandbook("", { days: 0, limit: 1 }).then(({ categories }) => {
      if (!active || !categories?.length) return;
      const checksByTopic = new Map<PracticeFocusArea, number>();
      for (const { errorType, checks } of categories) {
        const name = errorType.replace(/^(Grammar|Vocabulary|Style)\s*\/\s*/i, "").trim().toLowerCase();
        const canonicalName = name === "tense" ? "verb tense" : name === "articles" ? "article usage" : name;
        const topic = practiceFocusAreas.find(({ handbookTarget }) => handbookTarget.toLowerCase() === canonicalName);
        if (topic) checksByTopic.set(topic.id, (checksByTopic.get(topic.id) ?? 0) + checks);
      }
      setTopics([...practiceFocusAreas].sort((a, b) => (checksByTopic.get(b.id) ?? 0) - (checksByTopic.get(a.id) ?? 0)));
    }).catch(() => {
      // The default topics are available when saved learning records cannot be read.
    });
    return () => { active = false; };
  }, []);

  function renderTopic({ id, en, zh }: (typeof practiceFocusAreas)[number]) {
    const selected = focusAreas.includes(id);
    return (
      <button key={id} type="button" className="practice-topic" aria-pressed={selected} data-topic={id}
        onClick={() => setFocusAreas(selected ? focusAreas.filter((area) => area !== id) : [...focusAreas, id])}>
        <Icon name={selected ? "check" : "plus"} />
        {language === "zh-CN" ? zh : en}
      </button>
    );
  }

  const countLabel = t("{count} questions", { count });

  return (
    <div className="practice-config">
      <header className="practice-page-heading">
        <h1>{t("Put your English to work.")}</h1>
        <p>{t("Describe a difficulty, choose topics, or leave both blank for general practice.")}</p>
      </header>
      <Panel className="practice-composer">
        <div className="practice-composer-heading">
          <h2><label htmlFor="practice-focus-description">{t("What would you like to practise?")}</label></h2>
          <span id="practice-focus-optional">{t("Optional")}</span>
        </div>
        <textarea id="practice-focus-description" maxLength={PRACTICE_FOCUS_DESCRIPTION_LIMIT}
          value={focusDescription} onChange={(event) => setFocusDescription(event.currentTarget.value)}
          placeholder={t("For example, I keep mixing up the past simple and present perfect when I talk about my experience.")}
          aria-describedby="practice-focus-optional" disabled={busy} />
        <fieldset className="practice-topics" disabled={busy}>
          <legend>{t("Suggested topics")}</legend>
          <div className="practice-topic-list">{topics.slice(0, defaultTopicCount).map(renderTopic)}</div>
          <div className="practice-topic-actions">
            <button type="button" aria-expanded={showMore} aria-controls="practice-more-topics" onClick={() => setShowMore(!showMore)}>
              {t(showMore ? "Fewer topics" : "More topics")} <Icon name="chevron" />
            </button>
            <button type="button" onClick={() => setFocusAreas([])}>{t("Clear all")}</button>
          </div>
          <div className="practice-topic-list" id="practice-more-topics" hidden={!showMore}>
            {topics.slice(defaultTopicCount).map(renderTopic)}
          </div>
        </fieldset>
      </Panel>
      <Panel className="practice-settings">
        <h2>{t("Practice settings")}</h2>
        <fieldset className="practice-settings-fields" aria-label={t("Practice settings")} disabled={busy}>
          <PracticeSelect id="practice-count" label={t("Number of questions")} value={count} onChange={(value) => setCount(Number(value))}>
            {[3, 5, 10].map((value) => <option key={value} value={value}>{value}</option>)}
          </PracticeSelect>
          <PracticeSelect id="practice-difficulty" label={t("Difficulty")} value={difficulty} onChange={setDifficulty}>
            {Object.entries(difficultyName).map(([id, label]) => <option key={id} value={id}>{t(label)}</option>)}
          </PracticeSelect>
          <PracticeSelect id="practice-context" label={t("Context")} value={context} onChange={setContext}>
            {contexts.map((id) => <option key={id} value={id}>{t(categoryName[id])}</option>)}
          </PracticeSelect>
        </fieldset>
        <div className="practice-session">
          <p className="practice-session-summary">
            {countLabel} · {t(difficultyName[difficulty])} · {t(categoryName[context])}
          </p>
          <div className="practice-model-actions">
            <ModelSwitcher disabled={busy} />
            <button type="button" className="primary practice-generate" onClick={generate} disabled={busy} aria-busy={busy}>
              {busy
                ? <><span className="loading-spinner" aria-hidden="true" />{t("Preparing…")}</>
                : <>{t("Start practice")}<Icon name="arrow" /></>}
            </button>
          </div>
        </div>
        {generationError && <div role="alert">
          <State title={t("Could not prepare practice. Please try again.")} detail={generationError} />
        </div>}
      </Panel>
      <details className="practice-guide" ref={guideRef}>
        <summary><Icon name="handbook" />{t("How to practise")}<Icon name="chevron" /></summary>
        <div className="practice-guide-content">
          <ol className="practice-guide-steps" role="list">
            <li>
              <span className="practice-guide-number" aria-hidden="true">1</span>
              <div>
                <h2>{t("Start with a sentence")}</h2>
                <p>{t("Choose a level and context for a short session from the question bank.")}</p>
              </div>
            </li>
            <li>
              <span className="practice-guide-number" aria-hidden="true">2</span>
              <div>
                <h2>{t("Try it yourself")}</h2>
                <p>{t("Write your own translation first. If you get stuck, reveal a hint one step at a time.")}</p>
              </div>
            </li>
            <li>
              <span className="practice-guide-number" aria-hidden="true">3</span>
              <div>
                <h2>{t("Learn from feedback")}</h2>
                <p>{t("Compare the suggestions with your answer. The reference is one possible expression; other answers may also work.")}</p>
              </div>
            </li>
          </ol>
          <p className="practice-guide-note">
            <Icon name="bookmark" />
            {t("Your attempts are recorded. One good answer is a useful step; try using the expression again later.")}
          </p>
        </div>
      </details>
    </div>
  );
}
