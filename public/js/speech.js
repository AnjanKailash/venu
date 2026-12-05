// Voice in and out.
//  - speak(): browser voices (free, on device). Indian English by default.
//  - Listener: one interface over (a) browser speech recognition (instant) and
//    (b) recording + Whisper on the server (more accurate, keeps fillers and timings).

import { get as getState } from "./store.js";
import { transcribe } from "./api.js";

const SS = window.speechSynthesis;
let voices = [];
function loadVoices() { voices = SS ? SS.getVoices().filter((v) => /^en/i.test(v.lang)) : []; }
if (SS) { loadVoices(); SS.onvoiceschanged = loadVoices; }

export const listVoices = () => (loadVoices(), voices);

function pickVoice() {
  const p = getState().profile;
  const byName = voices.find((v) => v.name === p.voice);
  if (byName) return byName;
  const lang = (p.accent || "en-IN").toLowerCase();
  return voices.find((v) => v.lang.replace("_", "-").toLowerCase() === lang)
    || voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2))) || null;
}

export function speak(text, { rate } = {}) {
  return new Promise((resolve) => {
    if (!SS || !text) return resolve();
    SS.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/\*\*/g, ""));
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = rate || getState().profile.rate || 1;
    u.onend = u.onerror = () => resolve();
    SS.speak(u);
  });
}
export const stopSpeaking = () => { try { SS?.cancel(); } catch {} };

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const hasBrowserStt = !!Rec;
export const hasRecorder = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

/** Which engine to use: "browser" (fast) or "server" (Whisper, accurate). */
export function engine(prefer) {
  const s = prefer || getState().profile.stt || "auto";
  if (s === "server" && hasRecorder) return "server";
  if (s === "browser" && hasBrowserStt) return "browser";
  return hasBrowserStt ? "browser" : hasRecorder ? "server" : "none";
}

/**
 * Start listening. Callbacks: onPartial(text), onFinal({text, words, seconds}), onState(state).
 * Returns { stop() }.
 */
export async function listen({ onPartial = () => {}, onFinal = () => {}, onState = () => {}, prefer, continuous = false } = {}) {
  const mode = engine(prefer);
  stopSpeaking();
  if (mode === "none") throw new Error("Speaking isn't supported in this browser. Please type instead.");
  const t0 = performance.now();

  if (mode === "browser") {
    const r = new Rec();
    r.lang = "en-IN";
    r.interimResults = true;
    r.continuous = true;
    let finalText = "";
    let stopped = false;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript + " ";
        else interim += res[0].transcript;
      }
      onPartial((finalText + interim).trim());
    };
    r.onerror = (e) => { if (e.error === "not-allowed") onState("denied"); };
    r.onend = () => {
      if (!stopped && continuous) { try { r.start(); return; } catch {} }
      onState("idle");
      onFinal({ text: finalText.trim(), words: null, seconds: (performance.now() - t0) / 1000 });
    };
    r.start();
    onState("listening");
    return { stop: () => { stopped = true; try { r.stop(); } catch {} }, mode };
  }

  // Server mode: record compressed audio, send to Whisper when stopped.
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const type = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find((t) => MediaRecorder.isTypeSupported?.(t)) || "";
  const rec = new MediaRecorder(stream, { mimeType: type || undefined, audioBitsPerSecond: 24000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    const seconds = (performance.now() - t0) / 1000;
    onState("working");
    try {
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      const d = await transcribe(blob, seconds);
      onState("idle");
      onFinal({ text: d.text.trim(), words: d.words, seconds: d.duration || seconds });
    } catch (e) {
      onState("error", e);
    }
  };
  rec.start(1000);
  onState("listening");
  return { stop: () => { try { rec.stop(); } catch {} }, mode };
}

/** Microphone loudness meter (0..1) for the live helper. Returns {stop()}. */
export async function micLevel(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  const buf = new Uint8Array(an.fftSize);
  let on = true;
  (function loop() {
    if (!on) return;
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
    onLevel(Math.sqrt(sum / buf.length));
    requestAnimationFrame(loop);
  })();
  return { stop: () => { on = false; stream.getTracks().forEach((t) => t.stop()); ctx.close(); } };
}
