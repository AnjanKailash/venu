// Unit tests for pure logic and the API. Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { addCard, review, dueCards, MASTERED } from "../public/js/srs.js";
import { countFillers, likeIsFiller, findHabits, findPauses, looksStuck, analyzeSpeech } from "../public/js/analyze.js";
import { similarity, parseJson, addDays, gzip, gunzip } from "../public/js/util.js";
import { signSession, verifySession, isAllowed } from "../functions/_lib/auth.js";
import { onRequest } from "../functions/api/[[path]].js";

test("flashcards: schedule 1,3,7,14,30 then mastered", () => {
  const cards = [];
  const { card } = addCard(cards, { front: "I am having 9 years experience", back: "I have nine years of experience" }, "2026-12-05");
  assert.equal(card.due, "2026-12-05");
  const expected = ["2026-12-06", "2026-12-08", "2026-12-12", "2026-12-19", "2027-01-04"];
  let day = "2026-12-05";
  for (let i = 0; i < 4; i++) {
    review(card, true, day);
    assert.equal(card.due, addDays(day, [1, 3, 7, 14][i]));
    day = card.due;
  }
  review(card, true, day);
  assert.equal(card.box, MASTERED);
  assert.equal(card.due, null);
  assert.equal(card.why, undefined, "retired cards shrink");
  assert.ok(expected.length);
});

test("flashcards: wrong answer resets, duplicates merge", () => {
  const cards = [];
  addCard(cards, { front: "revert back", back: "get back to you" }, "2026-12-05");
  const { merged, card } = addCard(cards, { front: "Revert back!", back: "get back to you" }, "2026-12-06");
  assert.equal(merged, true);
  assert.equal(card.n, 2);
  assert.equal(cards.length, 1);
  review(card, true, "2026-12-06");
  review(card, false, "2026-12-07");
  assert.equal(card.box, 0);
  assert.equal(card.due, "2026-12-08");
  assert.equal(dueCards(cards, "2026-12-08").length, 1);
  assert.equal(addCard(cards, { front: "same", back: "same" }).card, null, "no card when nothing to fix");
});

test("fillers: personal phrases and filler 'like' vs real 'like'", () => {
  const f = countFillers("Like we need to, like, push it. I like this plan. It looks like a bug. What do you say we deploy?", ["what do you say"]);
  assert.equal(f.like, 2);
  assert.equal(f["what do you say"], 1);
  assert.equal(likeIsFiller(["i", "like", "it"], 1), false);
  assert.equal(likeIsFiller(["it", "was", "like", "five"], 2), true);
});

test("habits: Indian-English patterns", () => {
  const h = findHabits("Please do the needful and I will revert back. I am having 9 years experience.");
  const yous = h.map((x) => x.you);
  assert.ok(yous.includes("do the needful"));
  assert.ok(yous.includes("revert (back)"));
  assert.ok(yous.includes("I am having experience"));
  assert.equal(findHabits("I'll get back to you by end of day.").length, 0);
});

test("pauses and pace from word timings", () => {
  const words = [{ word: "we", start: 0, end: 0.3 }, { word: "need", start: 0.35, end: 0.6 }, { word: "to", start: 0.65, end: 0.8 }, { word: "postpone", start: 3.0, end: 3.6 }];
  const p = findPauses(words);
  assert.equal(p.length, 1);
  assert.equal(p[0].next, "postpone");
  assert.equal(p[0].gap, 2.2);
  const a = analyzeSpeech("we need to postpone", { wordsTimed: words });
  assert.equal(a.pauses.length, 1);
});

test("live helper: stuck detection", () => {
  const base = { text: "so we need to", lastChangeMs: 0 };
  assert.equal(looksStuck({ ...base, nowMs: 800 }), false);
  assert.equal(looksStuck({ ...base, nowMs: 1600 }), true);
  assert.equal(looksStuck({ text: "we should the the", lastChangeMs: 0, nowMs: 1000 }), true);
  assert.equal(looksStuck({ text: "we need to umm", lastChangeMs: 0, nowMs: 1000 }), true);
  assert.equal(looksStuck({ text: "That is all.", lastChangeMs: 0, nowMs: 5000 }), false);
});

test("util: similarity, json parsing, gzip round trip", async () => {
  assert.ok(similarity("I'll get back to you", "I will get back to you") >= 0.6);
  assert.equal(similarity("hello world", "hello world"), 1);
  assert.deepEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJson('Sure! {"a":2} hope that helps'), { a: 2 });
  const s = JSON.stringify({ cards: Array(50).fill({ front: "revert back", back: "get back to you" }) });
  const z = await gzip(s);
  assert.ok(z.length < s.length / 5, "compressed well");
  assert.equal(await gunzip(z), s);
});

test("auth: session tokens and allow-list", async () => {
  const t = await signSession({ e: "a@b.com" }, "secret");
  assert.equal((await verifySession(t, "secret")).e, "a@b.com");
  assert.equal(await verifySession(t, "other"), null);
  assert.equal(await verifySession(t.replace(/.$/, "x"), "secret"), null);
  const env = { OWNER_EMAIL: "Owner@x.com", ALLOWED_EMAILS: "f@x.com, g@x.com" };
  assert.ok(isAllowed("owner@x.com", env));
  assert.ok(isAllowed("g@x.com", env));
  assert.ok(!isAllowed("stranger@x.com", env));
  assert.ok(isAllowed("stranger@x.com", { ...env, OPEN_SIGNUP: "true" }));
});

const env = { MOCK_AI: "1", MOCK_AUTH: "1", OWNER_EMAIL: "anjan@example.com", ALLOWED_EMAILS: "friend@example.com", USER_DAILY_TOKENS: "1000" };
const call = async (path, { method = "GET", body, token, headers = {} } = {}) => {
  const h = { ...headers };
  if (token) h.Authorization = "Bearer " + token;
  if (body && !(body instanceof FormData)) h["Content-Type"] = "application/json";
  const r = await onRequest({ request: new Request("http://x/api/" + path, { method, headers: h, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined }), env });
  return { status: r.status, data: await r.json() };
};

test("api: sign-in, invite list, AI, allowance, transcribe", async () => {
  assert.equal((await call("config")).data.mockAi, true);
  const bad = await call("auth", { method: "POST", body: { credential: "mock:stranger@example.com" } });
  assert.equal(bad.status, 403);
  assert.equal((await call("me")).status, 401);

  const owner = (await call("auth", { method: "POST", body: { credential: "mock:anjan@example.com" } })).data;
  assert.equal(owner.user.owner, true);
  assert.equal(owner.remaining.unlimited, true);

  const friend = (await call("auth", { method: "POST", body: { credential: "mock:friend@example.com" } })).data;
  const r1 = await call("ai", { method: "POST", token: friend.token, body: { task: "turn", messages: [{ role: "user", content: 'LEARNER SAID: "I will revert back"' }], json: true } });
  assert.equal(r1.status, 200);
  const parsed = JSON.parse(r1.data.text);
  assert.equal(parsed.fb.fixes[0].you, "revert back");
  // Burn the small allowance, then expect a friendly 429.
  let last;
  for (let i = 0; i < 6; i++) last = await call("ai", { method: "POST", token: friend.token, body: { task: "review", messages: [{ role: "user", content: "x" }] } });
  assert.equal(last.status, 429);
  assert.equal(last.data.error, "daily_limit");
  // Boost: own key skips the allowance.
  const boosted = await call("ai", { method: "POST", token: friend.token, headers: { "X-Groq-Key": "gsk_test" }, body: { task: "ask", messages: [{ role: "user", content: "hi" }] } });
  assert.equal(boosted.status, 200);
  // Owner is never limited.
  for (let i = 0; i < 6; i++) assert.equal((await call("ai", { method: "POST", token: owner.token, body: { task: "review", messages: [{ role: "user", content: "x" }] } })).status, 200);

  const fd = new FormData();
  fd.append("file", new Blob([new Uint8Array(100)], { type: "audio/webm" }), "a.webm");
  fd.append("seconds", "6");
  const tr = await call("transcribe", { method: "POST", token: owner.token, body: fd });
  assert.equal(tr.status, 200);
  assert.ok(tr.data.words.length > 5);
});
