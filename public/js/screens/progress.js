// Progress: streak, minutes, fillers trend, habits fixed, cards and level.

import { esc, dayKey } from "../util.js";
import * as store from "../store.js";
import { stats } from "../srs.js";
import { LEVELS } from "../content.js";

export function renderProgress(view) {
  const st = store.get();
  const p = st.profile;
  const s = stats(st.cards);
  const days = [];
  const d = new Date();
  for (let i = 13; i >= 0; i--) {
    const x = new Date(d); x.setDate(d.getDate() - i);
    const k = dayKey(x);
    const v = st.days[k] || { sec: 0, words: 0, fillers: {} };
    const f = Object.values(v.fillers || {}).reduce((a, b) => a + b, 0);
    days.push({ k, label: x.toLocaleDateString("en-IN", { day: "numeric", month: "short" }), min: Math.floor(v.sec / 60), per100: v.words ? Math.round((f / v.words) * 100) : null });
  }
  const week = days.slice(-7).reduce((a, b) => a + b.min, 0);
  const fillTotals = {};
  Object.values(st.days).forEach((v) => Object.entries(v.fillers || {}).forEach(([k, n]) => (fillTotals[k] = (fillTotals[k] || 0) + n)));
  const topFill = Object.entries(fillTotals).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mistakes = st.cards.filter((c) => c.kind === "mistake").sort((a, b) => (b.n || 1) - (a.n || 1)).slice(0, 8);

  view.innerHTML = `
    <h1>Your progress</h1>
    <section class="grid3">
      <div class="stat"><b>${store.streak()}</b><span>day streak</span></div>
      <div class="stat"><b>${week}</b><span>min this week</span></div>
      <div class="stat"><b>${s.mastered}</b><span>cards mastered</span></div>
    </section>
    <section class="card"><small>Level ${p.level} of 4</small><h3>${esc(LEVELS[p.level - 1])}</h3>
      <ol class="levels">${LEVELS.map((n, i) => `<li class="${i + 1 < p.level ? "did" : i + 1 === p.level ? "now" : ""}">${esc(n)}</li>`).join("")}</ol></section>
    <section class="card"><h3>Minutes, last 14 days</h3>
      <div class="bars">${days.map((x) => `<div class="b"><span>${esc(x.label)}</span><i style="width:${Math.min(100, (x.min / 30) * 100)}%"></i><em>${x.min}</em></div>`).join("")}</div></section>
    <section class="card"><h3>Fillers per 100 words</h3><p class="sub">Lower is better. Watch this number fall.</p>
      <div class="bars">${days.filter((x) => x.per100 !== null).map((x) => `<div class="b"><span>${esc(x.label)}</span><i class="warn" style="width:${Math.min(100, x.per100 * 5)}%"></i><em>${x.per100}</em></div>`).join("") || "<p class='sub'>Speak a little and this fills in.</p>"}</div>
      ${topFill.length ? `<div class="chips">${topFill.map(([k, v]) => `<span class="chip warn">“${esc(k)}” ×${v}</span>`).join("")}</div>` : ""}</section>
    <section class="card"><h3>Habits you're fixing</h3>
      ${mistakes.length ? `<ul class="fixes">${mistakes.map((c) => `<li><s>${esc(c.front)}</s> → <b>${esc(c.back)}</b><small>${c.box >= 5 ? "Fixed!" : `Seen ${c.n || 1}× · box ${c.box}`}</small></li>`).join("")}</ul>` : "<p class='sub'>Nothing yet. Venu will list your recurring mistakes here.</p>"}
      <a class="btn" href="#cards/all">All flashcards (${s.total})</a></section>`;
}
