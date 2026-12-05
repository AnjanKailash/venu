// Ask Venu: suggestions on demand ("how do I say…", "polish this", "prepare me for…").

import { $, esc } from "../util.js";
import * as store from "../store.js";
import { ai } from "../api.js";
import { speakBox, wireCommon, loading } from "../ui.js";
import { askMessages } from "../prompts.js";

const IDEAS = [
  "How do I say “please do the needful” politely?",
  "Make this sound polished: “The release got delayed due to some issues.”",
  "Help me prepare for tomorrow's go/no-go call.",
  "Give me 5 ways to disagree with my manager politely.",
  "How do I open a demo with a strong hook?",
  "What's a better word for “very important”?",
];

export function renderAsk(view) {
  view.innerHTML = `
    <h1>Ask Venu</h1>
    <p class="sub">Ask anything about saying things well: a word, a message to polish, a meeting to prepare.</p>
    <div class="chips wrap">${IDEAS.map((q) => `<button class="chip idea">${esc(q)}</button>`).join("")}</div>
    <div id="box"></div>
    <div id="answers"></div>`;
  wireCommon(view);
  const answers = $("#answers", view);
  const box = speakBox($("#box", view), {
    placeholder: "Type or say your question…", label: "Ask", autoSend: true,
    onSubmit: async ({ text }) => {
      box.clear();
      box.setBusy(true);
      const card = document.createElement("div");
      card.className = "answer";
      card.innerHTML = `<p class="q">${esc(text)}</p>${loading()}`;
      answers.prepend(card);
      try {
        const r = await ai("ask", askMessages(text), { maxTokens: 900 });
        const body = esc(r.answer || "").split("\n").map((l) => l.startsWith("- ") ? `<li>${l.slice(2)}</li>` : `<p>${l}</p>`).join("")
          .replace(/(<li>.*?<\/li>)+/gs, (m) => `<ul>${m}</ul>`);
        card.innerHTML = `<p class="q">${esc(text)}</p>${body}
          ${(r.phrases || []).length ? `<ul class="list">${r.phrases.map((x) => `<li><div><b>${esc(x.phrase)}</b><small>${esc(x.use || "")}</small></div>
            <button class="link hear" data-say="${esc(x.phrase)}">Hear</button>
            <button class="link star" data-front="${esc("Polished way: " + (x.use || text))}" data-back="${esc(x.phrase)}">☆ Practise</button></li>`).join("")}</ul>` : ""}`;
        store.save();
      } catch (e) {
        card.innerHTML = `<p class="q">${esc(text)}</p><p class="warn">${esc(e.message)}</p>`;
      }
      box.setBusy(false);
    },
  });
  view.querySelectorAll(".idea").forEach((b) => (b.onclick = () => { $("#box textarea", view).value = b.textContent; $("#box .send", view).click(); }));
}
