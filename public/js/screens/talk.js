// Talk: buddy chat, debate, role-play and warm-up — one chat engine with different modes.

import { $, esc, toast, pick } from "../util.js";
import * as store from "../store.js";
import { ai } from "../api.js";
import { speak, stopSpeaking } from "../speech.js";
import { speakBox, feedbackHtml, wireCommon, timer, loading } from "../ui.js";
import { turnMessages, chatMessages, reviewMessages } from "../prompts.js";
import { analyzeSpeech } from "../analyze.js";
import { SCENARIOS, DEBATE_TOPICS, PRIORITIES } from "../content.js";

export function scenarioFor(profile, offset = 0) {
  const lvl = profile.level;
  let pool = SCENARIOS.filter((s) => profile.priorities.includes(s.pri) && s.level <= lvl + 1);
  if (!pool.length) pool = SCENARIOS.filter((s) => s.level <= lvl + 1);
  const day = Math.floor(Date.now() / 864e5);
  return pool[(day + offset) % pool.length];
}

export function renderTalkHub(view) {
  const p = store.get().profile;
  const sc = scenarioFor(p);
  view.innerHTML = `
    <h1>Talk with Venu</h1>
    <div class="cards-grid">
      <a class="tile big" href="#chat/buddy">
        <h3>Buddy chat</h3><p>Talk about anything: your day, work, cricket, ideas. Corrections ${p.corrections === "off" ? "are off" : p.corrections === "live" ? "come as you go" : "come at the end"}.</p></a>
      <a class="tile" href="#chat/roleplay">
        <h3>Role-play</h3><p>Today: <b>${esc(sc.title)}</b> with ${esc(sc.them)}.</p></a>
      <div class="tile">
        <h3>Debate</h3><p>Venu argues the other side. You defend yours.</p>
        <label class="lbl" for="topic">Topic</label>
        <select id="topic">${DEBATE_TOPICS.map((t) => `<option>${esc(t)}</option>`).join("")}<option value="__own">My own topic…</option></select>
        <input id="ownTopic" class="hidden" placeholder="Type your topic">
        <div class="row"><button class="btn" data-side="for">I'm for it</button><button class="btn" data-side="against">I'm against it</button></div>
      </div>
      <a class="tile" href="#chat/warmup"><h3>Quick warm-up</h3><p>Five relaxed minutes to get your English flowing.</p></a>
    </div>`;
  const sel = $("#topic", view), own = $("#ownTopic", view);
  sel.value = pick(DEBATE_TOPICS);
  sel.onchange = () => own.classList.toggle("hidden", sel.value !== "__own");
  view.querySelectorAll("[data-side]").forEach((b) => (b.onclick = () => {
    const topic = sel.value === "__own" ? own.value.trim() : sel.value;
    if (!topic) return toast("Type a topic first.");
    sessionStorage.setItem("venu.debate", JSON.stringify({ topic, side: b.dataset.side }));
    location.hash = "#chat/debate";
  }));
}

/**
 * Run a conversation. opts: { mode: buddy|warmup|roleplay|debate, minutes, onDone(summary) }
 */
export function runChat(view, opts = {}) {
  const st = store.get();
  const p = st.profile;
  const mode = opts.mode || "buddy";
  const live = mode !== "buddy" || p.corrections === "live";
  const scenario = mode === "roleplay" ? scenarioFor(p, opts.offset || 0) : null;
  let debate = null;
  if (mode === "debate") {
    try { debate = JSON.parse(sessionStorage.getItem("venu.debate")); } catch {}
    debate ||= { topic: pick(DEBATE_TOPICS), side: "for" };
  }
  const titles = { buddy: "Buddy chat", warmup: "Warm-up chat", roleplay: "Role-play", debate: "Debate" };
  const sub = mode === "roleplay" ? `${scenario.title} · Venu plays ${scenario.them}`
    : mode === "debate" ? `“${debate.topic}” · you're ${debate.side === "for" ? "for" : "against"} it`
    : mode === "buddy" ? (live ? "Corrections as you go" : p.corrections === "off" ? "Just chatting" : "Corrections at the end") : "Get your English flowing";

  view.innerHTML = `
    <div class="chat-head"><div><h1>${titles[mode]}</h1><p class="sub">${esc(sub)}</p></div><span class="timer" id="t">0:00</span></div>
    <div class="log" id="log" aria-live="polite"></div>
    <div id="box"></div>
    <div class="row end-row"><button class="btn ghost" id="end">${opts.onDone ? "Done, next step" : "End & review"}</button></div>`;
  const log = $("#log", view);
  wireCommon(view);
  const turns = [];
  const userTexts = [];
  const tm = timer($("#t", view), opts.minutes, (s) => store.addPractice({ sec: s }));
  let saveTick = setInterval(() => store.save({ sync: false }), 30000);

  const add = (html, cls = "") => {
    const d = document.createElement("div");
    d.className = "msg " + cls;
    d.innerHTML = html;
    log.appendChild(d);
    d.scrollIntoView({ behavior: "smooth", block: "end" });
    return d;
  };
  const venuSays = (text) => {
    turns.push({ who: "venu", text });
    add(`<span class="who">${mode === "roleplay" ? esc(scenario.them) : "Venu"}</span>${esc(text)} <button class="link hear" data-say="${esc(text)}">Replay</button>`, "venu");
    speak(text);
  };

  const box = speakBox($("#box", view), {
    placeholder: mode === "debate" ? "Make your point…" : "Your reply…",
    onSubmit: async ({ text, words, seconds }) => {
      box.clear();
      turns.push({ who: "you", text });
      userTexts.push(text);
      const local = analyzeSpeech(text, { personal: p.fillers, wordsTimed: words, seconds });
      store.addPractice({ words: local.words, fillers: local.fillers, habits: local.habits.length });
      const fill = Object.entries(local.fillers).filter(([k]) => p.fillers.map((x) => x.toLowerCase()).includes(k) || ["um", "uh", "umm", "basically", "actually"].includes(k));
      const you = add(`<span class="who">You</span>${esc(text)}${fill.length ? `<span class="chips">${fill.map(([k, v]) => `<span class="chip warn">“${esc(k)}” ×${v}</span>`).join("")}</span>` : ""}`, "you");
      const wait = add(loading(), "venu thinking");
      box.setBusy(true);
      try {
        if (live) {
          const r = await ai(mode === "debate" ? "debate" : "turn", turnMessages(mode, turns, { scenario, topic: debate?.topic, side: debate?.side }));
          wait.remove();
          if (r.fb) {
            you.insertAdjacentHTML("afterend", `<div class="msg fbwrap">${feedbackHtml(r.fb)}</div>`);
            const n = store.addFixesAsCards(r.fb.fixes);
            if (r.fb.ok && local.words >= 8) store.addPoints(1);
            if (n) toast(`${n} new flashcard${n > 1 ? "s" : ""} from your mistakes`);
          }
          venuSays(String(r.reply || "Tell me more."));
        } else {
          const r = await ai("chat", chatMessages(turns, store.get().notes));
          wait.remove();
          venuSays(String(r.reply || "Tell me more."));
          if (r.remember) {
            const chip = add(`Remember this for next time? <b>${esc(r.remember)}</b> <button class="link yes">Yes</button> <button class="link no">No</button>`, "remember");
            chip.querySelector(".yes").onclick = () => { store.get().notes.push({ text: String(r.remember).slice(0, 160), at: Date.now() }); store.save(); chip.remove(); toast("Saved. You can edit notes in Settings."); };
            chip.querySelector(".no").onclick = () => chip.remove();
          }
          if (local.words >= 8 && !local.habits.length) store.addPoints(1);
        }
        store.save();
      } catch (e) {
        wait.remove();
        add(esc(e.message), "error");
      }
      box.setBusy(false);
    },
  });

  // Opening line from Venu
  (async () => {
    const wait = add(loading("Venu is getting ready…"), "venu thinking");
    try {
      const r = live
        ? await ai(mode === "debate" ? "debate" : "turn", turnMessages(mode, [], { scenario, topic: debate?.topic, side: debate?.side }))
        : await ai("chat", chatMessages([], store.get().notes));
      wait.remove();
      if (r.scene) add(`<b>Scene:</b> ${esc(r.scene)}`, "scene");
      venuSays(String(r.reply || "Hi! How's your day going?"));
    } catch (e) {
      wait.remove();
      add(esc(e.message), "error");
    }
  })();

  const finish = async () => {
    box.stop();
    stopSpeaking();
    tm.stop();
    clearInterval(saveTick);
    store.save();
    const needsReview = userTexts.length && (mode === "debate" || mode === "roleplay" || (mode === "buddy" && p.corrections === "end"));
    if (!needsReview) { opts.onDone ? opts.onDone() : (location.hash = "#talk"); return; }
    $("#box", view).innerHTML = "";
    $("#end", view).disabled = true;
    const wait = add(loading("Preparing your review…"), "venu thinking");
    try {
      const r = await ai("review", reviewMessages(mode === "buddy" ? "chat" : mode, turns, { topic: debate?.topic }), { maxTokens: 1200 });
      wait.remove();
      const n = store.addFixesAsCards(r.fixes);
      const sc = r.scores || {};
      add(`<h3>Your review</h3>
        <p>${esc(r.summary || "")}</p>
        ${(r.strengths || []).length ? `<p><b>Strengths:</b> ${r.strengths.map(esc).join(" · ")}</p>` : ""}
        ${Object.keys(sc).length ? `<div class="chips">${Object.entries(sc).map(([k, v]) => `<span class="chip">${esc(k)} ${esc(v)}/10</span>`).join("")}</div>` : ""}
        ${(r.fixes || []).length ? `<ul class="fixes">${r.fixes.map((f) => `<li><s>${esc(f.you)}</s> → <b>${esc(f.better)}</b><small>${esc(f.why || "")}</small></li>`).join("")}</ul>` : ""}
        ${(r.polished || []).map((x) => `<p class="pol">${esc(x.better)} <button class="link hear" data-say="${esc(x.better)}">Hear</button><br><small>${esc(x.note || "")}</small>
          <button class="link star" data-front="${esc(x.you)}" data-back="${esc(x.better)}" data-why="${esc(x.note || "")}">☆ Save</button></p>`).join("")}
        ${n ? `<p class="note">${n} mistake${n > 1 ? "s" : ""} added to your flashcards.</p>` : ""}
        <div class="row"><button class="btn primary" id="cont">${opts.onDone ? "Next step" : "Done"}</button></div>`, "review");
      if ((sc.clarity || 0) >= 7) store.addPoints(2);
      store.save();
      $("#cont", view).onclick = () => (opts.onDone ? opts.onDone() : (location.hash = "#talk"));
      speak(r.summary || "");
    } catch (e) {
      wait.remove();
      add(esc(e.message) + ` <button class="link" onclick="location.hash='#talk'">Back</button>`, "error");
    }
  };
  $("#end", view).onclick = finish;

  return () => { box.stop(); stopSpeaking(); tm.stop(); clearInterval(saveTick); };
}

export const priorityLabel = (id) => PRIORITIES.find((x) => x[0] === id)?.[1] || id;
