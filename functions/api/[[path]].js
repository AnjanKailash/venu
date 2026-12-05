// Venu API (Cloudflare Pages Function). Routes:
//   GET  /api/config      public settings for the app
//   POST /api/auth        Google ID token -> Venu session
//   GET  /api/me          who am I + today's remaining allowance
//   POST /api/ai          AI chat (prompts built by the app)
//   POST /api/transcribe  speech to text with word timings

import { verifyGoogleIdToken, signSession, verifySession, isAllowed, isOwner } from "../_lib/auth.js";
import { getUsage, addUsage, limitsFor, remaining } from "../_lib/usage.js";
import { chat, transcribe, isMock } from "../_lib/ai.js";

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const secret = (env) => env.SESSION_SECRET || (isMock(env) || env.MOCK_AUTH === "1" ? "dev-secret" : "");

async function currentUser(request, env) {
  const h = request.headers.get("Authorization") || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token || !secret(env)) return null;
  const s = await verifySession(token, secret(env));
  if (!s || !isAllowed(s.e, env)) return null;
  return { email: s.e, name: s.n || "", owner: isOwner(s.e, env) };
}

async function status(env, user) {
  const usage = await getUsage(env, user.email);
  return remaining(usage, limitsFor(env, user.owner));
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  try {
    if (route === "config" && request.method === "GET") {
      return json({
        googleClientId: env.GOOGLE_CLIENT_ID || "",
        mockAuth: env.MOCK_AUTH === "1",
        mockAi: isMock(env),
        version: "1.0.0",
      });
    }

    if (route === "auth" && request.method === "POST") {
      if (!secret(env)) return json({ error: "Server is missing SESSION_SECRET. See SETUP.md." }, 500);
      const { credential } = await request.json();
      let who;
      if (env.MOCK_AUTH === "1" && String(credential).startsWith("mock:")) {
        const email = String(credential).slice(5).toLowerCase();
        who = { email, name: email.split("@")[0], picture: "" };
      } else {
        if (!env.GOOGLE_CLIENT_ID) return json({ error: "Server is missing GOOGLE_CLIENT_ID. See SETUP.md." }, 500);
        try {
          who = await verifyGoogleIdToken(credential, env.GOOGLE_CLIENT_ID);
        } catch (e) {
          return json({ error: "bad_login", message: e.message }, 401);
        }
      }
      if (!isAllowed(who.email, env)) {
        return json({ error: "not_invited", message: "Venu is invite-only for now. Ask the owner to add your email." }, 403);
      }
      const token = await signSession({ e: who.email, n: who.name }, secret(env));
      const user = { email: who.email, name: who.name, picture: who.picture, owner: isOwner(who.email, env) };
      return json({ token, user, remaining: await status(env, user) });
    }

    const user = await currentUser(request, env);
    if (!user) return json({ error: "signed_out" }, 401);

    if (route === "me" && request.method === "GET") {
      return json({ user, remaining: await status(env, user) });
    }

    const userKey = (request.headers.get("X-Groq-Key") || "").trim();

    if (route === "ai" && request.method === "POST") {
      const raw = await request.text();
      if (raw.length > 80_000) return json({ error: "too_long" }, 413);
      const body = JSON.parse(raw);
      if (!Array.isArray(body.messages) || !body.messages.length) return json({ error: "no_messages" }, 400);
      const messages = body.messages
        .filter((m) => ["system", "user", "assistant"].includes(m.role))
        .map((m) => ({ role: m.role, content: String(m.content).slice(0, 20_000) }));
      if (!userKey) {
        const left = await status(env, user);
        if (!left.unlimited && left.tokens <= 0) return json({ error: "daily_limit", remaining: left }, 429);
      }
      const out = await chat(env, {
        messages, json: !!body.json, fast: !!body.fast, maxTokens: body.maxTokens, task: body.task, userKey,
      });
      if (!userKey) await addUsage(env, user.email, { tokens: out.tokens });
      return json({ text: out.text, model: out.model, provider: out.provider, remaining: await status(env, user) });
    }

    if (route === "transcribe" && request.method === "POST") {
      const form = await request.formData();
      const file = form.get("file");
      const seconds = Number(form.get("seconds") || 0);
      if (!file || typeof file === "string") return json({ error: "no_audio" }, 400);
      if (file.size > 24 * 1024 * 1024) return json({ error: "too_large" }, 413);
      if (!userKey) {
        const left = await status(env, user);
        if (!left.unlimited && left.audio <= 0) return json({ error: "daily_limit", remaining: left }, 429);
      }
      const out = await transcribe(env, file, { userKey, seconds });
      if (!userKey) await addUsage(env, user.email, { audio: out.duration || seconds });
      return json({ ...out, remaining: await status(env, user) });
    }

    return json({ error: "not_found" }, 404);
  } catch (e) {
    const code = e.status === 429 ? 429 : e.status === 401 ? 401 : 500;
    return json({ error: e.status === 429 ? "busy" : "server_error", message: String(e.message || e).slice(0, 200) }, code);
  }
}
