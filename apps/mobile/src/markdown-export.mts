export const MAX_MARKDOWN_BYTES = 8 * 1024 * 1024;
export type ExportStartResult = "native-pending" | "download-started" | "unavailable" | "rejected";
type ExportBridge = { saveMarkdown?: (filename: string, markdown: string) => boolean };

export function startMarkdownExport(filename: string, markdown: string, bridge: ExportBridge | undefined, download: (filename: string, markdown: string) => void): ExportStartResult {
  if (!/^[a-zA-Z0-9_-]{1,80}\.md$/.test(filename) || !markdown.trim() || new TextEncoder().encode(markdown).byteLength > MAX_MARKDOWN_BYTES) return "rejected";
  if (bridge) {
    // Older Android shells cannot handle browser blob downloads reliably.
    if (typeof bridge.saveMarkdown !== "function") return "unavailable";
    try { return bridge.saveMarkdown(filename, markdown) ? "native-pending" : "rejected"; }
    catch { return "rejected"; }
  }
  try { download(filename, markdown); return "download-started"; }
  catch { return "rejected"; }
}

export function downloadMarkdown(filename: string, markdown: string): void {
  const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = filename;
  document.body.append(link);
  try { link.click(); }
  finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
