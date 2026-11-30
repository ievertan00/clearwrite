import React, { useEffect, useRef, useState } from "react";
import { chatPayload, chatScenarios, type ChatResponse, type ChatSession, type ChatScenario } from "../../../../lib/contracts/chat.mjs";
import { requestJson } from "../api";
import { errorMessage, store, useApp } from "../core";
import { Button, Busy, Card } from "../ui";

const create = (scenario: ChatScenario = "free"): ChatSession => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, scenario, turns: [] });
export function ChatScreen() {
  const { t, lang } = useApp();
  const [sessions, setSessions] = useState<ChatSession[]>(() => { const saved = store.read<ChatSession[]>("chat.sessions", []); return saved.length ? saved : [create()]; });
  const [selected, setSelected] = useState(sessions[0].id);
  const [history, setHistory] = useState(false);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const session = sessions.find(s => s.id === selected) || sessions[0];
  useEffect(() => { store.write("chat.sessions", sessions); }, [sessions]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [session.turns.length, pending]);
  function select(id: string) { setSelected(id); setHistory(false); setInput(""); setError(""); }
  function start() { const next = create(); setSessions(old => [next, ...old.filter(s => s.turns.length)]); select(next.id); }
  async function send() {
    const text = input.trim(); if (!text || pending) return;
    setPending(text); setError("");
    try {
      const { data } = await requestJson<ChatResponse>("/chat", { method: "POST", body: JSON.stringify(chatPayload(session, text)), timeoutMs: 180000, modelPage: "ask" });
      setSessions(old => old.map(s => s.id === session.id ? { ...s, turns: [...s.turns, { user: text, assistant: data.reply, corrections: data.corrections }] } : s)); setInput("");
    } catch (reason) { setError(errorMessage(reason)); } finally { setPending(""); }
  }
  function remove() { if (!confirm(t("删除此对话？", "Delete this conversation?"))) return; const remaining = sessions.filter(s => s.id !== session.id); const next = remaining.length ? remaining : [create()]; setSessions(next); select(next[0].id); }
  const scenarioTitle = (id: ChatScenario) => { const s = chatScenarios.find(x => x.id === id); return lang === "zh" ? s?.zh : s?.en; };
  return <div className="mobile-conversation">
    <div className="mobile-conversation-tools"><Button variant="secondary" disabled={!!pending} onClick={() => setHistory(!history)}>{history ? t("返回对话", "Back to chat") : t("历史对话", "History")}</Button><Button variant="secondary" disabled={!!pending} onClick={start}>{t("新对话", "New chat")}</Button></div>
    {history ? <div className="stack">{sessions.map(s => <button className="mobile-conversation-history" key={s.id} onClick={() => select(s.id)}><strong>{s.turns[0]?.user || t("新对话", "New chat")}</strong><small>{scenarioTitle(s.scenario)}</small></button>)}<Button variant="ghost" onClick={remove}>{t("删除当前对话", "Delete current chat")}</Button></div> : <>
      <div className="mobile-conversation-stream chat-stream">
        {!session.turns.length && !pending && <Card><h2>{t("今天想聊什么？", "What shall we talk about?")}</h2><p>{t("选择一个场景，或自由地用英语交流。", "Choose a scenario or start a free conversation.")}</p><div className="mobile-conversation-scenarios">{chatScenarios.map(s => <Button key={s.id} variant={s.id === session.scenario ? "primary" : "secondary"} onClick={() => setSessions(old => old.map(x => x.id === session.id ? { ...x, scenario: s.id } : x))}>{scenarioTitle(s.id)}</Button>)}</div></Card>}
        {session.turns.map((turn, index) => <React.Fragment key={index}><div className="bubble bubble--user">{turn.user}</div><div className="bubble bubble--ai">{turn.assistant}</div>{turn.corrections.length > 0 && <details className="mobile-conversation-feedback"><summary>{t("语言反馈", "Language feedback")} · {turn.corrections.length}</summary>{turn.corrections.map((c, i) => <div key={i}><del>{c.original}</del><strong>{c.correction}</strong><p>{c.note}</p></div>)}</details>}</React.Fragment>)}
        {pending && <><div className="bubble bubble--user">{pending}</div><Busy label={t("正在思考…", "Thinking…")} /></>}<div ref={end} />
      </div>
      <form className="mobile-conversation-composer" onSubmit={e => { e.preventDefault(); void send(); }}><textarea aria-label={t("消息", "Message")} placeholder={t("使用英语输入…", "Write in English…")} value={input} maxLength={8000} disabled={!!pending} onChange={e => setInput(e.target.value)} /><Button type="submit" disabled={!input.trim() || !!pending}>{t("发送", "Send")}</Button></form>
      {error && <div role="alert" className="error-note">{error}</div>}
    </>}
  </div>;
}
