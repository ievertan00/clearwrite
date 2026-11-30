import { useEffect, useRef, useState } from "react";
import { chatPayload, chatScenarios, type ChatResponse, type ChatSession, type ChatScenario } from "../../../../lib/contracts/chat.mts";
import { requestJson } from "../api/client";
import { ModelSwitcher } from "../components/model-settings";
import { useGuideCopy } from "../components/learner-language";
import "./Chat.css";

const key = "clearwrite.chat.sessions";
const create = (scenario: ChatScenario = "free"): ChatSession => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, scenario, turns: [] });
function read(): ChatSession[] { try { const value = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(value) && value.length ? value : [create()]; } catch { return [create()]; } }

export function Chat() {
  const { t } = useGuideCopy();
  const [sessions, setSessions] = useState(read);
  const [selected, setSelected] = useState(sessions[0].id);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const session = sessions.find(s => s.id === selected) || sessions[0];
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(sessions)); } catch { setError("Conversation could not be saved on this device."); } }, [sessions]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [session.turns.length, pending]);
  function select(id: string) { setSelected(id); setInput(""); setError(""); }
  function start(scenario: ChatScenario = "free") { const next = create(scenario); setSessions(old => [next, ...old.filter(s => s.turns.length)]); select(next.id); }
  async function send() {
    const text = input.trim(); if (!text || pending) return;
    setPending(text); setError("");
    try {
      const { data } = await requestJson<ChatResponse>("/chat", { method: "POST", body: JSON.stringify(chatPayload(session, text)), timeoutMs: 180000, modelPage: "ask" });
      setSessions(old => old.map(s => s.id === session.id ? { ...s, turns: [...s.turns, { user: text, assistant: data.reply, corrections: data.corrections }] } : s));
      setInput("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send message."); }
    finally { setPending(""); }
  }
  function remove() { if (!confirm(t("Delete this conversation?"))) return; const remaining = sessions.filter(s => s.id !== session.id); const next = remaining.length ? remaining : [create()]; setSessions(next); select(next[0].id); }
  return <section className="conversation-page">
    <aside className="conversation-sidebar"><h2>{t("Conversations")}</h2><button className="secondary" disabled={!!pending} onClick={() => start()}>+ {t("New conversation")}</button>
      {sessions.map(s => <button key={s.id} className={`conversation-session ${s.id === session.id ? "selected" : ""}`} disabled={!!pending} onClick={() => select(s.id)}><strong>{s.turns[0]?.user || t("New conversation")}</strong><small>{t(chatScenarios.find(x => x.id === s.scenario)?.en || "Free conversation")}</small></button>)}
      <button className="secondary" disabled={!!pending} onClick={remove}>{t("Delete conversation")}</button>
    </aside>
    <div className="conversation-main"><header className="conversation-header"><div><h1>{t("English conversation")}</h1><p>{t("Speak naturally. Learn as you go.")}</p></div><ModelSwitcher page="ask" disabled={!!pending} /></header>
      <div className="conversation-stream" aria-live="polite">
        {!session.turns.length && !pending && <div className="conversation-empty"><h2>{t("What shall we talk about?")}</h2><p>{t("Choose a scenario or start with anything on your mind.")}</p><div className="conversation-scenarios">{chatScenarios.map(s => <button key={s.id} className={session.scenario === s.id ? "selected" : "secondary"} onClick={() => setSessions(old => old.map(x => x.id === session.id ? { ...x, scenario: s.id } : x))}>{t(s.en)}</button>)}</div></div>}
        {session.turns.map((turn, i) => <article className="conversation-turn" key={i}><div className="conversation-user">{turn.user}</div><div className="conversation-reply">{turn.assistant}</div>{turn.corrections.length > 0 && <details className="conversation-feedback"><summary>{t("Language feedback")} · {turn.corrections.length}</summary>{turn.corrections.map((c, index) => <div key={index}><del>{c.original}</del><strong>{c.correction}</strong><p>{c.note}</p></div>)}</details>}</article>)}
        {pending && <><div className="conversation-user">{pending}</div><p role="status">{t("Thinking…")}</p></>}<div ref={end} />
      </div>
      <form className="conversation-composer" onSubmit={e => { e.preventDefault(); void send(); }}><textarea aria-label={t("Message")} placeholder={t("Write in English…")} maxLength={8000} value={input} disabled={!!pending} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} /><button className="primary" disabled={!input.trim() || !!pending}>{t("Send")}</button>{error && <p role="alert">{t(error)}</p>}</form>
    </div>
  </section>;
}
