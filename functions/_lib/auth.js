// Sign-in helpers: verify a Google ID token once, then issue Venu's own
// signed session token (HMAC-SHA256, 30 days) so users stay signed in.

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64urlEncode(bytes) {
  if (typeof bytes === "string") bytes = enc.encode(bytes);
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const parseJson = (bytes) => JSON.parse(dec.decode(bytes));

let jwksCache = { at: 0, keys: [] };

async function googleKeys(fetchImpl = fetch) {
  if (Date.now() - jwksCache.at < 3600_000 && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetchImpl("https://www.googleapis.com/oauth2/v3/certs");
  if (!r.ok) throw new Error("Could not load Google keys");
  const { keys } = await r.json();
  jwksCache = { at: Date.now(), keys };
  return keys;
}

/** Verify a Google Sign-In ID token. Returns {email, name, picture} or throws. */
export async function verifyGoogleIdToken(idToken, clientId, fetchImpl = fetch) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const header = parseJson(b64urlDecode(parts[0]));
  const payload = parseJson(b64urlDecode(parts[1]));
  const keys = await googleKeys(fetchImpl);
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Unknown signing key");
  const key = await crypto.subtle.importKey(
    "jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]
  );
  const ok = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5", key, b64urlDecode(parts[2]), enc.encode(parts[0] + "." + parts[1])
  );
  if (!ok) throw new Error("Bad signature");
  if (payload.aud !== clientId) throw new Error("Wrong audience");
  if (!["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)) throw new Error("Wrong issuer");
  if (payload.exp * 1000 < Date.now()) throw new Error("Token expired");
  if (!payload.email || payload.email_verified === false) throw new Error("Email not verified");
  return { email: payload.email.toLowerCase(), name: payload.name || "", picture: payload.picture || "" };
}

async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signSession(data, secret, days = 30) {
  const body = b64urlEncode(JSON.stringify({ ...data, exp: Date.now() + days * 864e5 }));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body));
  return body + "." + b64urlEncode(sig);
}

export async function verifySession(token, secret) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig) return null;
  const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), b64urlDecode(sig), enc.encode(body));
  if (!ok) return null;
  const data = parseJson(b64urlDecode(body));
  if (!data.exp || data.exp < Date.now()) return null;
  return data;
}

/** Who may use Venu: the owner, listed emails, or anyone when OPEN_SIGNUP is "true". */
export function isAllowed(email, env) {
  const e = String(email || "").toLowerCase();
  if (!e) return false;
  if (e === String(env.OWNER_EMAIL || "").toLowerCase()) return true;
  if (String(env.OPEN_SIGNUP || "").toLowerCase() === "true") return true;
  const list = String(env.ALLOWED_EMAILS || "").toLowerCase().split(/[\s,]+/).filter(Boolean);
  return list.includes(e);
}

export const isOwner = (email, env) =>
  !!email && String(email).toLowerCase() === String(env.OWNER_EMAIL || "").toLowerCase();
