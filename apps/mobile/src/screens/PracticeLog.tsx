import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { native, go, useApp, useRefresh } from "../core";
import { Badge, Busy, Button, Card, Empty, ErrorNote, Icon, RichText, Sheet } from "../ui";
import { parsePracticeLogEntries, practiceEntryMarkdown, type PracticeLogEntry, type PracticeLogResponse } from "../../../../lib/contracts/practice-log.mts";

const PAGE_SIZE = 10;

export function PracticeLogScreen() {
  const { t, lang, toast } = useApp();
  const [data, setData] = useState<PracticeLogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<PracticeLogEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const closeDetail = useCallback(() => setSelected(null), []);
  const reload = useCallback(() => setNonce(n => n + 1), []);
  useRefresh(reload);

  // Keep the full private log in memory, not persistent WebView cache storage.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setFailed(false); setData(null); setPage(0); setSelected(null);
    api.practiceLog(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setData(result); setLoading(false);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setFailed(true); setLoading(false);
    });
    return () => controller.abort();
  }, [nonce]);

  useEffect(() => {
    const complete = (event: Event) => {
      const state = (event as CustomEvent<string>).detail;
      setSaving(false);
      if (state === "saved") toast(t("Markdown 文件已保存", "Markdown file saved"));
      if (state === "failed") toast(t("无法保存文件，请重试", "Could not save the file. Try again."), "err");
    };
    window.addEventListener("igt:export-result", complete);
    return () => window.removeEventListener("igt:export-result", complete);
  }, [t, toast]);

  const entries = useMemo(() => parsePracticeLogEntries(data?.markdown || ""), [data]);
  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const visible = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const recordDate = (entry: PracticeLogEntry) => {
    const date = new Date(entry.timestamp);
    return Number.isNaN(date.getTime()) ? t("日期未记录", "Date not recorded") : date.toLocaleString(lang === "zh" ? "zh-CN" : "en", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  function save(filename: string, markdown: string) {
    const status = native.exportMarkdown(filename, markdown);
    if (status === "native-pending") setSaving(true);
    else if (status === "download-started") toast(t("已请求浏览器下载", "Download requested"));
    else if (status === "unavailable") toast(t("请更新安卓 APK 后再导出", "Update the Android APK to export files."), "err");
    else toast(t("无法开始导出，请检查记录大小（最大 8 MB）并重试", "Could not start export. Check the 8 MB size limit and try again."), "err");
  }

  return <div className="stack practice-log-screen">
    <Card>
      <div className="practice-log-toolbar">
        <div><p className="card-kicker">{t("已保存", "SAVED RECORDS")}</p><h3>{data ? data.count : "—"} {t("条练习记录", "practice entries")}</h3></div>
        <Button variant="secondary" icon="save" name="export-practice-log" disabled={!data?.markdown.trim() || saving} onClick={() => data && save("clearwrite-practice-log.md", data.markdown)}>{t("导出", "Export")}</Button>
      </div>
      <p className="card-note">{t("查看保存的答案和反馈，导出完整 Markdown 日志。", "Review saved answers and feedback, or export the complete Markdown log.")}</p>
    </Card>
    {loading ? <Busy /> : failed ? <ErrorNote message={t("无法读取练习日志", "Could not load the practice log.")} onRetry={reload} retryLabel={t("重试", "Retry")} />
      : !entries.length ? <Empty icon="list" title={t("暂无可显示的练习记录", "No practice entries to display")}
        hint={data?.markdown.trim() ? t("其他 Markdown 内容仍可通过导出查看。", "Other Markdown content remains available in the export.") : t("完成一次句子练习后，保存的记录会显示在这里。", "Saved sentence practice will appear here after an attempt.")}
        action={t("开始练习", "Start practice")} onAction={() => go("/practice")} /> : <>
        {data && entries.length !== data.count && <p className="card-note">{t("部分历史记录无法结构化显示，仍保留在完整导出中。", "Some historical entries cannot be displayed as cards; they remain in the complete export.")}</p>}
        <div className="stack stack--tight">
          {visible.map(entry => <button type="button" className="card practice-log-record" key={entry.id} onClick={() => setSelected(entry)}>
            <span className="practice-log-record-meta"><time dateTime={entry.timestamp}>{recordDate(entry)}</time>{entry.score !== null && <Badge tone="neutral">{t("得分", "Score")} {entry.score}/100</Badge>}</span>
            <span className="practice-log-record-prompt">{entry.fields.prompt || t("句子翻译", "Sentence translation")}</span>
            <span className="practice-log-record-answer"><span>{entry.fields.answer}</span><Icon name="forward" size={18} /></span>
          </button>)}
        </div>
        {pageCount > 1 && <div className="practice-log-pager"><Button variant="secondary" disabled={page <= 0} onClick={() => setPage(value => value - 1)}>{t("上一页", "Previous")}</Button><span>{page + 1} / {pageCount}</span><Button variant="secondary" disabled={page + 1 >= pageCount} onClick={() => setPage(value => value + 1)}>{t("下一页", "Next")}</Button></div>}
      </>}
    <Sheet open={!!selected} onClose={closeDetail} title={t("练习详情", "Practice details")} footer={selected && <div className="practice-log-sheet-actions">
      <Button variant="secondary" icon="save" name="export-practice-entry" disabled={saving} onClick={() => save("clearwrite-practice-entry.md", practiceEntryMarkdown(selected))}>{t("导出", "Export")}</Button>
      <Button icon="external" name="share-practice-entry" disabled={saving} onClick={() => {
        const text = practiceEntryMarkdown(selected);
        if (new TextEncoder().encode(text).byteLength > 128 * 1024) { toast(t("记录较长，请使用导出文件。", "This entry is large. Export it as a file instead."), "err"); return; }
        void native.share(text);
      }}>{t("分享", "Share")}</Button>
    </div>}>
      {selected && <div className="stack practice-log-detail">
        <div className="practice-log-record-meta"><time dateTime={selected.timestamp}>{recordDate(selected)}</time>{selected.score !== null && <Badge>{t("得分", "Score")} {selected.score}/100</Badge>}</div>
        <div className="practice-log-detail-meta">{([["context", t("场景", "Context")], ["difficulty", t("难度", "Difficulty")], ["style", t("风格", "Style")], ["hints", t("提示", "Hints used")], ["focus", t("语言重点", "Focus")], ["target", t("练习目标", "Target")]] as const).map(([key, label]) => selected.fields[key] && <span key={key}><span>{label}</span> {selected.fields[key]}</span>)}</div>
        {([["prompt", t("题目", "Prompt")], ["answer", t("你的答案", "Your answer")], ["corrected", t("修正答案", "Corrected answer")], ["reference", t("参考答案", "Reference answer")]] as const).map(([key, label]) => selected.fields[key] && <section key={key} className={`practice-log-detail-field${key === "reference" ? " practice-log-reference" : ""}`}><p className="card-kicker">{label}</p><p>{selected.fields[key]}</p></section>)}
        {([["feedback", t("反馈", "Feedback")], ["strengths", t("优点", "Strengths")], ["improvements", t("改进", "Improvements")], ["evidence", t("证据说明", "Evidence")]] as const).map(([key, label]) => <section key={key} className="practice-log-detail-field"><p className="card-kicker">{label}</p>{selected.fields[key] ? <RichText text={selected.fields[key] || ""} /> : <p className="card-note">{t("未记录", "Not recorded")}</p>}</section>)}
      </div>}
    </Sheet>
    <div className="hero-space" />
  </div>;
}
