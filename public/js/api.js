// Talking to Venu's server: config, Google sign-in, AI and transcription.

import { parseJson } from "./util.js";
import { get as getState } from "./store.js";

const SKEY = "venu.session";
let config = null;
let session = null; // {token, user}
let remainingCb = () => {};

export const onRemaining = (fn) => { remainingCb = fn; };

export async function loadConfig() {
  if (config) return config;
  const r = await fetch("/api/config");
  config = await r.json();
  return config;
}

export function loadSession() {
  try { session = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch { session = null; }
  return session;
}
export const getSession = () => session;
export function signOut() {
  session = null;
  try { localStorage.removeItem(SKEY); } catch {}
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch {}
}

export async function exchangeCredential(credential) {
  const r = await fetch("/api/auth", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential }),
  });
  const d = await r.json();
  if (!r.ok) throw Object.assign(new Error(d.message || d.error || "Sign-in failed"), { code: d.error });
  session = { token: d.token, user: d.user };
  try { localStorage.setItem(SKEY, JSON.stringify(session)); } catch {}
  if (d.remaining) remainingCb(d.remaining);
  return session;
}

function headers(extra = {}) {
  const h = { ...extra };
  if (session?.token) h.Authorization = "Bearer " + session.token;
  const k = getState().profile.ownKey;
  if (k) h["X-Groq-Key"] = k;
  return h;
}

async function handle(r) {
  const d = await r.json().catch(() => ({}));
  if (d.remaining) remainingCb(d.remaining);
  if (r.status === 401) {
    signOut();
    location.hash = "#signin";
    throw Object.assign(new Error("Please sign in again."), { code: "signed_out" });
  }
  if (r.status === 429) {
    const msg = d.error === "daily_limit"
      ? "You've used today's free AI time. Practice drills still work, and AI resets tomorrow."
      : "Venu is busy right now. Please try again in a minute.";
    throw Object.assign(new Error(msg), { code: d.error || "busy" });
  }
  if (!r.ok) throw Object.assign(new Error(d.message || "Something went wrong. Please try again."), { code: d.error });
  return d;
}

export async function me() {
  return handle(await fetch("/api/me", { headers: headers() }));
}

/** Ask the AI. Returns parsed JSON when json=true, else text. */
export async function ai(task, messages, { json = true, fast = false, maxTokens = 700 } = {}) {
  const r = await fetch("/api/ai", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ task, messages, json, fast, maxTokens }),
  });
  const d = await handle(r);
  if (!json) return d.text;
  const parsed = parseJson(d.text);
  if (!parsed) throw new Error("Venu got a bit confused. Please try again.");
  return parsed;
}

export async function transcribe(blob, seconds = 0) {
  const fd = new FormData();
  const ext = (blob.type.split("/")[1] || "webm").split(";")[0];
  fd.append("file", blob, "speech." + ext);
  fd.append("seconds", String(Math.round(seconds)));
  const r = await fetch("/api/transcribe", { method: "POST", headers: headers(), body: fd });
  return handle(r);
}

/* ---------- Google Identity Services ---------- */
let gisLoaded = null;
function loadGis() {
  if (gisLoaded) return gisLoaded;
  gisLoaded = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = res;
    s.onerror = () => rej(new Error("Couldn't load Google sign-in. Check your connection."));
    document.head.appendChild(s);
  });
  return gisLoaded;
}

/** Render the "Continue with Google" button into el; calls onDone(session). */
export async function renderGoogleButton(el, onDone, onError) {
  const cfg = await loadConfig();
  if (!cfg.googleClientId) {
    if (cfg.mockAuth) return false; // test mode: caller shows a mock button
    throw new Error("Sign-in isn't set up yet (GOOGLE_CLIENT_ID missing). See SETUP.md.");
  }
  await loadGis();
  google.accounts.id.initialize({
    client_id: cfg.googleClientId,
    auto_select: true,
    callback: async ({ credential }) => {
      try { onDone(await exchangeCredential(credential)); } catch (e) { onError(e); }
    },
  });
  google.accounts.id.renderButton(el, { theme: "filled_blue", size: "large", shape: "pill", text: "continue_with", width: 280 });
  try { google.accounts.id.prompt(); } catch {}
  return true;
}

/** Access token for the hidden Drive app folder (asks the user once). */
let driveToken = { value: "", exp: 0 };
let tokenClient = null;
export async function driveAccessToken({ interactive = false } = {}) {
  if (driveToken.value && Date.now() < driveToken.exp - 60_000) return driveToken.value;
  const cfg = await loadConfig();
  if (!cfg.googleClientId) throw new Error("Drive needs Google sign-in to be set up.");
  await loadGis();
  return new Promise((res, rej) => {
    tokenClient ||= google.accounts.oauth2.initTokenClient({
      client_id: cfg.googleClientId,
      scope: "https://www.googleapis.com/auth/drive.appdata",
      callback: () => {},
    });
    tokenClient.callback = (t) => {
      if (t.error) return rej(new Error(t.error));
      driveToken = { value: t.access_token, exp: Date.now() + (t.expires_in || 3600) * 1000 };
      res(t.access_token);
    };
    tokenClient.error_callback = (e) => rej(new Error(e?.type || "drive_denied"));
    tokenClient.requestAccessToken({ prompt: interactive ? "consent" : "", login_hint: session?.user?.email || "" });
  });
}
