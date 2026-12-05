# Venu — one-time setup (about 30–40 minutes)

You'll create three free accounts' worth of settings, then Cloudflare deploys Venu
automatically every time code is pushed to GitHub. Nothing here costs money.

| Branch | What it is | Address (example) |
|---|---|---|
| `dev` | Preview for testing | `https://dev.venu.pages.dev` |
| `main` | Live app | `https://venu.pages.dev` |

> Keys and secrets go **only** into Cloudflare settings — never into the code or GitHub.

---

## Step 1 — Groq key (the AI brain) · 2 min

1. Go to <https://console.groq.com> and sign in (Google login is fine).
2. Open **API Keys** → **Create API Key** → name it `venu` → copy the key (starts with `gsk_`).
3. Keep it somewhere safe for Step 4. No card is needed; going over the free limit just pauses, it never charges.

## Step 2 — Cloudflare Pages project (hosting) · 10 min

1. Go to <https://dash.cloudflare.com> and create a free account.
2. **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → allow access to GitHub → choose **AnjanKailash/venu**.
3. Settings:
   - Project name: `venu` (if taken, choose another, e.g. `venu-coach`; your address becomes `<name>.pages.dev`).
   - Production branch: `main`
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: `public`
4. **Save and Deploy.** Note your address, e.g. `https://venu.pages.dev`.
5. Make sure **preview deployments** are on for all branches (Settings → Builds → Branch control). The `dev` branch will then appear at `https://dev.<name>.pages.dev`.

## Step 3 — Google sign-in (one-tap login + Drive backup) · 15 min

1. Go to <https://console.cloud.google.com> → create a project named **Venu**.
2. **APIs & Services → Library** → search **Google Drive API** → **Enable**.
3. **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - User type: **External**. App name: **Venu**. Support email: yours. Developer email: yours.
   - **Data access / Scopes** → add `.../auth/drive.appdata` (Venu's private app folder only).
   - **Audience / Test users** → add your email and any family/friends who will use Venu.
     (While the app is in *Testing*, only these people can sign in — up to 100. Perfect for now.)
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**, name `Venu web`.
   - **Authorized JavaScript origins** — add both:
     - `https://venu.pages.dev` (your live address from Step 2)
     - `https://dev.venu.pages.dev` (your preview address)
   - No redirect URIs needed. **Create** → copy the **Client ID** (ends with `.apps.googleusercontent.com`).

## Step 4 — Cloudflare settings (keys, database, AI backup) · 10 min

### 4a. Small database for the daily allowance
1. Cloudflare → **Storage & Databases → D1** → **Create** → name `venu-db`.
2. Open `venu-db` → **Console** → paste everything from [`schema.sql`](schema.sql) → **Execute**.

### 4b. Bindings (Pages project → **Settings → Bindings**)
| Type | Variable name | Value |
|---|---|---|
| D1 database | `DB` | `venu-db` |
| Workers AI | `AI` | *(backup AI when Groq's daily limit is reached — optional but recommended)* |

### 4c. Variables (Pages project → **Settings → Variables and Secrets**) — add to **Production** and **Preview**
| Name | Type | Value |
|---|---|---|
| `GROQ_API_KEY` | Secret | your `gsk_…` key from Step 1 |
| `GOOGLE_CLIENT_ID` | Text | the Client ID from Step 3 |
| `OWNER_EMAIL` | Text | your Gmail address (you get unlimited AI) |
| `SESSION_SECRET` | Secret | any long random text, 40+ characters (e.g. mash the keyboard, or a password generator) |
| `ALLOWED_EMAILS` | Text | friends' emails, comma separated (optional) |
| `OPEN_SIGNUP` | Text | `true` only if anyone with the link may use it (leave unset for now) |
| `USER_DAILY_TOKENS` | Text | optional, default `40000` (≈15–20 min of AI per friend per day) |
| `USER_DAILY_AUDIO_SECONDS` | Text | optional, default `1800` (30 min of Listen mode per friend per day) |

Optional advanced: `MODEL_MAIN` (default `openai/gpt-oss-120b`), `MODEL_FAST` (default `llama-3.1-8b-instant`), `MODEL_STT` (default `whisper-large-v3-turbo`).

### 4d. Redeploy
**Deployments** → latest deployment → **⋯ → Retry deployment** (settings apply to new deployments only).

## Step 5 — Test the preview

Open `https://dev.<name>.pages.dev` on your phone (Chrome) and laptop:

- [ ] Continue with Google works; the 3 quick questions appear.
- [ ] Drive backup: allow the Drive pop-up once.
- [ ] Today → Start today's session → each step works; Venu speaks.
- [ ] Talk → Buddy chat, Role-play, Debate; corrections and review appear.
- [ ] Ask → ask a question; phrases can be saved.
- [ ] Listen → Record & review a 1-minute talk; Live helper on laptop with headphones.
- [ ] Flashcards appear after mistakes; Progress fills in.
- [ ] Phone: Chrome menu → **Add to Home screen** → Venu opens like an app.

Tell Claude what to change. When it looks good, Claude merges `dev` → `main` and Venu goes live.

### Try it without any keys
Set `MOCK_AI` = `1` and `MOCK_AUTH` = `1` (Preview only) to click through everything with a pretend AI and test login. Remove them for real use.

## Inviting family & friends
1. Add their email to `ALLOWED_EMAILS` in Cloudflare **and** to Google's **Test users** (Step 3).
2. Send them the link. They tap **Continue with Google** — nothing else to set up.

## Local development (for Claude or any developer)
```bash
node tests/devserver.mjs 8788        # app at http://localhost:8788 with mock AI + mock login
node --test tests/unit.test.mjs       # logic + API tests
python3 tests/e2e.py                  # click-through on phone and laptop sizes (Playwright)
```

## Troubleshooting
| Problem | Fix |
|---|---|
| "Sign-in isn't set up yet" | `GOOGLE_CLIENT_ID` missing → Step 4c, then redeploy. |
| Google says "origin not allowed" | Add the exact address to Authorized JavaScript origins (Step 3.4). |
| "Venu is invite-only" | Add the email to `ALLOWED_EMAILS` and Google Test users. |
| "Venu is busy" | Groq's free limit for the minute/day was reached; it falls back to Cloudflare AI if `AI` is bound. |
| Drive backup fails | Make sure Drive API is enabled and the `drive.appdata` scope is added (Step 3). |
| Microphone doesn't work | Allow microphone for the site in browser settings; use Chrome. |
