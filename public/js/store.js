// The user's data: kept on the device (localStorage, persistent) and synced to a hidden
// Venu folder in their own Google Drive as one small gzip file. Only what's needed is kept.

import { dayKey, gzip, gunzip } from "./util.js";
import { addCard as srsAdd } from "./srs.js";
import { LEVEL_UP_POINTS } from "./content.js";

const KEY = "venu.v1";
const DRIVE_FILE = "venu-data.json.gz";
const MAX_DAYS = 120;

export function blankState() {
  return {
    v: 1,
    updatedAt: 0,
    profile: {
      name: "", role: "", work: "", meetings: "", priorities: ["meetings", "us", "interview", "flow"],
      fillers: ["like", "what do you say"], level: 1, points: 0,
      voice: "", accent: "en-IN", rate: 1, personality: "warm", corrections: "end",
      stt: "auto", drive: false, onboarded: false, ownKey: "",
    },
    cards: [],
    days: {},
    notes: [],
    stars: [],
    words: {},
    grammarDone: {},
  };
}

let state = blankState();
const listeners = new Set();

export const get = () => state;
export const onChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = merge(blankState(), JSON.parse(raw));
  } catch {}
  try { navigator.storage?.persist?.(); } catch {}
  return state;
}

function merge(base, data) {
  return {
    ...base, ...data,
    profile: { ...base.profile, ...(data.profile || {}) },
  };
}

let saveTimer = null;
export function save({ sync = true } = {}) {
  state.updatedAt = Date.now();
  prune();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  listeners.forEach((fn) => { try { fn(state); } catch {} });
  if (sync && state.profile.drive) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => pushDrive().catch(() => {}), 4000);
  }
}

function prune() {
  const keys = Object.keys(state.days).sort();
  while (keys.length > MAX_DAYS) delete state.days[keys.shift()];
  if (state.notes.length > 40) state.notes = state.notes.slice(-40);
}

/* ---------- Daily stats ---------- */
export function today() {
  const k = dayKey();
  return (state.days[k] ||= { sec: 0, words: 0, fillers: {}, habits: 0, session: false });
}

export function addPractice({ sec = 0, words = 0, fillers = {}, habits = 0 } = {}) {
  const t = today();
  t.sec += sec;
  t.words += words;
  t.habits += habits;
  for (const [k, v] of Object.entries(fillers)) t.fillers[k] = (t.fillers[k] || 0) + v;
}

export function streak() {
  let n = 0;
  const d = new Date();
  const k = (x) => dayKey(x);
  if (!(state.days[k(d)]?.sec >= 300)) d.setDate(d.getDate() - 1);
  while (state.days[k(d)]?.sec >= 300) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------- Level points ---------- */
export function addPoints(n = 1) {
  const p = state.profile;
  p.points += n;
  let levelled = false;
  while (p.level < 4 && p.points >= LEVEL_UP_POINTS) {
    p.points -= LEVEL_UP_POINTS;
    p.level++;
    levelled = true;
  }
  return levelled;
}

/* ---------- Cards ---------- */
export function addCard(c) {
  const r = srsAdd(state.cards, c);
  return r;
}

export function addFixesAsCards(fixes = [], kind = "mistake") {
  let added = 0;
  for (const f of fixes || []) {
    if (!f) continue;
    const r = addCard({ kind, front: f.you, back: f.better, why: f.why || f.note || "" });
    if (r.card) added++;
  }
  return added;
}

/* ---------- Export / delete ---------- */
export function exportJson() {
  return JSON.stringify(state, null, 1);
}
export function wipe() {
  state = blankState();
  try { localStorage.removeItem(KEY); } catch {}
  listeners.forEach((fn) => fn(state));
}

/* ---------- Google Drive app-folder sync ---------- */
let driveTokenFn = null;
export const setDriveTokenProvider = (fn) => { driveTokenFn = fn; };
let driveFileId = null;

async function driveFetch(url, opts = {}) {
  if (!driveTokenFn) throw new Error("drive not ready");
  const token = await driveTokenFn();
  const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: "Bearer " + token } });
  if (!r.ok) throw new Error("drive " + r.status);
  return r;
}

async function findFile() {
  if (driveFileId) return driveFileId;
  const q = encodeURIComponent(`name='${DRIVE_FILE}'`);
  const r = await driveFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`);
  const { files } = await r.json();
  driveFileId = files?.[0]?.id || null;
  return driveFileId;
}

export async function pushDrive() {
  const body = await gzip(JSON.stringify(state));
  const id = await findFile();
  if (id) {
    await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, {
      method: "PATCH", headers: { "Content-Type": "application/gzip" }, body,
    });
  } else {
    const meta = { name: DRIVE_FILE, parents: ["appDataFolder"] };
    const fd = new FormData();
    fd.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" }));
    fd.append("file", new Blob([body], { type: "application/gzip" }));
    const r = await driveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", { method: "POST", body: fd });
    driveFileId = (await r.json()).id;
  }
  return true;
}

/** Pull from Drive; keep whichever copy is newer. Returns "pulled" | "pushed" | "same". */
export async function syncDrive() {
  const id = await findFile();
  if (!id) { await pushDrive(); return "pushed"; }
  const r = await driveFetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
  const remote = JSON.parse(await gunzip(new Uint8Array(await r.arrayBuffer())));
  if ((remote.updatedAt || 0) > (state.updatedAt || 0)) {
    const keepDrive = state.profile.drive;
    state = merge(blankState(), remote);
    state.profile.drive = keepDrive;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    listeners.forEach((fn) => fn(state));
    return "pulled";
  }
  if ((remote.updatedAt || 0) < (state.updatedAt || 0)) { await pushDrive(); return "pushed"; }
  return "same";
}

export async function deleteDriveCopy() {
  const id = await findFile();
  if (id) await driveFetch(`https://www.googleapis.com/drive/v3/files/${id}`, { method: "DELETE" });
  driveFileId = null;
}
