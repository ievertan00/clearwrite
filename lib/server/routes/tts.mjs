import { register } from "../router.mjs";
import configLoader from "../../shared/config-loader.mjs";
import { reserveModelCall, isBudgetError } from "../llm/budget.mjs";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";

const MAX_TTS_TEXT_BYTES = 16 * 1024;
const MAX_AUDIO_BYTES = 16 * 1024 * 1024;

async function readAudio(response) {
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_AUDIO_BYTES) {
        await reader.cancel();
        throw Object.assign(new Error("TTS response exceeds limit"), { code: "TTS_RESPONSE_TOO_LARGE" });
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, size);
  } finally { reader.releaseLock(); }
}

function ttsConfig() {
  const config = configLoader.load();
  const t = config?.Tts || {};
  return {
    baseUrl: (t.BaseUrl || "http://localhost:8880").replace(/\/+$/, ""),
    voice: t.Voice || "af_heart",
    model: t.Model || "kokoro",
    format: t.Format || "wav",
    speed: typeof t.Speed === "number" ? t.Speed : 1.0,
    enabled: t.Enabled === true,
    stream: t.Stream === true,
  };
}

// Kokoro streams its WAV response with 0xFFFFFFFF chunk-size placeholders and
// extra chunks before `data`. Browsers reject this; rebuild a canonical header.
function normalizeWav(buf) {
  if (buf.length < 12 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return buf;
  }
  let fmt = null;
  let data = null;
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4);
    let size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === "data") {
      if (size === 0xffffffff || size === 0 || body + size > buf.length) size = buf.length - body;
      data = buf.subarray(body, body + size);
      break;
    }
    if (id === "fmt ") {
      if (body + size > buf.length) size = buf.length - body;
      fmt = buf.subarray(body, body + size);
    }
    if (size === 0xffffffff) break;
    off = body + size + (size % 2);
  }
  if (!fmt || !data) return buf;
  const out = Buffer.alloc(12 + 8 + fmt.length + 8 + data.length);
  let p = 0;
  out.write("RIFF", p); p += 4;
  out.writeUInt32LE(4 + 8 + fmt.length + 8 + data.length, p); p += 4;
  out.write("WAVE", p); p += 4;
  out.write("fmt ", p); p += 4;
  out.writeUInt32LE(fmt.length, p); p += 4;
  fmt.copy(out, p); p += fmt.length;
  out.write("data", p); p += 4;
  out.writeUInt32LE(data.length, p); p += 4;
  data.copy(out, p);
  return out;
}

export function registerTtsRoutes({ getConfig = ttsConfig, fetchSpeech = fetch } = {}) {
  register("POST", "/tts/stream", async (_req, res, { body }) => {
    const cfg = getConfig();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!cfg.enabled || !cfg.stream) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Streaming speech is not enabled" }));
      return;
    }
    if (!text || Buffer.byteLength(text) > MAX_TTS_TEXT_BYTES) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid speech text or text exceeds 16 KB" }));
      return;
    }
    const payload = { input: text };
    const reservation = reserveModelCall({ provider: "tts", taskType: "tts", payload, maxOutputTokens: 1 });
    const deadline = AbortSignal.timeout(120_000);
    const signal = reservation.signal ? AbortSignal.any([reservation.signal, deadline]) : deadline;
    const upstream = await fetchSpeech(`${cfg.baseUrl}/v1/audio/stream`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), signal, redirect: "error",
    });
    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel().catch(() => {});
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Streaming speech service unavailable" }));
      return;
    }
    let bytes = 0;
    const bound = new Transform({ transform(chunk, _encoding, callback) {
      bytes += chunk.length;
      if (bytes > MAX_AUDIO_BYTES) callback(new Error("Streaming audio exceeds limit"));
      else callback(null, chunk);
    } });
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" });
    await pipeline(Readable.fromWeb(upstream.body), bound, res, { signal });
  });
  register("POST", "/tts/speak", async (req, res, { body }) => {
    const cfg = getConfig();
    if (!cfg.enabled) {
      res.writeHead(503, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "TTS is not enabled" }));
      return;
    }

    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing 'text' field" }));
      return;
    }

    const voice = body.voice || cfg.voice;
    const speed = typeof body.speed === "number" ? body.speed : cfg.speed;
    const format = body.format || cfg.format;
    if (Buffer.byteLength(text) > MAX_TTS_TEXT_BYTES || typeof voice !== "string" || voice.length > 128 || !["wav", "mp3"].includes(format) || !Number.isFinite(speed ?? 1) || (speed ?? 1) < 0.25 || (speed ?? 1) > 4) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid speech parameters or text exceeds 16 KB" }));
      return;
    }
    const payload = { model: cfg.model, input: text, voice, response_format: format, speed };

    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await new Promise((r) => setTimeout(r, 1000));
      const reservation = reserveModelCall({ provider: "tts", taskType: "tts", payload, maxOutputTokens: 1 });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60000);
      try {
        const ttsRes = await fetchSpeech(`${cfg.baseUrl}/v1/audio/speech`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: reservation.signal ? AbortSignal.any([reservation.signal, controller.signal]) : controller.signal,
          redirect: "error",
        });

        if (!ttsRes.ok) {
          await ttsRes.body?.cancel().catch(() => {});
          lastError = { status: 502, message: "TTS service returned an unsuccessful response" };
          clearTimeout(timer);
          if (ttsRes.status < 500) break;
          continue;
        }

        let audioBuffer = await readAudio(ttsRes);
        if (format === "wav" || format == null) audioBuffer = normalizeWav(audioBuffer);
        const contentType = format === "mp3" ? "audio/mpeg" : "audio/wav";

        clearTimeout(timer);
        res.writeHead(200, {
          "Content-Type": contentType,
          "Content-Length": audioBuffer.length,
          "Cache-Control": "no-store",
        });
        res.end(audioBuffer);
        return;
      } catch (err) {
        clearTimeout(timer);
        if (isBudgetError(err)) throw err;
        if (reservation.signal?.aborted) throw err;
        if (err?.code === "TTS_RESPONSE_TOO_LARGE") {
          lastError = { status: 502, message: "TTS response exceeds the audio size limit" };
          break;
        }
        if (err?.name === "AbortError") {
          lastError = { status: 504, message: "TTS request timed out" };
        } else {
          lastError = { status: 502, message: "Cannot reach TTS service" };
        }
      }
    }
    res.writeHead(lastError.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: lastError.message }));
  });
}
