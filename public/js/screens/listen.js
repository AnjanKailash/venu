// Listen mode (record → review) and Live helper (silent word suggestions during calls).

import { $, esc, toast, fmtTime } from "../util.js";
import * as store from "../store.js";
import { ai } from "../api.js";
import { listen, micLevel, hasBrowserStt, hasRecorder, stopSpeaking, speak } from "../speech.js";
import { analyzeSpeech, looksStuck, countFillers } from "../analyze.js";
import { listenMessages, suggestMessages } from "../prompts.js";
import { wireCommon, loading } from "../ui.js";

export function renderListenHub(view) {
  view.innerHTML = `
    <h1>Listen</h1>
    <div class="cards-grid">
      <a class="tile big" href="#listen/record"><h3>Record & review</h3>
        <p>Speak, rehearse, or record a personal call. Venu shows where you paused, the words you were searching for, your fillers and better ways to say it.</p></a>
      <a class="tile" href="#listen/live"><h3>Live helper</h3>
        <p>For calls on your laptop with headphones. When you get stuck, three word ideas appear quietly on screen.</p></a>
    </div>
    <p class="note">Audio is never stored. It's turned into text, analysed, then deleted.</p>`;
}

/* ---------------- Record & review ---------------- */
export function renderRecord(view) {
  if (!hasRecorder) {
    view.innerHTML = `<h1>Record & review</h1><p>This browser can't record audio. Try Chrome on Android or a laptop.</p>`;
    return;
  }
  const p = store.get().profile;
  view.innerHTML = `
    <h1>Record & review</h1>
    <p class="sub">Up to 2 hours. Wear headphones on calls so Venu hears mostly you.</p>
    <div class="recorder"><button class="bigmic" id="rec" aria-label="Start recording"><span></span></button>
      <p class="timer" id="t">0:00</p><p class="sub" id="st">Tap to start</p></div>
    <div id="out"></div>`;
  wireCommon(view);
  let session = null, h = null, s = 0;
  const btn = $("#rec", view);
  btn.onclick = async () => {
    if (session) { session.stop(); clearInterval(h); return; }
    s = 0;
    try {
      session = await listen({
        prefer: "server",
        onState: (state, err) => {
          btn.classList.toggle("rec", state === "listening");
          $("#st", view).textContent = state === "listening" ? "Listening… tap to stop" : state === "working" ? "Transcribing…" : "Tap to start";
          if (state === "error") { toast(err?.message || "Couldn't process the audio."); session = null; }
        },
        onFinal: (r) => { session = null; review(r); },
      });
      h = setInterval(() => {
        s++;
        $("#t", view).textContent = fmtTime(s);
        if (s >= 7200) { session?.stop(); clearInterval(h); }
      }, 1000);
    } catch (e) { toast(e.message); }
  };

  const review = async ({ text, words, seconds }) => {
    const out = $("#out", view);
    if (!text) { out.innerHTML = `<p class="warn">I couldn't hear any speech. Try again closer to the mic.</p>`; return; }
    const local = analyzeSpeech(text, { personal: p.fillers, wordsTimed: words, seconds });
    store.addPractice({ sec: Math.round(seconds), words: local.words, fillers: local.fillers, habits: local.habits.length });
    store.save();
    let marked = text;
    if (words?.length) {
      const pauseAt = new Map(local.pauses.map((x) => [x.at, x.gap]));
      marked = words.map((w) => w.word + (pauseAt.has(w.end) ? ` [pause ${pauseAt.get(w.end)}s]` : "")).join(" ");
    }
    out.innerHTML = `
      <div class="stats">
        <div><b>${fmtTime(seconds)}</b><span>length</span></div>
        <div><b>${local.wpm ?? "–"}</b><span>words/min</span></div>
        <div><b>${local.pauses.length}</b><span>long pauses</span></div>
        <div><b>${local.fillerTotal}</b><span>fillers</span></div>
      </div>
      ${local.fillerTotal ? `<div class="chips">${Object.entries(local.fillers).map(([k, v]) => `<span class="chip warn">“${esc(k)}” ×${v}</span>`).join("")}</div>` : ""}
      ${local.habits.map((x) => `<p class="note"><s>${esc(x.you)}</s> → <b>${esc(x.better)}</b> <small>${esc(x.why)}</small></p>`).join("")}
      <div id="ai">${loading("Finding where you got stuck…")}</div>
      <details><summary>Show transcript</summary><p class="transcript">${esc(marked)}</p></details>`;
    try {
      const r = await ai("listen", listenMessages(marked, local), { maxTokens: 1400 });
      let n = store.addFixesAsCards(r.fixes);
      for (const sMom of r.stuck || []) {
        if (!sMom?.guess) continue;
        const c = store.addCard({ kind: "word", front: `Stuck after “…${sMom.before}”`, back: sMom.guess + (sMom.alternatives?.length ? " (or " + sMom.alternatives.join(", ") + ")" : "") });
        if (c.card) n++;
      }
      store.save();
      $("#ai", view).innerHTML = `
        <p>${esc(r.summary || "")}</p>
        ${(r.stuck || []).length ? `<h3>Where you got stuck</h3><ul class="list">${r.stuck.map((x) => `<li><div>…${esc(x.before)} <b>→ ${esc(x.guess)}</b><small>Also: ${esc((x.alternatives || []).join(", "))}</small></div></li>`).join("")}</ul>` : ""}
        ${(r.fixes || []).length ? `<h3>Fixes</h3><ul class="fixes">${r.fixes.map((f) => `<li><s>${esc(f.you)}</s> → <b>${esc(f.better)}</b><small>${esc(f.why || "")}</small></li>`).join("")}</ul>` : ""}
        ${(r.polished || []).length ? `<h3>Say it polished</h3>${r.polished.map((x) => `<p class="pol">${esc(x.better)} <button class="link hear" data-say="${esc(x.better)}">Hear</button><br><small>${esc(x.note || "")}</small></p>`).join("")}` : ""}
        ${n ? `<p class="note">${n} new flashcards added.</p>` : ""}`;
      store.addPoints(2);
      store.save();
    } catch (e) {
      $("#ai", view).innerHTML = `<p class="note">${esc(e.message)}</p>`;
    }
  };
  return () => session?.stop();
}

/* ---------------- Live helper ---------------- */
export function renderLive(view) {
  if (!hasBrowserStt) {
    view.innerHTML = `<h1>Live helper</h1><p>The live helper needs Chrome or Edge on a laptop. You can still use <a href="#listen/record">Record & review</a> here.</p>`;
    return;
  }
  const p = store.get().profile;
  const gaps = { low: 2200, normal: 1500, high: 1100 };
  let sens = localStorage.getItem("venu.sens") || "normal";
  view.innerHTML = `
    <div class="chat-head"><div><h1>Live helper</h1><p class="sub">Laptop + headphones. Suggestions appear silently.</p></div><span class="timer" id="t">0:00</span></div>
    <div class="row"><label class="lbl" for="sens">Sensitivity</label>
      <select id="sens"><option value="low">Low (waits longer)</option><option value="normal">Normal</option><option value="high">High (faster)</option></select></div>
    <div class="live">
      <div class="sugs" id="sugs" aria-live="polite"><p class="sub">Suggestions will appear here when you pause or get stuck.</p></div>
      <p class="tail" id="tail"></p>
      <p class="nudge hidden" id="nudge"></p>
    </div>
    <div class="row"><button class="btn primary" id="go">Start live helper</button></div>
    <div id="sum"></div>`;
  $("#sens", view).value = sens;
  $("#sens", view).onchange = (e) => { sens = e.target.value; localStorage.setItem("venu.sens", sens); };

  let sess = null, meter = null, loop = null, clock = null, secs = 0;
  let text = "", lastChange = 0, level = 0, lastAskedLen = -1, busy = false;
  const moments = [];
  const fillerSeen = {};

  const stop = () => {
    sess?.stop(); meter?.stop(); clearInterval(loop); clearInterval(clock);
    sess = meter = null;
    $("#go", view).textContent = "Start live helper";
    const local = analyzeSpeech(text, { personal: p.fillers });
    store.addPractice({ sec: secs, words: local.words, fillers: local.fillers, habits: local.habits.length });
    moments.slice(0, 8).forEach((m) => store.addCard({ kind: "word", front: `Stuck after “…${m.before}”`, back: m.s.join(" / ") }));
    store.save();
    $("#sum", view).innerHTML = `<h3>Summary</h3>
      <p>You got stuck ${moments.length} time${moments.length === 1 ? "" : "s"}. ${local.fillerTotal ? `Fillers: ${Object.entries(local.fillers).map(([k, v]) => `“${esc(k)}” ×${v}`).join(", ")}.` : "No fillers. Excellent!"}</p>
      ${moments.length ? `<ul class="list">${moments.map((m) => `<li><div>…${esc(m.before)} → <b>${esc(m.s.join(" / "))}</b></div></li>`).join("")}</ul><p class="note">These words are now in your flashcards.</p>` : ""}`;
  };

  $("#go", view).onclick = async () => {
    if (sess) return stop();
    stopSpeaking();
    try {
      meter = await micLevel((v) => { level = v; });
      sess = await listen({
        prefer: "browser", continuous: true,
        onPartial: (t) => {
          if (t !== text) {
            text = t; lastChange = performance.now();
            $("#tail", view).textContent = "…" + t.slice(-160);
            const f = countFillers(t, p.fillers);
            for (const k of p.fillers.map((x) => x.toLowerCase())) {
              if ((f[k] || 0) > (fillerSeen[k] || 0)) {
                fillerSeen[k] = f[k];
                const n = $("#nudge", view);
                n.textContent = `“${k}” ×${f[k]}`;
                n.classList.remove("hidden");
                clearTimeout(n._h); n._h = setTimeout(() => n.classList.add("hidden"), 1500);
              }
            }
          }
        },
        onState: (s) => { if (s === "denied") { toast("Microphone blocked."); stop(); } },
      });
      $("#go", view).textContent = "Stop";
      secs = 0;
      clock = setInterval(() => { secs++; $("#t", view).textContent = fmtTime(secs); }, 1000);
      loop = setInterval(async () => {
        if (busy || !text || text.length === lastAskedLen) return;
        if (!looksStuck({ text, lastChangeMs: lastChange, nowMs: performance.now(), soundActive: level > 0.04 }, gaps[sens], p.fillers)) return;
        busy = true; lastAskedLen = text.length;
        try {
          const r = await ai("suggest", suggestMessages(text), { fast: true, maxTokens: 60 });
          const s = (r.s || []).slice(0, 3).map(String);
          if (s.length) {
            $("#sugs", view).innerHTML = s.map((x) => `<span class="sug">${esc(x)}</span>`).join("");
            moments.push({ before: text.split(" ").slice(-5).join(" "), s });
          }
        } catch {}
        busy = false;
      }, 300);
    } catch (e) { toast(e.message); stop(); }
  };
  return () => { if (sess) stop(); };
}

export { speak };
