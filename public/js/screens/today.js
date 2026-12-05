// Today: dashboard and the guided 30-minute daily session.

import { $, esc } from "../util.js";
import * as store from "../store.js";
import { dueCards, stats } from "../srs.js";
import { LEVELS, LEVEL_UP_POINTS } from "../content.js";
import { phraseOfDay, renderCards, renderWords, renderGrammar, renderRecall, grammarForToday } from "./practice.js";
import { runChat } from "./talk.js";
import { wireCommon } from "../ui.js";
import { speak } from "../speech.js";

const greet = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

export function renderToday(view) {
  const st = store.get();
  const p = st.profile;
  const t = store.today();
  const due = dueCards(st.cards).length;
  const s = stats(st.cards);
  const ph = phraseOfDay();
  const mins = Math.floor(t.sec / 60);
  const fill = Object.entries(t.fillers).sort((a, b) => b[1] - a[1]).slice(0, 3);
  view.innerHTML = `
    <section class="hero">
      <p class="hello">${greet()}${p.name ? ", " + esc(p.name.split(" ")[0]) : ""}!</p>
      <h1>${t.session ? "Session done. Lovely work today." : "Ready for today's practice?"}</h1>
      <div class="ring" style="--p:${Math.min(100, Math.round((t.sec / 1800) * 100))}"><b>${mins}</b><span>of 30 min</span></div>
      <a class="btn primary big" href="#session">${t.session ? "Practise again" : "Start today's session"}</a>
      <p class="sub">Flashcards → warm-up → ${grammarDay() ? "grammar" : "pronunciation"} → read & remember → role-play</p>
    </section>
    <section class="grid3">
      <div class="stat"><b>${store.streak()}</b><span>day streak</span></div>
      <a class="stat" href="#cards"><b>${due}</b><span>cards due</span></a>
      <div class="stat"><b>${s.mastered}</b><span>mastered</span></div>
    </section>
    <section class="card level">
      <div class="row between"><div><small>Level ${p.level} of 4</small><h3>${esc(LEVELS[p.level - 1])}</h3></div>
      <small>${p.level < 4 ? `${p.points}/${LEVEL_UP_POINTS} to level ${p.level + 1}` : "Top level"}</small></div>
      <div class="bar"><i style="width:${p.level < 4 ? Math.round((p.points / LEVEL_UP_POINTS) * 100) : 100}%"></i></div>
    </section>
    <section class="card pod">
      <small>Phrase of the day</small>
      <p class="big-phrase">${esc(ph[2])}</p><p class="sub">${esc(ph[3])}</p>
      <div class="row"><button class="link hear" data-say="${esc(ph[2])}">Hear</button>
      <button class="link star" data-front="${esc("Polished way: " + ph[3])}" data-back="${esc(ph[2])}">☆ Practise</button></div>
    </section>
    ${fill.length ? `<section class="card"><small>Your fillers today</small><div class="chips">${fill.map(([k, v]) => `<span class="chip warn">“${esc(k)}” ×${v}</span>`).join("")}</div></section>` : ""}
    <h2>Practise anything</h2>
    <div class="cards-grid small">
      <a class="tile" href="#words"><h3>Pronunciation</h3><p>Tricky tech words</p></a>
      <a class="tile" href="#grammar"><h3>Grammar</h3><p>${esc(grammarForToday().title)}</p></a>
      <a class="tile" href="#recall"><h3>Read & remember</h3><p>Make sentences your own</p></a>
      <a class="tile" href="#phrases"><h3>Phrases & hooks</h3><p>Polished lines for meetings</p></a>
    </div>`;
  wireCommon(view);
}

const grammarDay = () => Math.floor(Date.now() / 864e5) % 2 === 0;

export function runSession(view, { onExit } = {}) {
  const steps = [
    { id: "cards", name: "Flashcards", run: (v, next) => renderCards(v, { onDone: next, max: 8 }) },
    { id: "warm", name: "Warm-up", run: (v, next) => runChat(v, { mode: "warmup", minutes: 5, onDone: next }) },
    grammarDay()
      ? { id: "grammar", name: "Grammar", run: (v, next) => renderGrammar(v, { onDone: next }) }
      : { id: "words", name: "Pronunciation", run: (v, next) => renderWords(v, { onDone: next }) },
    { id: "recall", name: "Read & remember", run: (v, next) => renderRecall(v, { onDone: next, focus: grammarDay() ? grammarForToday().title : "" }) },
    { id: "role", name: "Role-play", run: (v, next) => runChat(v, { mode: "roleplay", minutes: 10, onDone: next }) },
  ];
  let i = Number(sessionStorage.getItem("venu.step") || 0);
  if (i >= steps.length) i = 0;
  let cleanup = null;

  const show = () => {
    cleanup?.();
    cleanup = null;
    sessionStorage.setItem("venu.step", String(i));
    if (i >= steps.length) return finish();
    view.innerHTML = `<nav class="steps session">${steps.map((s, k) => `<span class="step ${k === i ? "on" : k < i ? "done" : ""}">${k + 1}. ${s.name}</span>`).join("")}</nav><div id="stepView"></div>
      <div class="row end-row"><button class="link" id="skipStep">Skip this step</button></div>`;
    $("#skipStep", view).onclick = () => { store.save(); i++; show(); };
    const sv = $("#stepView", view);
    const r = steps[i].run(sv, () => { i++; show(); });
    if (typeof r === "function") cleanup = r;
    window.scrollTo(0, 0);
  };

  const finish = () => {
    sessionStorage.removeItem("venu.step");
    const t = store.today();
    const first = !t.session;
    t.session = true;
    const levelled = first ? store.addPoints(3) : false;
    store.save();
    const fill = Object.entries(t.fillers).sort((a, b) => b[1] - a[1]).slice(0, 3);
    view.innerHTML = `<section class="hero">
      <h1>Session complete!</h1>
      <p>${Math.floor(t.sec / 60)} minutes and ${t.words} words spoken today.</p>
      ${levelled ? `<p class="good">You've reached level ${store.get().profile.level}! Practice gets a little more challenging now.</p>` : ""}
      ${fill.length ? `<p class="sub">Fillers today: ${fill.map(([k, v]) => `“${esc(k)}” ×${v}`).join(", ")}</p>` : ""}
      <p class="sub">${dueCards(store.get().cards).length ? "Some cards are still due. Review them any time." : "Your mistakes from today will come back as flashcards tomorrow."}</p>
      <a class="btn primary big" href="#today">Back to Today</a></section>`;
    speak(levelled ? "Congratulations! You've reached a new level." : "Session complete. Well done!");
  };

  show();
  return () => cleanup?.();
}
