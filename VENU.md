# VENU — Project Context (read this first)

> This file is the single source of truth about the Venu app. It is written so that
> any person or AI assistant can pick up the project with no other context.
> **Keep it updated with every change** (see "Changelog" at the bottom).

Last updated: 2026-12-05

---

## 1. What Venu is

Venu is a free, mobile-first web app (installable PWA) that helps a working tech
professional speak **fluent, polished, confident English** through daily voice
practice with an AI coach and companion named **Venu**.

- **Name:** Venu means *flute* (a melodious voice). The app and the coach are both "Venu".
- **Tagline:** *Speak like music.*
- **Owner / first user:** Anjan Kailash, Senior Software Engineer (ServiceNow platform,
  ~9 years; works on upgrades, release deployment (RDP), change management, integrations).
- **Later users:** family and friends, possibly the public (maybe a paid plan someday).

## 2. Learning goals and style

- Target style: **polished Indian English** — clear, warm, confident, elegant.
  Keep the natural Indian accent and rhythm; never push an imitation US/UK accent.
- Remove errors and dated Indian-English habits ("revert back", "do the needful",
  "I am having experience", "discuss about", "prepone", "kindly").
- Add idioms, business phrases and hooks used correctly — 1–2 per conversation, never forced.
- Priorities: office meetings & stand-ups, US client calls, Indian client/stakeholder
  calls, interview preparation, public speaking & demos, context switching
  (tech ↔ business), English flow & fewer fillers, explaining tech simply, small talk.
- Owner's personal fillers to track: **"like"**, **"what do you say"**.

### Content rules
- **Tech first:** ~80% of practice content uses IT-workplace wording (upgrades, releases,
  deployments, change requests, incidents, integrations, stand-ups, client calls);
  ~20% everyday talk.
- **Most common first:** words, phrases and grammar ordered by how often they occur in
  real tech meetings, so week 1 teaches what is used daily.
- Content is generated from each user's **work profile** and kept generic
  (no confidential company details).

## 3. User experience principles

- **As easy as possible for users:** one tap "Continue with Google" → allow microphone →
  3 quick "About you" questions → start talking. No AI accounts, no keys, no settings needed.
- Mobile first for daily practice; laptop for live call help.
- Friendly, encouraging tone. Corrections are kind and specific.
- Honest: Venu is a practice partner and companion, not a replacement for people or
  professional support.

## 4. Features (Version 1)

1. **Daily session (30 min, any time):** flashcards (2–5) → warm-up chat (5) →
   pronunciation or grammar-in-context (5) → read & remember (8) → role-play (10).
2. **Ask Venu:** on-demand suggestions — "How do I say … politely?", "Make this
   Teams message polished", "Help me prepare for tomorrow's go/no-go call" (key points,
   phrases, likely questions, rehearsal). Answers have "Practise it" and "Add to flashcards".
3. **Correct → Natural → Polished:** every sentence can be shown as grammar-fixed,
   fluent, and elegant (with a fitting idiom/hook + meaning + when not to use it).
4. **Grammar in context (tech paragraphs):** one structure at a time, most used first:
   present perfect → past vs present perfect → future (going to / will) → modals
   (should/could/might) → **past modals (should have / could have / would have /
   must have)** → conditionals → passive → reported speech → articles & prepositions.
   Drills: spot → fill the gap aloud → transform → tell your own story.
5. **Spoken forms:** contractions everywhere (we'll, it's, should've); casual
   reductions (gonna, wanna, gotta, kinda, lemme) with rules — fine in internal/casual
   talk, avoid in interviews, formal client calls and writing. Listening practice for fast US speech.
6. **Phrase upgrades & hooks library:** plain → polished (e.g. "delay" → "slipped by two
   days"; "deprioritised" → "took a back seat" (NOT a synonym for delayed); "top priorities"
   → "our big rocks"; "discuss later" → "take this offline"). Grouped by moment: openers,
   context, transitions, buying time, disagreeing politely, bad news, summarising, closing
   with an ask. Phrase of the day; starred "signature phrases".
7. **My work profile:** each user's role/topics drive role-plays, paragraphs, drills,
   phrases and debates.
8. **Buddy / companion mode:** chat about anything. Personality: warm & cheerful /
   calm & thoughtful / witty & playful. Corrections: off / summary at end (default) / live.
   Remembers short notes the user approves (viewable, editable, deletable). Optional daily check-in.
9. **Debate:** Venu argues the other side; timed turns; scored on clarity, structure and
   agree/disagree phrases. Tech topics by default.
10. **Listen mode:** record yourself or a personal call → review of pauses, words you
    were searching for, fillers, habits, polished rewrites.
11. **Live helper (laptop + headphones):** detects being stuck — pause ≥1.5 s, filler
    sounds, repeated words, restarts, stretched sounds — and silently shows 3 word/phrase
    suggestions on screen. Adjustable sensitivity.
12. **Personal filler tracker:** user's own fillers; distinguishes filler "like" from real
    "like"; counts, trends, optional silent nudges, 60-second no-filler drill.
13. **Levels 1–4:** Foundations → Everyday work → Client & team talk → Advanced
    professional; auto level-up. Grammar, polish and idioms grow with level.
14. **Flashcards (spaced repetition):** every mistake, missed word, grammar slip, starred
    phrase and saved suggestion becomes a card. User SAYS the answer; Venu checks.
    Schedule 1 → 3 → 7 → 14 → 30 days; 5 correct in a row = mastered/retired.
    Duplicate mistakes merge (count++). Manual add/edit/delete.
15. **Progress:** streak, minutes, words mastered, habits fixed, grammar points mastered,
    cards due/mastered, phrases used naturally.

### Version 2 (later)
- Recognise only the user's voice in calls (speaker identification).
- Optional recordings saved to the user's Google Drive to hear progress over months.
- Public launch: own domain, privacy policy, Google OAuth verification, possible paid plan.

## 5. Architecture (all free tiers)

| Part | Technology |
|---|---|
| Frontend (PWA, mobile first) | Static site on **Cloudflare Pages**, auto-deployed from GitHub |
| Backend relay | **Cloudflare Worker / Pages Functions** — calls the AI with the owner's key, counts each user's daily allowance, verifies Google sign-in |
| Login | **Google Sign-In** (one tap) |
| User data storage | On-device (IndexedDB, persistent) + sync to the user's own **Google Drive hidden app folder** (`drive.appdata`/`drive.appfolder` scope only) |
| AI (LLM) | **Groq** free tier with open models (gpt-oss / Qwen; lighter Llama fallback) using the **owner's** key; **Cloudflare Workers AI** as backup when Groq's daily limit is hit; optional user "Boost" with their own key |
| Speech to text | Whisper on Groq; browser speech recognition for fast Live helper |
| Text to speech | Browser voices (Indian English default; US/UK optional) |
| Source code | GitHub repo `AnjanKailash/venu` (private) |

### Key decisions (and why)
- **Groq has no "Sign in with Groq" (API keys only)** → users never touch Groq; the
  owner's key is used server-side. Each user gets a **fair daily AI allowance**
  (~15–20 min of AI conversation/day); owner gets priority/no cap. Non-AI practice
  (flashcards, pronunciation, read & remember, phrase library, pre-built grammar) is unlimited.
- **OpenRouter** supports one-click OAuth (PKCE) but free models have low limits →
  offered only as optional "Boost".
- **Google Drive app folder** for user data → users own their data, no server storage limits.
  Google caps unverified apps at 100 new users → fine for family & friends; verify before public launch.
- **Gemini / Google AI not used for the AI brain** (owner's preference to avoid extending Google
  unless free via Jio). Google is used only for sign-in and Drive storage.
- **Claude is not used at runtime** (to avoid using Claude credits); Claude only builds the app.

### Free limits to remember (checked Dec 2026; may change)
- Groq (per account): text models ~30 req/min, 1,000 req/day, 8K tokens/min, 200K tokens/day;
  Whisper ~20 req/min, 2,000 req/day, 7,200 audio-sec/hour, 28,800 audio-sec/day, 25 MB/file.
  Over limit → HTTP 429, never a charge.
- Cloudflare Workers free: 100,000 requests/day; static assets free & unlimited.
  Workers KV free: 100,000 reads/day, 1,000 writes/day, 1 GB. Workers AI free: 10,000 neurons/day.
- Google OAuth unverified apps: 100 new-user cap.

## 5b. App store / product path (decided 2026-12-05: build store-ready, validate first)

- Market is crowded (ELSA Speak, Speak, Duolingo, Praktika, Loora, TalkDrill, human-tutor apps
  like EngVarta/Cambly, plus free Gemini/ChatGPT voice). Many are priced in USD — expensive for India.
- Venu's niche: Indian IT professionals; polished Indian English (not accent change); tech-meeting
  content from the user's work profile; Live helper during calls; Indian-English habit fixes; affordable INR pricing.
- Path: (1) owner uses it 3–4 weeks → (2) 20–50 IT friends/colleagues free, measure daily use and
  willingness to pay → (3) Google Play via Trusted Web Activity (Bubblewrap; one-time $25 developer fee),
  free tier + paid plan using Google Play Billing → (4) iOS later ($99/year Apple developer fee).
- Costs that appear with scale: paid AI usage (free tiers won't cover many users), Google OAuth
  verification, privacy policy, support, marketing.
- Build now so this is possible later: installable PWA, multi-user, per-user allowance, billing-ready plan flags.

## 6. Data rules

- Audio is **never stored** (transcribed, analysed, deleted).
- Stored per user (compressed): settings, work profile, progress, flashcards
  (wrong / right / why / example / box / due date / count), filler counts, starred phrases,
  approved buddy notes, one-line session summaries.
- Retired cards shrink to wrong → right. Full transcripts only if the user taps Save.
- Server (Cloudflare) keeps only a tiny daily usage counter per user — no content, no keys.
- Settings → Disconnect / Delete my data removes everything.

## 7. Repository, deployment and testing

- Repo: `github.com/AnjanKailash/venu` (private).
- Branches: `dev` → Cloudflare **preview URL** (for testing); `main` → **live** site.
  Claude pushes to `dev`; merges to `main` only after the owner says it looks good.
- Secrets live only in Cloudflare settings (never in the repo). See SETUP.md for the full list:
  `GROQ_API_KEY`, `GOOGLE_CLIENT_ID`, `OWNER_EMAIL`, `SESSION_SECRET`, `ALLOWED_EMAILS`, `OPEN_SIGNUP`,
  `USER_DAILY_TOKENS`, `USER_DAILY_AUDIO_SECONDS`, `MODEL_MAIN`, `MODEL_FAST`, `MODEL_STT`,
  test-only `MOCK_AI=1`, `MOCK_AUTH=1`. Bindings: D1 `DB` (usage counter), Workers AI `AI` (backup).
- Tests: `node --test tests/unit.test.mjs` (logic + API) and `python3 tests/e2e.py` (Playwright click-through
  on phone and laptop sizes) against `node tests/devserver.mjs` (mock AI + mock login).

### Code map
```
public/                    static PWA (no build step)
  index.html, css/app.css, manifest.webmanifest, sw.js, _headers, icons/
  js/app.js                shell: routing, sign-in, onboarding, settings, header usage pill
  js/api.js                server calls, Google Identity Services (login + Drive token)
  js/store.js              user data (localStorage) + Drive app-folder sync (gzip), stats, levels, cards
  js/srs.js                flashcard spaced repetition (pure)
  js/analyze.js            fillers ("like" filler vs real), Indian-English habits, pauses, pace, stuck detection (pure)
  js/speech.js             browser voices (TTS), browser speech recognition, recorder → Whisper, mic level
  js/prompts.js            every AI prompt (Venu persona, polished Indian English rules, JSON formats)
  js/content.js            built-in content: priorities, levels, pronunciation words, grammar units,
                           spoken forms, phrase library, fallback paragraphs, role-play scenarios, debate topics
  js/ui.js                 speak-or-type box, Correct/Natural/Polished feedback card, timers
  js/screens/today.js      Today dashboard + guided 30-min session (cards → warm-up → grammar|pronunciation → read&remember → role-play)
  js/screens/talk.js       buddy / warm-up / role-play / debate chat engine + reviews
  js/screens/ask.js        Ask Venu
  js/screens/listen.js     Record & review, Live helper
  js/screens/practice.js   flashcards, pronunciation, grammar, read & remember, phrase library
  js/screens/progress.js   progress charts
functions/api/[[path]].js  API: /api/config, /api/auth, /api/me, /api/ai, /api/transcribe
functions/_lib/            auth.js (Google token verify, sessions, allow-list), ai.js (Groq → fallback → Workers AI),
                           usage.js (daily allowance, D1 or memory), mock.js (pretend AI for tests)
schema.sql                 D1 table for the usage counter
tests/                     devserver.mjs, unit.test.mjs, e2e.py
```

### API contract (all JSON; Bearer session token except config/auth)
- `GET /api/config` → `{googleClientId, mockAuth, mockAi, version}`
- `POST /api/auth {credential}` → `{token, user:{email,name,picture,owner}, remaining}`; 403 `not_invited`
- `GET /api/me` → `{user, remaining}`
- `POST /api/ai {task, messages, json, fast, maxTokens}` → `{text, model, provider, remaining}`; 429 `daily_limit`/`busy`
- `POST /api/transcribe` (multipart `file`, `seconds`) → `{text, words:[{word,start,end}], duration, remaining}`
- Optional header `X-Groq-Key` (user "Boost" key) skips the allowance.

### Known limitations (v1)
- Drive auto-sync uses a 1-hour Google token; after it expires, sync happens on the next user action
  (browser blocks silent pop-ups). "Sync now" is in Settings.
- Pronunciation is judged by whether speech recognition understood the word (clarity), not phoneme-level accent scoring.
- Browser speech recognition may drop fillers; "Venu" listening engine (Whisper) is more accurate.
- Daily check-in notifications are not built yet (needs web push) — planned.
- Live helper needs Chrome/Edge on a laptop (browser speech recognition).

## 8. Origin / history

- Started 2026-12-03 in a Claude chat (Project "Multipurpose - personal project").
- First prototype: "Fluency Coach Mira" — a rule-based Claude artifact (no AI) with
  pronunciation, read & remember (fade-out words), speak & respond with model answers,
  phrase wrap-up and 4 levels. Renamed and redesigned as Venu with real AI.

## 9. How to continue (for any AI assistant)

1. Read this file fully, then SETUP.md and the code.
2. Respect the principles: easy for users, free to run, polished Indian English, tech-first content,
   minimal compressed data, no audio stored.
3. After any change: update this file (features/architecture/decisions) and add a Changelog line.

## 10. Changelog

- 2026-12-05 — v1.0 built and pushed to `dev`: PWA (Today/session, Talk: buddy/role-play/debate/warm-up,
  Ask, Listen: record & review + live helper, flashcards SRS, pronunciation, grammar in context, read & remember,
  phrase library, progress, settings), Google one-tap login, owner key with per-user allowance (D1),
  Drive app-folder sync (gzip), Groq → Workers AI fallback, mock mode, unit + Playwright tests, SETUP.md.
- 2026-12-05 — Added app-store/product path (section 5b): validate with owner and friends first,
  then Google Play via TWA with free + paid tiers; iOS later.
- 2026-12-04 — Project context file created. Plan finalised: name Venu, Google one-tap login,
  owner's Groq key with per-user fair daily allowance, Drive app-folder storage,
  GitHub → Cloudflare Pages deployment, test on preview before live.
- 2026-12-03 — Requirements gathered; prototype "Fluency Coach Mira" built as a Claude artifact.
