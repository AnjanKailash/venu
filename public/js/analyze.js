// Free, local speech analysis (no AI): fillers, Indian-English habits, repeats,
// restarts, pauses and pace. Pure functions so they can be unit-tested.

import { norm, words as toWords } from "./util.js";

export const DEFAULT_FILLERS = ["um", "umm", "uh", "uhh", "hmm", "basically", "actually", "you know", "i mean", "like"];

const LIKE_REAL_BEFORE = new Set([
  "i", "you", "we", "they", "he", "she", "would", "i'd", "we'd", "you'd", "really", "don't", "didn't", "doesn't",
  "looks", "look", "looked", "feel", "feels", "felt", "seems", "seem", "sounds", "sound", "something", "just",
  "exactly", "more", "much", "things", "anything", "nothing", "everything", "people", "users", "clients",
]);
const LIKE_REAL_AFTER = new Set(["a", "an", "the", "this", "that", "these", "those", "him", "her", "them", "it", "me", "us", "to"]);
const LIKE_FILLER_BEFORE = new Set(["is", "was", "it's", "its", "like", "and", "but", "so", "um", "uh"]);

/** Is the "like" at index i a filler? */
export function likeIsFiller(ws, i) {
  const prev = ws[i - 1], next = ws[i + 1];
  if (prev === undefined) return true; // sentence start: "Like, we should..."
  if (LIKE_FILLER_BEFORE.has(prev)) return true;
  if (LIKE_REAL_BEFORE.has(prev)) return false;
  if (next !== undefined && LIKE_REAL_AFTER.has(next)) return false;
  return true;
}

/** Count fillers. `personal` = user's own filler words/phrases (e.g. "what do you say"). */
export function countFillers(text, personal = []) {
  const ws = toWords(text);
  const joined = " " + ws.join(" ") + " ";
  const list = [...new Set([...DEFAULT_FILLERS, ...personal.map(norm)].filter(Boolean))];
  const out = {};
  for (const f of list) {
    if (f === "like") {
      let n = 0;
      ws.forEach((w, i) => { if (w === "like" && likeIsFiller(ws, i)) n++; });
      if (n) out.like = n;
      continue;
    }
    const re = new RegExp(" " + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?= )", "g");
    const n = (joined.match(re) || []).length;
    if (n) out[f] = n;
  }
  return out;
}

export const HABITS = [
  [/\bdo the needful\b/, "do the needful", "please take care of this", "Sounds dated to global listeners."],
  [/\brevert back\b|\bwill revert\b|\brevert to you\b/, "revert (back)", "get back to you", "\"Revert\" means go back to an old state."],
  [/\bprepone/, "prepone", "bring forward / move earlier", "\"Prepone\" is only used in India."],
  [/\b(am|is|are) having (\w+ )?(experience|knowledge|idea|doubt|years)\b/, "I am having experience", "I have experience", "\"Have\" for possession doesn't take -ing."],
  [/\bdiscuss about\b/, "discuss about", "discuss", "\"Discuss\" already includes \"about\"."],
  [/\bkindly\b/, "kindly", "please", "\"Kindly\" sounds very formal when spoken."],
  [/\b(have|had|got) (a |one |some )?doubts?\b/, "I have a doubt", "I have a question", "\"Doubt\" suggests you think something is wrong."],
  [/\bout of station\b/, "out of station", "out of town / travelling", "Not used outside India."],
  [/\bpassed out\b/, "passed out (of college)", "graduated", "\"Passed out\" means fainted."],
  [/\bsame to same\b/, "same to same", "exactly the same", "Not standard English."],
  [/\bupdation\b/, "updation", "update", "\"Updation\" isn't a standard word."],
  [/\bdo one thing\b/, "do one thing", "here's what we can do", "Sounds abrupt to global listeners."],
  [/^myself \w+|\bmyself is\b/, "myself …", "I'm … / My name is …", "\"Myself\" isn't used to introduce yourself."],
  [/\bon (tomorrow|yesterday|today)\b/, "on tomorrow", "tomorrow", "No \"on\" before today, tomorrow or yesterday."],
  [/\bfrom (morning|yesterday|last week)\b/, "from morning", "since this morning", "Use \"since\" for a starting point."],
  [/\b(am|is|are) (knowing|understanding|wanting|liking|needing)\b/, "I am knowing", "I know", "These verbs don't usually take -ing."],
  [/\b(today|now|here) itself\b/, "today itself", "today / right now", "\"Itself\" as emphasis sounds unusual abroad."],
  [/\bcousin (brother|sister)\b/, "cousin brother", "cousin", "Just \"cousin\" in global English."],
  [/\bgood name\b/, "your good name", "your name", "\"Good name\" is a direct translation."],
  [/\bwhat to do\b$/, "what to do?", "it is what it is / what can we do?", "Sounds resigned in global English."],
];

export function findHabits(text) {
  const n = norm(text);
  return HABITS.filter((h) => h[0].test(n)).map((h) => ({ you: h[1], better: h[2], why: h[3] }));
}

/** Count immediate word repeats ("the the") and sentence restarts ("we should I mean we can"). */
export function repeatsAndRestarts(text) {
  const ws = toWords(text);
  let repeats = 0, restarts = 0;
  for (let i = 1; i < ws.length; i++) if (ws[i] === ws[i - 1] && ws[i].length > 1 && ws[i] !== "that") repeats++;
  const n = " " + ws.join(" ") + " ";
  restarts += (n.match(/ (i mean|what i mean is|sorry i mean|let me rephrase) /g) || []).length;
  return { repeats, restarts };
}

/** From word timestamps: pauses >= minGap seconds with the word that came next. */
export function findPauses(words, minGap = 1.5) {
  const out = [];
  for (let i = 1; i < words.length; i++) {
    const gap = words[i].start - words[i - 1].end;
    if (gap >= minGap) {
      out.push({
        at: words[i - 1].end,
        gap: Math.round(gap * 10) / 10,
        before: words.slice(Math.max(0, i - 5), i).map((w) => w.word).join(" "),
        next: words[i].word,
      });
    }
  }
  return out;
}

export function wpm(wordCount, seconds) {
  return seconds > 5 ? Math.round(wordCount / (seconds / 60)) : null;
}

/** Full local report for any spoken text (optionally with word timings). */
export function analyzeSpeech(text, { personal = [], wordsTimed = null, seconds = 0 } = {}) {
  const fillers = countFillers(text, personal);
  const fillerTotal = Object.values(fillers).reduce((a, b) => a + b, 0);
  const n = toWords(text).length;
  return {
    words: n,
    fillers,
    fillerTotal,
    habits: findHabits(text),
    ...repeatsAndRestarts(text),
    pauses: wordsTimed ? findPauses(wordsTimed) : [],
    wpm: wpm(n, seconds || (wordsTimed?.length ? wordsTimed[wordsTimed.length - 1].end : 0)),
  };
}

/**
 * Live helper: decide whether the speaker looks stuck.
 * state = { text, lastChangeMs, nowMs, soundActive }
 * Stuck when: silent/no new words for >= gapMs mid-sentence, or ends in a filler,
 * or repeats the last word, or sound continues without new words for >= gapMs.
 */
export function looksStuck({ text, lastChangeMs, nowMs, soundActive = false }, gapMs = 1500, personal = []) {
  const ws = toWords(text);
  if (ws.length < 2) return false;
  const idle = nowMs - lastChangeMs;
  const last = ws[ws.length - 1], prev = ws[ws.length - 2];
  const tail = ws.slice(-4).join(" ");
  const fillers = [...DEFAULT_FILLERS, ...personal.map(norm)];
  const endsFiller = fillers.some((f) => tail.endsWith(f));
  const repeated = last === prev;
  const sentenceDone = /[.?!]\s*$/.test(String(text).trim());
  if (sentenceDone && !endsFiller) return false;
  if (endsFiller || repeated) return idle >= gapMs * 0.6;
  return idle >= gapMs || (soundActive && idle >= gapMs);
}
