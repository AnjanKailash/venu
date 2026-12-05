// AI relay: Groq (open models) first, lighter Groq model next, Cloudflare Workers AI last.
// The browser builds the prompts; this file only forwards them safely.

import { mockChat, mockTranscribe } from "./mock.js";

const GROQ = "https://api.groq.com/openai/v1";
const CF_TEXT_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const CF_STT_MODEL = "@cf/openai/whisper";
const FILLER_PROMPT =
  "Umm, so, like, I was, uh, thinking we could, you know, push the release. Hmm, what do you say?";

export const isMock = (env) => String(env.MOCK_AI || "") === "1";

function models(env) {
  return {
    main: env.MODEL_MAIN || "openai/gpt-oss-120b",
    fast: env.MODEL_FAST || "llama-3.1-8b-instant",
    stt: env.MODEL_STT || "whisper-large-v3-turbo",
  };
}

async function groqChat(key, model, messages, { json, maxTokens }) {
  const body = { model, messages, temperature: 0.7, max_tokens: maxTokens };
  if (json) body.response_format = { type: "json_object" };
  if (model.startsWith("openai/gpt-oss")) body.reasoning_effort = "low";
  const r = await fetch(GROQ + "/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const err = new Error("Groq " + r.status);
    err.status = r.status;
    err.detail = (await r.text()).slice(0, 300);
    throw err;
  }
  const d = await r.json();
  return {
    text: d.choices?.[0]?.message?.content || "",
    tokens: d.usage?.total_tokens || 0,
    model,
    provider: "groq",
  };
}

async function cfChat(env, messages, { maxTokens }) {
  const d = await env.AI.run(CF_TEXT_MODEL, { messages, max_tokens: maxTokens });
  const text = d.response || "";
  return { text, tokens: Math.ceil((JSON.stringify(messages).length + text.length) / 4), model: CF_TEXT_MODEL, provider: "cloudflare" };
}

/** Returns {text, tokens, model, provider}. Tries fallbacks on rate limits or outages. */
export async function chat(env, { messages, json = false, fast = false, maxTokens = 700, task = "", userKey = "" }) {
  if (isMock(env)) return mockChat(task, messages);
  const m = models(env);
  const key = userKey || env.GROQ_API_KEY;
  maxTokens = Math.min(Math.max(64, Number(maxTokens) || 700), 2000);
  const order = fast ? [m.fast] : [m.main, m.fast];
  let lastErr;
  if (key) {
    for (const model of order) {
      try {
        return await groqChat(key, model, messages, { json, maxTokens });
      } catch (e) {
        lastErr = e;
        // 400 with json mode can happen on some models: retry once without it.
        if (e.status === 400 && json) {
          try { return await groqChat(key, model, messages, { json: false, maxTokens }); } catch (e2) { lastErr = e2; }
        }
        if (![400, 404, 413, 429, 500, 502, 503].includes(e.status)) break;
      }
    }
  }
  if (env.AI) {
    try { return await cfChat(env, messages, { maxTokens }); } catch (e) { lastErr = e; }
  }
  const err = new Error(lastErr?.status === 429 ? "busy" : "unavailable");
  err.status = lastErr?.status === 429 ? 429 : 503;
  throw err;
}

/** Speech to text with word timestamps. Returns {text, words:[{word,start,end}], duration}. */
export async function transcribe(env, file, { userKey = "", seconds = 0 } = {}) {
  if (isMock(env)) return mockTranscribe(seconds);
  const key = userKey || env.GROQ_API_KEY;
  if (key) {
    const fd = new FormData();
    fd.append("file", file, file.name || "speech.webm");
    fd.append("model", models(env).stt);
    fd.append("response_format", "verbose_json");
    fd.append("timestamp_granularities[]", "word");
    fd.append("timestamp_granularities[]", "segment");
    fd.append("language", "en");
    fd.append("prompt", FILLER_PROMPT);
    const r = await fetch(GROQ + "/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + key },
      body: fd,
    });
    if (r.ok) {
      const d = await r.json();
      return {
        text: d.text || "",
        words: (d.words || []).map((w) => ({ word: w.word, start: w.start, end: w.end })),
        duration: d.duration || seconds,
      };
    }
    if (r.status !== 429 && r.status < 500) {
      const err = new Error("Transcription failed");
      err.status = r.status;
      throw err;
    }
  }
  if (env.AI) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const d = await env.AI.run(CF_STT_MODEL, { audio: [...bytes] });
    return { text: d.text || "", words: d.words || [], duration: seconds };
  }
  const err = new Error("busy");
  err.status = 429;
  throw err;
}
