// Venu app shell: sign-in, onboarding, routing, header, settings.

import { $, esc, toast } from "./util.js";
import * as store from "./store.js";
import * as api from "./api.js";
import { PRIORITIES, LEVELS } from "./content.js";
import { listVoices, speak, hasBrowserStt, hasRecorder } from "./speech.js";
import { wireCommon } from "./ui.js";
import { renderToday, runSession } from "./screens/today.js";
import { renderTalkHub, runChat } from "./screens/talk.js";
import { renderAsk } from "./screens/ask.js";
import { renderListenHub, renderRecord, renderLive } from "./screens/listen.js";
import { renderCards, renderAllCards, renderWords, renderGrammar, renderRecall, renderPhrases } from "./screens/practice.js";
import { renderProgress } from "./screens/progress.js";

const view = $("#view");
let cleanup = null;

/* ---------- Header usage pill ---------- */
api.onRemaining((r) => {
  const pill = $("#usage");
  if (!pill) return;
  if (r.unlimited) { pill.textContent = "AI: unlimited"; pill.className = "pill"; return; }
  const min = Math.max(0, Math.round((r.tokens || 0) / 2000));
  pill.textContent = min > 0 ? `AI left today: ~${min} min` : "AI resets tomorrow";
  pill.className = "pill" + (min <= 3 ? " low" : "");
});

/* ---------- Routing ---------- */
const routes = {
  today: () => renderToday(view),
  session: () => runSession(view),
  talk: () => renderTalkHub(view),
  "chat/buddy": () => runChat(view, { mode: "buddy" }),
  "chat/warmup": () => runChat(view, { mode: "warmup", minutes: 5 }),
  "chat/roleplay": () => runChat(view, { mode: "roleplay", minutes: 10 }),
  "chat/debate": () => runChat(view, { mode: "debate" }),
  ask: () => renderAsk(view),
  listen: () => renderListenHub(view),
  "listen/record": () => renderRecord(view),
  "listen/live": () => renderLive(view),
  cards: () => renderCards(view),
  "cards/all": () => renderAllCards(view),
  words: () => renderWords(view),
  grammar: () => renderGrammar(view),
  recall: () => renderRecall(view),
  phrases: () => renderPhrases(view),
  progress: () => renderProgress(view),
  settings: () => renderSettings(view),
  signin: () => renderSignIn(view),
  welcome: () => renderWelcome(view),
};

function route() {
  cleanup?.();
  cleanup = null;
  const h = location.hash.replace(/^#/, "") || "today";
  const signedIn = !!api.getSession();
  if (!signedIn && h !== "signin") { location.hash = "#signin"; return; }
  if (signedIn && !store.get().profile.onboarded && h !== "welcome" && h !== "signin") { location.hash = "#welcome"; return; }
  const fn = routes[h] || routes.today;
  const bare = h === "signin" || h === "welcome";
  document.body.classList.toggle("bare", bare);
  const top = h.split("/")[0];
  document.querySelectorAll(".nav a").forEach((a) => {
    const t = a.getAttribute("href").slice(1);
    a.classList.toggle("on", t === top || (t === "today" && ["session", "cards", "words", "grammar", "recall", "phrases"].includes(top)) || (t === "talk" && top === "chat"));
  });
  view.innerHTML = "";
  window.scrollTo(0, 0);
  const r = fn();
  if (typeof r === "function") cleanup = r;
  view.focus({ preventScroll: true });
}

/* ---------- Sign in ---------- */
async function renderSignIn(v) {
  v.innerHTML = `
    <section class="signin">
      <div class="logo big" aria-hidden="true">${logoSvg()}</div>
      <h1>Venu</h1>
      <p class="tagline">Speak like music.</p>
      <p class="sub">Your friendly coach for polished, confident English at work.</p>
      <div id="gbtn" class="gbtn"></div>
      <p class="note" id="err"></p>
      <p class="fine">Venu saves your progress in a private folder in your own Google Drive. Audio is never stored.</p>
    </section>`;
  const done = (s) => {
    toast(`Welcome, ${s.user.name?.split(" ")[0] || "friend"}!`);
    location.hash = store.get().profile.onboarded ? "#today" : "#welcome";
  };
  const fail = (e) => { $("#err", v).textContent = e.code === "not_invited" ? e.message : e.message || "Sign-in failed."; };
  try {
    const ok = await api.renderGoogleButton($("#gbtn", v), done, fail);
    if (!ok) {
      $("#gbtn", v).innerHTML = `<input id="mockEmail" type="email" placeholder="Email (test mode)" value="tester@example.com"><button class="btn primary" id="mockGo">Continue (test mode)</button>`;
      $("#mockGo", v).onclick = async () => {
        try { done(await api.exchangeCredential("mock:" + $("#mockEmail", v).value.trim())); } catch (e) { fail(e); }
      };
    }
  } catch (e) { fail(e); }
}

/* ---------- Onboarding (one short screen) ---------- */
function renderWelcome(v) {
  const st = store.get();
  const p = st.profile;
  const u = api.getSession()?.user || {};
  if (!p.name) p.name = u.name || "";
  if (u.owner && !p.fillers.includes("what do you say")) p.fillers.push("what do you say");
  v.innerHTML = `
    <section class="welcome">
      <div class="logo" aria-hidden="true">${logoSvg()}</div>
      <h1>Hi${p.name ? " " + esc(p.name.split(" ")[0]) : ""}, I'm Venu.</h1>
      <p class="sub">Three quick questions so practice fits your work. You can change these any time.</p>
      <label class="lbl" for="w-role">What do you do?</label>
      <input id="w-role" value="${esc(p.role)}" placeholder="e.g. Senior Software Engineer">
      <label class="lbl" for="w-work">What do you work on? (keep it general)</label>
      <textarea id="w-work" rows="2" placeholder="e.g. ServiceNow upgrades, release deployment, change management, integrations">${esc(p.work)}</textarea>
      <label class="lbl">What should I help you with?</label>
      <div class="chips wrap" id="w-pri">${PRIORITIES.map(([id, n]) => `<button type="button" class="chip ${p.priorities.includes(id) ? "on" : ""}" data-id="${id}">${esc(n)}</button>`).join("")}</div>
      <label class="lbl">How comfortable are you speaking English at work?</label>
      <div class="chips wrap" id="w-lvl">${["I often get stuck", "I manage, with mistakes", "I'm fairly fluent", "I want to sound polished"].map((n, i) => `<button type="button" class="chip ${p.level === i + 1 ? "on" : ""}" data-l="${i + 1}">${n}</button>`).join("")}</div>
      <label class="check"><input type="checkbox" id="w-drive" checked> Back up my progress to my Google Drive (private Venu folder)</label>
      <button class="btn primary big" id="w-go">Let's start</button>
      ${!hasBrowserStt && !hasRecorder ? `<p class="note">Your browser can't use the microphone, so you'll type your answers. Chrome works best.</p>` : ""}
    </section>`;
  v.querySelectorAll("#w-pri .chip").forEach((b) => (b.onclick = () => b.classList.toggle("on")));
  v.querySelectorAll("#w-lvl .chip").forEach((b) => (b.onclick = () => { v.querySelectorAll("#w-lvl .chip").forEach((x) => x.classList.remove("on")); b.classList.add("on"); }));
  $("#w-go", v).onclick = async () => {
    p.role = $("#w-role", v).value.trim();
    p.work = $("#w-work", v).value.trim();
    const pri = [...v.querySelectorAll("#w-pri .chip.on")].map((b) => b.dataset.id);
    if (pri.length) p.priorities = pri;
    const l = v.querySelector("#w-lvl .chip.on");
    if (l) p.level = +l.dataset.l;
    p.onboarded = true;
    const wantDrive = $("#w-drive", v).checked;
    store.save({ sync: false });
    if (wantDrive) await enableDrive(true);
    speak(`Lovely to meet you${p.name ? ", " + p.name.split(" ")[0] : ""}! Let's start.`);
    location.hash = "#today";
  };
}

async function enableDrive(interactive) {
  try {
    const cfg = await api.loadConfig();
    if (!cfg.googleClientId) { toast("Drive backup needs Google sign-in set up."); return false; }
    await api.driveAccessToken({ interactive });
    store.get().profile.drive = true;
    const r = await store.syncDrive();
    store.save({ sync: false });
    toast(r === "pulled" ? "Restored your progress from Drive." : "Backed up to your Drive.");
    if (r === "pulled") route();
    return true;
  } catch (e) {
    toast("Drive backup is off for now. You can turn it on in Settings.");
    store.get().profile.drive = false;
    store.save({ sync: false });
    return false;
  }
}

/* ---------- Settings ---------- */
function renderSettings(v) {
  const st = store.get();
  const p = st.profile;
  const u = api.getSession()?.user || {};
  const voices = listVoices();
  v.innerHTML = `
    <h1>Settings</h1>
    <section class="card">
      <h3>You</h3>
      <p class="sub">${esc(u.email || "")}${u.owner ? " · owner" : ""}</p>
      <label class="lbl" for="s-name">Name</label><input id="s-name" value="${esc(p.name)}">
      <label class="lbl" for="s-role">Role</label><input id="s-role" value="${esc(p.role)}">
      <label class="lbl" for="s-work">What you work on</label><textarea id="s-work" rows="2">${esc(p.work)}</textarea>
      <label class="lbl" for="s-meet">Meetings you usually have</label><input id="s-meet" value="${esc(p.meetings)}" placeholder="e.g. stand-ups, US client calls, CAB reviews">
      <label class="lbl">Priorities</label>
      <div class="chips wrap" id="s-pri">${PRIORITIES.map(([id, n]) => `<button type="button" class="chip ${p.priorities.includes(id) ? "on" : ""}" data-id="${id}">${esc(n)}</button>`).join("")}</div>
      <label class="lbl" for="s-fill">Your filler words (comma separated)</label><input id="s-fill" value="${esc(p.fillers.join(", "))}">
      <label class="lbl" for="s-level">Level</label>
      <select id="s-level">${LEVELS.map((n, i) => `<option value="${i + 1}" ${p.level === i + 1 ? "selected" : ""}>${i + 1}. ${esc(n)}</option>`).join("")}</select>
    </section>
    <section class="card">
      <h3>Venu's voice & style</h3>
      <label class="lbl" for="s-accent">Accent</label>
      <select id="s-accent"><option value="en-IN">Indian English</option><option value="en-US">American</option><option value="en-GB">British</option></select>
      <label class="lbl" for="s-voice">Voice</label>
      <select id="s-voice"><option value="">Automatic</option>${voices.map((x) => `<option ${x.name === p.voice ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
      <label class="lbl" for="s-rate">Speed</label><input id="s-rate" type="range" min="0.7" max="1.2" step="0.05" value="${p.rate}">
      <button class="btn" id="s-test">Test voice</button>
      <label class="lbl" for="s-pers">Personality</label>
      <select id="s-pers"><option value="warm">Warm & cheerful</option><option value="calm">Calm & thoughtful</option><option value="witty">Witty & playful</option></select>
      <label class="lbl" for="s-corr">Corrections in buddy chat</label>
      <select id="s-corr"><option value="end">Summary at the end</option><option value="live">As I go</option><option value="off">Off, just chat</option></select>
      <label class="lbl" for="s-stt">Listening engine</label>
      <select id="s-stt"><option value="auto">Automatic (fastest)</option><option value="server">Venu (more accurate, catches fillers)</option><option value="browser">Browser (instant)</option></select>
    </section>
    <section class="card">
      <h3>Things Venu remembers</h3>
      <ul class="list" id="s-notes">${st.notes.map((n, i) => `<li><div>${esc(n.text)}</div><button class="link" data-del="${i}">Delete</button></li>`).join("") || "<li><small>Nothing yet. In buddy chat, Venu asks before remembering anything.</small></li>"}</ul>
    </section>
    <section class="card">
      <h3>Data & backup</h3>
      <label class="check"><input type="checkbox" id="s-drive" ${p.drive ? "checked" : ""}> Back up to my Google Drive (private Venu folder)</label>
      <div class="row"><button class="btn" id="s-sync">Sync now</button><button class="btn" id="s-export">Download my data</button></div>
      <details><summary>Boost (optional)</summary>
        <p class="sub">Want unlimited AI time? Paste your own free Groq key. It stays on your device.</p>
        <input id="s-key" type="password" placeholder="gsk_…" value="${esc(p.ownKey)}">
        <a href="https://console.groq.com/keys" target="_blank" rel="noopener">Get a free key</a>
      </details>
      <div class="row"><button class="btn danger" id="s-wipe">Delete my data</button><button class="btn" id="s-out">Sign out</button></div>
    </section>
    <button class="btn primary big" id="s-save">Save</button>
    <p class="fine">Venu v1 · <a href="#progress">Progress</a></p>`;
  $("#s-accent", v).value = p.accent;
  $("#s-pers", v).value = p.personality;
  $("#s-corr", v).value = p.corrections;
  $("#s-stt", v).value = p.stt;
  v.querySelectorAll("#s-pri .chip").forEach((b) => (b.onclick = () => b.classList.toggle("on")));
  const collect = () => {
    p.name = $("#s-name", v).value.trim();
    p.role = $("#s-role", v).value.trim();
    p.work = $("#s-work", v).value.trim();
    p.meetings = $("#s-meet", v).value.trim();
    const pri = [...v.querySelectorAll("#s-pri .chip.on")].map((b) => b.dataset.id);
    if (pri.length) p.priorities = pri;
    p.fillers = $("#s-fill", v).value.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    p.level = +$("#s-level", v).value;
    p.accent = $("#s-accent", v).value;
    p.voice = $("#s-voice", v).value;
    p.rate = +$("#s-rate", v).value;
    p.personality = $("#s-pers", v).value;
    p.corrections = $("#s-corr", v).value;
    p.stt = $("#s-stt", v).value;
    p.ownKey = $("#s-key", v).value.trim();
  };
  $("#s-test", v).onclick = () => { collect(); speak("Hi! I'm Venu. Let's make your English sound like music."); };
  $("#s-save", v).onclick = () => { collect(); store.save(); toast("Saved"); };
  v.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { st.notes.splice(+b.dataset.del, 1); store.save(); renderSettings(v); }));
  $("#s-drive", v).onchange = async (e) => {
    if (e.target.checked) { e.target.checked = await enableDrive(true); }
    else { p.drive = false; store.save({ sync: false }); toast("Drive backup off."); }
  };
  $("#s-sync", v).onclick = async () => {
    if (!p.drive) return toast("Turn on Drive backup first.");
    try { await api.driveAccessToken(); toast((await store.syncDrive()) === "pulled" ? "Restored from Drive." : "Synced."); } catch { toast("Sync failed. Try again."); }
  };
  $("#s-export", v).onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([store.exportJson()], { type: "application/json" }));
    a.download = "venu-data.json";
    a.click();
  };
  $("#s-wipe", v).onclick = async () => {
    if (!confirm("Delete all your Venu data from this device" + (p.drive ? " and your Drive" : "") + "? This can't be undone.")) return;
    if (p.drive) { try { await api.driveAccessToken(); await store.deleteDriveCopy(); } catch {} }
    store.wipe();
    api.signOut();
    location.hash = "#signin";
  };
  $("#s-out", v).onclick = () => { api.signOut(); location.hash = "#signin"; };
}

function logoSvg() {
  return `<svg viewBox="0 0 64 64" width="64" height="64"><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#0e7c86"/><stop offset="1" stop-color="#0b3d4a"/></linearGradient></defs>
    <rect x="4" y="27" width="56" height="10" rx="5" fill="url(#lg)" transform="rotate(-20 32 32)"/>
    <g fill="#f4c15d" transform="rotate(-20 32 32)"><circle cx="24" cy="32" r="2"/><circle cx="32" cy="32" r="2"/><circle cx="40" cy="32" r="2"/><circle cx="48" cy="32" r="2"/></g>
    <path d="M44 12c4 2 6 5 6 9M49 8c6 3 9 8 9 14" stroke="#f4c15d" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

/* ---------- Boot ---------- */
async function boot() {
  store.load();
  api.loadSession();
  store.setDriveTokenProvider(() => api.driveAccessToken());
  wireCommon(view);
  $("#logo").innerHTML = logoSvg();
  window.addEventListener("hashchange", route);
  route();
  if (api.getSession()) {
    api.me().catch(() => {});
    if (store.get().profile.drive) {
      api.driveAccessToken().then(() => store.syncDrive()).then((r) => { if (r === "pulled") route(); }).catch(() => {});
    }
  }
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
}
boot();
