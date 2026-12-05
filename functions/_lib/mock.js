// Pretend AI used for tests and for trying the app without any keys (MOCK_AI=1).
// Responses follow the same JSON shapes the real prompts ask for.

const lastUser = (messages) =>
  [...(messages || [])].reverse().find((m) => m.role === "user")?.content || "";

const said = (text) => {
  const m = String(text).match(/LEARNER SAID:\s*"([\s\S]*?)"\s*$/m) || String(text).match(/"([^"]{3,})"\s*$/);
  return (m ? m[1] : text).slice(0, 200);
};

export function mockChat(task, messages) {
  const u = said(lastUser(messages));
  const fb = {
    ok: !/revert back|do the needful|i am having/i.test(u),
    correct: u.replace(/revert back/gi, "get back").replace(/i am having/gi, "I have"),
    natural: "I'll get back to you by end of day with the update.",
    polished: "Let me close the loop with you by end of day.",
    note: "\"Close the loop\" = finish a follow-up. Good for client calls; avoid overusing it.",
    fixes: /revert back/i.test(u)
      ? [{ you: "revert back", better: "get back to you", why: "\"Revert\" means go back to an old state." }]
      : [],
  };
  const out = {
    turn: { reply: "Thanks for that update. What's the main risk you see for this release?", fb },
    chat: { reply: "That sounds like a busy week! What was the best part of it?", remember: "" },
    review: {
      summary: "Clear and friendly. Your main habit today was using fillers when you searched for a word.",
      strengths: ["Good structure", "Polite tone"],
      fixes: [{ you: "I am having 9 years experience", better: "I have nine years of experience", why: "\"Have\" for possession doesn't take -ing." }],
      polished: [{ you: "The release got delayed", better: "The release slipped by two days", note: "Natural in status updates." }],
      scores: { clarity: 7, structure: 6, polish: 6 },
    },
    ask: {
      answer: "Try: \"I'll get back to you by end of day.\" It's polite and clear. In a client call, \"Let me check and close the loop with you\" sounds polished.",
      phrases: [
        { phrase: "I'll get back to you by end of day.", use: "Instead of \"I will revert\"." },
        { phrase: "Let me close the loop on this.", use: "When you promise a follow-up." },
      ],
    },
    paragraph: {
      title: "Upgrade status update",
      text: "We've finished testing the upgrade on the sub-production instance. Two custom workflows failed, so we're fixing them today. If the regression run is clean, we'll go ahead with the production upgrade on Friday evening.",
      points: ["Testing finished", "Two workflows failed", "Fixing today", "Regression run", "Production on Friday"],
    },
    suggest: { s: ["postpone", "roll back", "escalate this"] },
    listen: {
      summary: "Good pace overall. You paused when looking for words about timelines.",
      stuck: [{ before: "we need to", guess: "postpone", alternatives: ["push out", "reschedule"] }],
      fixes: [{ you: "do the needful", better: "please take care of this", why: "Sounds dated to global listeners." }],
      polished: [{ you: "The testing is completed", better: "We've wrapped up testing", note: "Present perfect sounds natural for recent work." }],
    },
    debate: { reply: "I see your point, but permanent remote work can slow down onboarding for new joiners. How would you solve that?", fb },
    check: { ok: true, comment: "Correct and natural!" },
  };
  const data = out[task] || out.chat;
  const text = JSON.stringify(data);
  return { text, tokens: Math.ceil(text.length / 3) + 200, model: "mock", provider: "mock" };
}

export function mockTranscribe(seconds = 6) {
  const words = [
    ["So", 0.0, 0.3], ["we", 0.35, 0.5], ["need", 0.55, 0.8], ["to", 0.85, 0.95], ["umm", 1.1, 1.5],
    ["postpone", 3.4, 4.0], ["the", 4.05, 4.2], ["release", 4.25, 4.8], ["like", 4.9, 5.1], ["by", 5.2, 5.3],
    ["two", 5.35, 5.6], ["days", 5.65, 6.0],
  ].map(([word, start, end]) => ({ word, start, end }));
  return { text: words.map((w) => w.word).join(" "), words, duration: Math.max(seconds, 6) };
}
