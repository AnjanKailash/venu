// Shared UI pieces: speak/type box, feedback card, timers.

import { esc, toast } from "./util.js";
import { listen, engine, speak } from "./speech.js";
import { addCard, save } from "./store.js";

/**
 * A "speak or type" box. Renders into `el`. Calls onSubmit({text, words, seconds}).
 * Returns { setBusy(b), focus(), clear() }.
 */
export function speakBox(el, { placeholder = "Speak or type…", label = "Speak", onSubmit, autoSend = true, prefer } = {}) {
  const canSpeak = engine(prefer) !== "none";
  el.innerHTML = `
    <div class="speakbox">
      <textarea rows="3" placeholder="${esc(placeholder)}" aria-label="Your answer"></textarea>
      <div class="row">
        ${canSpeak ? `<button class="btn mic" type="button" aria-label="${esc(label)}"><span class="dot"></span><span class="t">${esc(label)}</span></button>` : ""}
        <button class="btn primary send" type="button">Send</button>
      </div>
      <p class="hint">${canSpeak ? "Tap the mic, speak, then tap Stop." : "Type, or use your keyboard's microphone."}</p>
    </div>`;
  const ta = el.querySelector("textarea");
  const mic = el.querySelector(".mic");
  const send = el.querySelector(".send");
  const hint = el.querySelector(".hint");
  let session = null, busy = false, last = { words: null, seconds: 0 };

  const submit = () => {
    const text = ta.value.trim();
    if (!text || busy) return;
    onSubmit({ text, words: last.words, seconds: last.seconds });
    last = { words: null, seconds: 0 };
  };
  send.onclick = submit;
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 700) { e.preventDefault(); submit(); } });

  if (mic) mic.onclick = async () => {
    if (session) { session.stop(); return; }
    try {
      const base = ta.value ? ta.value.trim() + " " : "";
      session = await listen({
        prefer,
        onPartial: (t) => { ta.value = base + t; },
        onFinal: ({ text, words, seconds }) => {
          session = null;
          ta.value = (base + text).trim();
          last = { words, seconds };
          if (autoSend && ta.value) submit();
        },
        onState: (s, err) => {
          mic.classList.toggle("rec", s === "listening");
          mic.querySelector(".t").textContent = s === "listening" ? "Stop" : s === "working" ? "…" : label;
          if (s === "denied") { hint.textContent = "Microphone blocked. Allow it in your browser settings, or type."; session = null; }
          if (s === "error") { session = null; toast(err?.message || "Couldn't hear that. Try again."); }
        },
      });
    } catch (e) { toast(e.message); session = null; }
  };

  return {
    setBusy(b) { busy = b; send.disabled = b; send.textContent = b ? "Thinking…" : "Send"; },
    clear() { ta.value = ""; },
    focus() { ta.focus(); },
    stop() { session?.stop(); },
  };
}

/** Correct → Natural → Polished card, with buttons to hear and save. */
export function feedbackHtml(fb) {
  if (!fb) return "";
  if (fb.ok && !(fb.fixes || []).length && (!fb.polished || fb.polished === fb.natural)) {
    return `<div class="fb ok"><b>Nicely said!</b>${fb.polished ? `<p class="pol">Polished: ${esc(fb.polished)} <button class="link hear" data-say="${esc(fb.polished)}">Hear</button></p>` : ""}</div>`;
  }
  const fixes = (fb.fixes || []).filter((f) => f && f.you && f.better);
  return `<div class="fb">
    ${fb.correct ? `<p><span class="tag">Correct</span> ${esc(fb.correct)}</p>` : ""}
    ${fb.natural ? `<p><span class="tag nat">Natural</span> ${esc(fb.natural)} <button class="link hear" data-say="${esc(fb.natural)}">Hear</button></p>` : ""}
    ${fb.polished ? `<p><span class="tag pol">Polished</span> ${esc(fb.polished)} <button class="link hear" data-say="${esc(fb.polished)}">Hear</button></p>` : ""}
    ${fb.note ? `<p class="note">${esc(fb.note)}</p>` : ""}
    ${fixes.length ? `<ul class="fixes">${fixes.map((f) => `<li><s>${esc(f.you)}</s> → <b>${esc(f.better)}</b>${f.why ? `<small>${esc(f.why)}</small>` : ""}</li>`).join("")}</ul>` : ""}
    ${fb.polished && fb.natural && fb.polished !== fb.natural ? `<button class="link star" data-front="${esc(fb.natural)}" data-back="${esc(fb.polished)}" data-why="${esc(fb.note || "")}">☆ Save polished line to flashcards</button>` : ""}
  </div>`;
}

/** Wire "Hear" and "Save" buttons inside a container (call once per container). */
export function wireCommon(root) {
  if (root._wired) return;
  root._wired = true;
  root.addEventListener("click", (e) => {
    const h = e.target.closest(".hear");
    if (h) { speak(h.dataset.say, { rate: h.dataset.rate ? +h.dataset.rate : undefined }); return; }
    const s = e.target.closest(".star");
    if (s && !s.disabled) {
      addCard({ kind: "phrase", front: s.dataset.front, back: s.dataset.back, why: s.dataset.why });
      save();
      s.disabled = true;
      s.textContent = "★ Saved to flashcards";
    }
  });
}

/** Count-up timer bound to an element. Returns {stop(), seconds()} */
export function timer(el, targetMin, onTick = () => {}) {
  let s = 0;
  const h = setInterval(() => {
    if (document.hidden) return;
    s++;
    onTick(1);
    if (el) {
      el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}${targetMin ? " / " + targetMin + ":00" : ""}`;
      el.classList.toggle("over", targetMin && s >= targetMin * 60);
    }
  }, 1000);
  return { stop: () => clearInterval(h), seconds: () => s };
}

export const loading = (msg = "Venu is thinking…") => `<p class="loading"><span class="spin"></span>${esc(msg)}</p>`;
