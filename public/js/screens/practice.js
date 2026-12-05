// Practice drills: flashcards, pronunciation, grammar in context, read & remember, phrase library.
// Most of these work without AI (unlimited and free).

import { $, esc, norm, words as toWords, similarity, toast, dayKey } from "../util.js";
import * as store from "../store.js";
import { review, dueCards, stats, MASTERED } from "../srs.js";
import { WORDS, GRAMMAR, PARAGRAPHS, PHRASES, PHRASE_CATS, SPOKEN } from "../content.js";
import { speak } from "../speech.js";
import { speakBox, wireCommon, feedbackHtml, loading } from "../ui.js";
import { ai } from "../api.js";
import { paragraphMessages, turnMessages } from "../prompts.js";
import { analyzeSpeech } from "../analyze.js";

const done = (opts, fallback = "#today") => (opts.onDone ? opts.onDone() : (location.hash = fallback));

/* ---------------- Flashcards ---------------- */
export function renderCards(view, opts = {}) {
  const st = store.get();
  const queue = dueCards(st.cards).slice(0, opts.max || 20);
  const s = stats(st.cards);
  if (!queue.length) {
    view.innerHTML = `<h1>Flashcards</h1>
      <p class="sub">${s.total ? `Nothing due right now. ${s.mastered} mastered, ${s.learning} learning.` : "No cards yet. Your mistakes and saved phrases will appear here."}</p>
      <div class="row">${opts.onDone ? `<button class="btn primary" id="next">Next step</button>` : ""}<a class="btn" href="#cards/all">Browse all cards</a></div>`;
    $("#next", view)?.addEventListener("click", () => done(opts));
    return;
  }
  let i = 0, right = 0;
  const show = () => {
    if (i >= queue.length) {
      store.save();
      view.innerHTML = `<h1>Flashcards done</h1><p class="sub">${right} of ${queue.length} right. Cards you missed come back tomorrow.</p>
        <div class="row"><button class="btn primary" id="next">${opts.onDone ? "Next step" : "Back"}</button></div>`;
      $("#next", view).onclick = () => done(opts);
      return;
    }
    const c = queue[i];
    const prompt = c.kind === "phrase" ? "Say it the polished way:" : c.kind === "word" ? "Say the word you were looking for:" : "Say this correctly:";
    view.innerHTML = `
      <div class="chat-head"><div><h1>Flashcards</h1><p class="sub">Card ${i + 1} of ${queue.length}${c.n > 1 ? ` · seen ${c.n}×` : ""}</p></div></div>
      <div class="flash">
        <p class="sub">${prompt}</p>
        <p class="front">${esc(c.front)}</p>
        <div id="answer" class="hidden"><p class="back">${esc(c.back)} <button class="link hear" data-say="${esc(c.back)}">Hear</button></p>${c.why ? `<p class="note">${esc(c.why)}</p>` : ""}</div>
      </div>
      <div id="box"></div>
      <div class="row" id="judge"></div>
      ${opts.onDone ? `<div class="row"><button class="link" id="skip">Skip to next step</button></div>` : ""}`;
    wireCommon(view);
    $("#skip", view)?.addEventListener("click", () => { store.save(); done(opts); });
    const reveal = (said) => {
      const ok = said ? similarity(said, c.back) >= 0.75 : null;
      $("#answer", view).classList.remove("hidden");
      $("#box", view).innerHTML = said ? `<p class="${ok ? "good" : "warn"}">${ok ? "Correct!" : "Close. Compare with the answer above."} <small>You said: “${esc(said)}”</small></p>` : "";
      $("#judge", view).innerHTML = `<button class="btn" data-r="0">Not yet</button><button class="btn primary" data-r="1">Got it</button>`;
      view.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => {
        const good = b.dataset.r === "1";
        review(c, good);
        if (good) { right++; store.addPoints(1); }
        if (c.box >= MASTERED) toast("Mastered! This card is retired.");
        store.addPractice({ sec: 0 });
        i++;
        store.save({ sync: false });
        show();
      }));
      if (ok !== null) speak(ok ? "Correct!" : c.back);
    };
    speakBox($("#box", view), { placeholder: "Say or type your answer…", label: "Answer", onSubmit: ({ text }) => reveal(text) });
    $("#judge", view).innerHTML = `<button class="link" id="show">Show answer</button>`;
    $("#show", view).onclick = () => reveal("");
  };
  show();
}

export function renderAllCards(view) {
  const st = store.get();
  const rows = [...st.cards].sort((a, b) => (b.n || 1) - (a.n || 1));
  view.innerHTML = `<h1>All flashcards</h1>
    <p class="sub">${rows.length} cards · ${rows.filter((c) => c.box >= MASTERED).length} mastered</p>
    <ul class="list">${rows.map((c) => `<li data-id="${c.id}"><div><s>${esc(c.front)}</s> → <b>${esc(c.back)}</b>${c.why ? `<small>${esc(c.why)}</small>` : ""}</div>
      <span class="chip">${c.box >= MASTERED ? "mastered" : "box " + c.box}</span><button class="link del" aria-label="Delete">Delete</button></li>`).join("") || "<li>No cards yet.</li>"}</ul>
    <a class="btn" href="#cards">Review due cards</a>`;
  view.querySelectorAll(".del").forEach((b) => (b.onclick = () => {
    const id = b.closest("li").dataset.id;
    st.cards = st.cards.filter((c) => c.id !== id);
    store.save();
    b.closest("li").remove();
  }));
}

/* ---------------- Pronunciation ---------------- */
export function renderWords(view, opts = {}) {
  const st = store.get();
  const lvl = st.profile.level;
  const pool = WORDS.filter((w) => w[4] <= lvl + 1);
  const order = pool.sort((a, b) => ((st.words[a[0]] || 0) >= 2) - ((st.words[b[0]] || 0) >= 2) || a[4] - b[4]);
  let i = 0;
  const show = () => {
    const w = order[i % order.length];
    const ok = st.words[w[0]] || 0;
    view.innerHTML = `
      <div class="chat-head"><div><h1>Pronunciation</h1><p class="sub">${order.filter((x) => (st.words[x[0]] || 0) >= 2).length} of ${order.length} words mastered</p></div></div>
      <div class="flash">
        <p class="word">${esc(w[0])}</p><p class="resp">${esc(w[1])}</p><p>${esc(w[2])}</p><p class="sub">“${esc(w[3])}”</p>
        <div class="row"><button class="btn hear" data-say="${esc(w[0])}" data-rate="0.7">Hear slowly</button><button class="btn hear" data-say="${esc(w[0])}">Hear it</button><button class="btn hear" data-say="${esc(w[3])}">Hear sentence</button></div>
        <p class="note">${ok >= 2 ? "Mastered" : `Said clearly ${ok} of 2 times`}</p>
      </div>
      <div id="res"></div><div id="box"></div>
      <div class="row"><button class="btn" id="nextw">Next word</button>${opts.onDone ? `<button class="btn primary" id="next">Next step</button>` : ""}</div>`;
    speakBox($("#box", view), {
      placeholder: "Say the word…", label: "Say it", prefer: "browser",
      onSubmit: ({ text }) => {
        const heard = norm(text);
        const good = [w[0], ...(w[5] || [])].some((x) => new RegExp("\\b" + norm(x) + "\\b").test(heard));
        if (good) { st.words[w[0]] = ok + 1; store.addPoints(1); }
        store.save({ sync: false });
        $("#res", view).innerHTML = good
          ? `<p class="good">Clear! I heard “${esc(text)}”.${st.words[w[0]] === 2 ? " Mastered!" : ""}</p>`
          : `<p class="warn">I heard “${esc(text)}”. Listen again: ${esc(w[2])}</p>`;
        speak(good ? "Clear!" : w[0], { rate: good ? undefined : 0.8 });
      },
    });
    $("#nextw", view).onclick = () => { i++; show(); };
    $("#next", view)?.addEventListener("click", () => done(opts));
  };
  show();
}

/* ---------------- Grammar in context ---------------- */
export function grammarForToday() {
  const st = store.get();
  const lvl = st.profile.level;
  const pool = GRAMMAR.filter((g) => g.level <= lvl + 1);
  return pool.find((g) => !(st.grammarDone[g.id] >= 2)) || pool[Math.floor(Date.now() / 864e5) % pool.length];
}

export function renderGrammar(view, opts = {}) {
  const g = opts.unit || grammarForToday();
  const items = [
    ...g.gaps.map(([q, a]) => ({ type: "gap", q, a })),
    ...g.transform.map(([q, a]) => ({ type: "tr", q, a })),
  ];
  let i = -1, good = 0;
  const para = esc(g.paragraph).replace(/\*\*(.+?)\*\*/g, "<mark>$1</mark>");
  const header = `<div class="chat-head"><div><h1>${esc(g.title)}</h1><p class="sub">Grammar in context</p></div></div>`;
  const step = () => {
    i++;
    if (i === 0) {
      view.innerHTML = `${header}<p class="rule">${esc(g.rule)}</p><div class="para">${para}</div>
        <div class="row"><button class="btn hear" data-say="${esc(g.paragraph.replace(/\*\*/g, ""))}">Hear it</button><button class="btn primary" id="go">Start the drill</button></div>`;
      $("#go", view).onclick = step;
      return;
    }
    if (i <= items.length) {
      const it = items[i - 1];
      view.innerHTML = `${header}<p class="sub">${i} of ${items.length + 1} · ${it.type === "gap" ? "Say the full sentence, filling the gap" : "Say it the better way"}</p>
        <p class="front">${esc(it.q)}</p><div id="res"></div><div id="box"></div>`;
      speakBox($("#box", view), {
        placeholder: "Say the whole sentence…", label: "Say it",
        onSubmit: ({ text }) => {
          const ok = it.type === "gap" ? norm(text).includes(norm(it.a)) : similarity(text, it.a) >= 0.7;
          if (ok) good++;
          $("#res", view).innerHTML = `<p class="${ok ? "good" : "warn"}">${ok ? "Correct!" : "Answer:"} <b>${esc(it.type === "gap" ? it.q.replace(/___(\s*\([^)]*\))?/, it.a) : it.a)}</b></p>
            <div class="row"><button class="btn primary" id="n">Next</button></div>`;
          $("#n", view).onclick = step;
          if (!ok) store.addCard({ kind: "grammar", front: it.q, back: it.type === "gap" ? it.q.replace(/___(\s*\([^)]*\))?/, it.a) : it.a, why: g.rule });
          speak(ok ? "Correct!" : it.a);
        },
      });
      return;
    }
    // Final: tell your own story using the structure (AI feedback if available).
    view.innerHTML = `${header}<p class="sub">Last step · your own words</p><p class="front">${esc(g.story)}</p><div id="res"></div><div id="box"></div>`;
    const box = speakBox($("#box", view), {
      placeholder: "Speak 3 sentences…", label: "Speak",
      onSubmit: async ({ text }) => {
        box.setBusy(true);
        const local = analyzeSpeech(text, { personal: store.get().profile.fillers });
        store.addPractice({ words: local.words, fillers: local.fillers, habits: local.habits.length });
        $("#res", view).innerHTML = loading();
        let fbHtml = "";
        try {
          const r = await ai("turn", turnMessages("warmup", [{ who: "venu", text: g.story + " (Practise: " + g.title + ")" }, { who: "you", text }]));
          fbHtml = feedbackHtml(r.fb);
          store.addFixesAsCards(r.fb?.fixes);
        } catch (e) { fbHtml = `<p class="note">${esc(e.message)}</p>`; }
        const st = store.get();
        st.grammarDone[g.id] = (st.grammarDone[g.id] || 0) + (good >= items.length - 1 ? 1 : 0);
        store.addPoints(good);
        store.save();
        $("#box", view).innerHTML = "";
        $("#res", view).innerHTML = `${fbHtml}<p class="sub">Drill score: ${good} of ${items.length}.</p>
          <div class="row"><button class="btn primary" id="fin">${opts.onDone ? "Next step" : "Done"}</button></div>`;
        wireCommon(view);
        $("#fin", view).onclick = () => done(opts);
      },
    });
  };
  step();
}

/* ---------------- Read & remember ---------------- */
export function renderRecall(view, opts = {}) {
  const p = store.get().profile;
  let para = null, stepN = 1, fade = 0, marks = null;
  const contentWords = (t) => [...new Set(toWords(t).filter((w) => w.length > 4))];

  const load = async () => {
    view.innerHTML = `<h1>Read & remember</h1>${loading("Writing a paragraph about your work…")}`;
    try {
      const r = await ai("paragraph", paragraphMessages(p.level, opts.focus || ""), { maxTokens: 500 });
      if (!r.text) throw new Error("empty");
      para = { title: r.title || "Today's paragraph", text: String(r.text) };
    } catch {
      const pool = PARAGRAPHS.filter((x) => x.level <= p.level + 1);
      para = pool[Math.floor(Date.now() / 864e5) % pool.length];
    }
    render();
  };

  const ws = () => para.text.split(/\s+/);
  const gap = (i) => stepN === 2 && (fade >= 3 || (fade === 2 && i % 3 !== 0) || (fade === 1 && i % 3 === 2));
  const paraHtml = () => ws().map((w, i) => {
    if (gap(i)) {
      const m = marks?.[i];
      return m == null ? `<span class="gap">${"_".repeat(Math.min(10, Math.max(3, w.length)))}</span>` : `<span class="${m ? "good" : "miss"}">${esc(w)}</span>`;
    }
    return marks && stepN === 1 && marks[i] === false ? `<span class="miss">${esc(w)}</span>` : esc(w);
  }).join(" ");

  const render = (resultHtml = "") => {
    const steps = ["Read it aloud", "Fill the gaps", "Say it from memory"];
    view.innerHTML = `
      <div class="chat-head"><div><h1>Read & remember</h1><p class="sub">${esc(para.title)}</p></div></div>
      <div class="steps">${steps.map((s, i) => `<button class="step ${stepN === i + 1 ? "on" : ""}" data-step="${i + 1}">${i + 1}. ${s}</button>`).join("")}</div>
      <div class="para ${stepN === 3 ? "blur" : ""}" aria-hidden="${stepN === 3}">${paraHtml()}</div>
      <div class="row"><button class="btn hear" data-say="${esc(para.text)}">Hear Venu read it</button>${stepN === 2 && fade < 3 ? `<button class="btn" id="more">Hide more words</button>` : ""}</div>
      <div id="res">${resultHtml}</div><div id="box"></div>
      <div class="row">${stepN < 3 ? `<button class="btn primary" id="nextStep">Next: ${steps[stepN]}</button>` : ""}${opts.onDone ? `<button class="btn ghost" id="skip">Next step</button>` : ""}</div>`;
    view.querySelectorAll("[data-step]").forEach((b) => (b.onclick = () => go(+b.dataset.step)));
    $("#more", view)?.addEventListener("click", () => { fade = Math.min(3, fade + 1); marks = null; render(); });
    $("#nextStep", view)?.addEventListener("click", () => go(stepN + 1));
    $("#skip", view)?.addEventListener("click", () => done(opts));
    speakBox($("#box", view), {
      placeholder: stepN === 3 ? "Tell it back in your own words…" : "Read it aloud…",
      label: stepN === 3 ? "Speak" : "Read aloud",
      prefer: "browser",
      onSubmit: ({ text, words, seconds }) => check(text, words, seconds),
    });
  };
  const go = (n) => { stepN = n; if (n === 2 && !fade) fade = 1; marks = null; render(); };

  const check = (text, words, seconds) => {
    const local = analyzeSpeech(text, { personal: p.fillers, wordsTimed: words, seconds });
    store.addPractice({ words: local.words, fillers: local.fillers });
    if (stepN < 3) {
      const heard = new Set(toWords(text));
      marks = ws().map((w) => { const n = norm(w); return !n || n.split(" ").every((x) => heard.has(x)); });
      const idx = ws().map((w, i) => i).filter((i) => stepN === 1 || gap(i));
      const got = idx.filter((i) => marks[i]).length;
      const pct = Math.round((got / Math.max(1, idx.length)) * 100);
      if (pct >= 85) store.addPoints(1);
      store.save({ sync: false });
      render(`<p class="${pct >= 85 ? "good" : "warn"}">${stepN === 1 ? `${pct}% of words came through clearly.` : `You filled ${got} of ${idx.length} gaps.`}</p>`);
      speak(pct >= 85 ? "Lovely!" : "Good try. Have another go.");
    } else {
      const stem = (w) => w.slice(0, 5);
      const target = [...new Set(contentWords(para.text).map(stem))];
      const heard = new Set(toWords(text).map(stem));
      const kept = target.filter((w) => heard.has(w));
      const pct = Math.round((kept.length / Math.max(1, target.length)) * 100);
      if (pct >= 50) store.addPoints(2);
      store.save();
      render(`<p class="${pct >= 50 ? "good" : "warn"}">You kept ${pct}% of the key words. ${pct >= 50 ? "Great memory!" : "Read it once more, then try again."}</p>
        ${Object.keys(local.fillers).length ? `<p class="note">Fillers: ${Object.entries(local.fillers).map(([k, v]) => `“${esc(k)}” ×${v}`).join(", ")}</p>` : ""}
        ${local.habits.map((h) => `<p class="note"><s>${esc(h.you)}</s> → <b>${esc(h.better)}</b></p>`).join("")}`);
      speak(pct >= 50 ? "Great memory!" : "Good effort. Try once more.");
    }
  };
  load();
}

/* ---------------- Phrase library ---------------- */
export function phraseOfDay() {
  const lvl = store.get().profile.level;
  const pool = PHRASES.filter((x) => x[1] <= lvl + 1);
  return pool[Math.floor(Date.now() / 864e5) % pool.length];
}

export function renderPhrases(view) {
  const st = store.get();
  const lvl = st.profile.level;
  let cat = "all";
  const render = () => {
    const list = PHRASES.filter((x) => (cat === "all" || x[0] === cat)).sort((a, b) => a[1] - b[1]);
    view.innerHTML = `<h1>Phrases & hooks</h1>
      <p class="sub">Most common first. Tap ☆ to practise a phrase as a flashcard.</p>
      <div class="chips scroll"><button class="chip ${cat === "all" ? "on" : ""}" data-c="all">All</button>${PHRASE_CATS.map(([id, n]) => `<button class="chip ${cat === id ? "on" : ""}" data-c="${id}">${esc(n)}</button>`).join("")}</div>
      <ul class="list">${list.map((x) => {
        const saved = st.cards.some((c) => c.back === x[2]);
        return `<li class="${x[1] > lvl + 1 ? "later" : ""}"><div><b>${esc(x[2])}</b><small>${esc(x[3])}${x[1] > lvl + 1 ? " · for later levels" : ""}</small></div>
          <button class="link hear" data-say="${esc(x[2])}">Hear</button><button class="link star" data-front="${esc("Polished way: " + x[3])}" data-back="${esc(x[2])}" ${saved ? "disabled" : ""}>${saved ? "★" : "☆"}</button></li>`;
      }).join("")}</ul>
      <h2>Spoken forms</h2>
      <ul class="list">${SPOKEN.map((s) => `<li><div><b>${esc(s[0])} → ${esc(s[1])}</b><small>“${esc(s[2])}” · ${esc(s[3])}</small></div><button class="link hear" data-say="${esc(s[2])}">Hear</button></li>`).join("")}</ul>`;
    view.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { cat = b.dataset.c; render(); }));
  };
  wireCommon(view);
  render();
}

export const todayKey = dayKey;
