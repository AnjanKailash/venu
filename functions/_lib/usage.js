// Per-user daily allowance. Uses Cloudflare D1 (binding "DB") when present,
// otherwise an in-memory map (fine for the owner alone or for local tests).

const mem = new Map();

export const todayKey = () => new Date().toISOString().slice(0, 10); // UTC day, same reset as Groq

export function limitsFor(env, owner) {
  if (owner) return { tokens: Infinity, audio: Infinity };
  return {
    tokens: Number(env.USER_DAILY_TOKENS || 40000),
    audio: Number(env.USER_DAILY_AUDIO_SECONDS || 1800),
  };
}

export async function getUsage(env, email) {
  const day = todayKey();
  if (env.DB) {
    const row = await env.DB.prepare("SELECT tokens, audio, req FROM usage WHERE email = ? AND day = ?")
      .bind(email, day).first();
    return row || { tokens: 0, audio: 0, req: 0 };
  }
  return mem.get(email + "|" + day) || { tokens: 0, audio: 0, req: 0 };
}

export async function addUsage(env, email, { tokens = 0, audio = 0 }) {
  const day = todayKey();
  tokens = Math.max(0, Math.round(tokens));
  audio = Math.max(0, Math.round(audio));
  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO usage (email, day, tokens, audio, req) VALUES (?, ?, ?, ?, 1)
       ON CONFLICT(email, day) DO UPDATE SET tokens = tokens + excluded.tokens,
       audio = audio + excluded.audio, req = req + 1`
    ).bind(email, day, tokens, audio).run();
    return;
  }
  const k = email + "|" + day;
  const cur = mem.get(k) || { tokens: 0, audio: 0, req: 0 };
  mem.set(k, { tokens: cur.tokens + tokens, audio: cur.audio + audio, req: cur.req + 1 });
}

export function remaining(usage, limits) {
  const left = (lim, used) => (lim === Infinity ? null : Math.max(0, lim - used));
  return { tokens: left(limits.tokens, usage.tokens), audio: left(limits.audio, usage.audio), unlimited: limits.tokens === Infinity };
}
