# Odd Word Game 🎯

A polished, fully playable browser game: every round shows a group of words that
all belong to one category — and exactly **one word that does not belong**.
Find the odd word, beat the clock, and complete all six levels — then survive
as long as you can in **Infinity Mode**.

Built as a plain static website (HTML + CSS + vanilla JavaScript). No build
step, no server, no frameworks — it runs by double-clicking `index.html` and
publishes perfectly on GitHub Pages.

The look and feel are rebuilt from the supplied **Canva design**: dark navy
background, blue gradient corner chevrons, the circuit-brain logo,
"BRAIN | SPEED | LOGIC" branding, "Baloo 2" display type + "Poppins" body
text, the gold trophy on the win screens and the red **LOST** stamp on the
loss screens.

---

## 🎮 Features

- **Six levels** with exact rules:
  | Level | Words per round | Time | Correct answers needed | Wrong answers allowed |
  |-------|-----------------|------|------------------------|-----------------------|
  | 1     | 5               | 3 min (180 s) | 13 | 2 (a 3rd wrong answer loses) |
  | 2     | 7               | 2 min (120 s) | 9  | 2 |
  | 3     | 9               | 1 min (60 s)  | 5  | 2 |
  | 4     | 9               | 1 min (60 s)  | 7  | 2 |
  | 5     | 9               | 1 min (60 s)  | 9  | 2 |
  | 6     | 9               | 30 s          | 5  | 2 |

  Levels 4–6 use the same nine-word rounds as Level 3 (8 words from one
  category + 1 odd word) and cycle back through the three category groups
  (Level 4 = Easy, Level 5 = Intermediate, Level 6 = Advanced). The game
  reports **all levels complete only after Level 6**; existing three-level
  saves continue at Level 4 with their progress intact.
- **Infinity Mode** (unlocked after Level 6): endless 9-word rounds (the same
  8 + 1 setup as Level 6), a timer that **counts up** instead of down, and no
  target — the run only ends when you make a **third wrong answer**. The game
  saves how many answers you got right and how long you stayed; the Statistics
  page shows this as **"Time stayed"** (Levels 1–6 keep **"Time taken"**).
  Infinity Mode never counts toward "Levels completed x / 6" and never blocks
  the regular six-level completion flow.
- **Complete word bank**: all **180 supplied categories** (Easy 1–40,
  Intermediate 41–90, Advanced 91–180), preserved exactly as supplied.
- **Fair round generation**: each round = 4/6/8 words from one category + 1
  word from a different category, shuffled with an unbiased Fisher–Yates
  shuffle so the odd word can appear in any position.
- **Ambiguity protection**: overlapping category pairs (for example
  "Grammar Categories" vs "Parts of Speech", or "Oceans" vs "Water Bodies")
  are automatically and manually excluded so there is always one clearly
  correct answer.
- **All 15 screens** from the specification: Start, Home, Statistics,
  Gameplay, Correct feedback, Wrong feedback, Level Completed, Time Over,
  Three Wrong Answers, Level 2, Level 3, All Levels Completed, Choose Level
  and Home 2.
- **Persistent progress** via `localStorage`: username, completed levels,
  every finished attempt, lifetime totals and your Infinity Mode result —
  all survive refreshes, browser restarts and username changes.
- **Statistics page** with per-level latest attempt, the Infinity Mode record
  ("Time stayed"), left/right arrows and lifetime totals.
- **Clear privacy notice + explicit opt-in sharing**: the Start page explains
  exactly what is saved (username, results, Infinity result), where (this
  browser's local storage) and why (to keep your progress) — and states that
  nothing is uploaded **unless the player agrees**. A second card
  (*Share your results? — Optional*) spells out what would be sent (username
  + all game statistics to **Supabase**), why (so the creator can see how the
  game is played and improve it), **who can view them** (only the creator,
  through a password-protected admin page — never other players) and how to
  **stop sharing and have the record deleted**. Sharing is **off by default**:
  until the player presses *Yes*, the game makes zero network requests.
- **Optional Supabase sync**: after opting in, the device signs in to
  Supabase **anonymously** (no email, no password, no personal details) and
  uploads one record, refreshed after every finished run and username change.
  *Stop sharing & delete my data* on the Statistics page deletes the record
  from Supabase, signs the device out and leaves the local save untouched.
  With `js/supabase-config.js` unconfigured (the shipped default) nothing can
  be sent and the game works fully offline.
- **Admin statistics page** (`admin.html`): the creator signs in with
  Supabase Auth (email + password **you** create in the Supabase dashboard)
  and sees every **opted-in** player's username, completed levels, latest
  result per level, lifetime totals and Infinity Mode result — with a
  per-player **Details** view. The page ships with no password, no secret key
  and no data; the database's Row Level Security makes sure **unauthenticated
  requests read zero player rows**, and accounts that are not registered as
  admins are refused. Architecture: `docs/backend-and-admin.md`.
- **Responsive design** — works on phones, tablets, laptops and desktops, and
  is keyboard- and screen-reader-friendly.
- **No Home button during gameplay** (as specified). A refresh during a level
  returns to Home and never records the interrupted attempt.

## 🛠 Technology used

- **HTML5** — page structure (`index.html`, plus `admin.html` for the
  admin-only statistics viewer)
- **CSS3** — design system, animations, responsive layout (`css/style.css`)
- **Vanilla JavaScript** — all game logic, no libraries
  (`js/wordbank.js`, `js/storage.js`, `js/statistics.js`, `js/game.js`,
  `js/navigation.js`, `js/app.js`, `js/admin.js`, plus the optional sharing
  layer `js/supabase-config.js`, `js/supabase-core.js`, `js/supabase-sync.js`)
- **Browser localStorage** — saved player data (uploaded only after the
  player explicitly agrees)
- **Supabase (optional)** — a small dependency-free client talks to
  Supabase's Auth + Data API over HTTPS; **no keys beyond the public anon
  key** are used, and Row Level Security on the database does the actual
  protecting. Until you fill in `js/supabase-config.js` the game never
  contacts it.

## 📁 Project folder structure

```
odd-word-game/
├── index.html                 # the only game page; all screens render here
├── admin.html                 # admin-only statistics page (Supabase sign-in)
├── README.md                  # this file
├── .gitignore
├── assets/
│   ├── images/                # optional artwork
│   ├── icons/
│   │   └── favicon.svg        # browser tab icon
│   └── design-reference/      # put your Canva exports here (reference only)
├── css/
│   └── style.css              # all styles, responsive rules, design tokens
├── docs/
│   ├── backend-and-admin.md   # architecture, schema & security explained
│   └── supabase-schema.sql    # tables + Row Level Security policies (run once)
├── js/
│   ├── admin.js               # admin statistics page logic (contains NO secrets)
│   ├── app.js                 # renders every screen, wires up the buttons
│   ├── game.js                # level rules, Infinity Mode, rounds, timer
│   ├── wordbank.js            # the complete 180-category word bank
│   ├── storage.js             # all localStorage reading/writing
│   ├── statistics.js          # progress & statistics calculations
│   ├── navigation.js          # which screen comes next
│   ├── supabase-config.js     # YOUR Supabase URL + public anon key (empty by default)
│   ├── supabase-core.js       # tiny dependency-free Auth + Data API client
│   └── supabase-sync.js       # consent gate, upload, stop-sharing/delete
└── tests/
    ├── test-runner.html       # automated test suite (open it in a browser)
    └── game-tests.md          # the full test report
```

## ▶ How to run the project locally

**Easiest way (no tools needed):**

1. Open the `odd-word-game` folder.
2. Double-click `index.html`.
3. The game opens in your browser. Done!

**Nicer way (a tiny local web server, optional):**

If you have Python installed:

```bash
cd odd-word-game
python -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

**How to run the tests:** open `tests/test-runner.html` in your browser
(double-click it). It runs 77 automated checks and shows PASS/FAIL for each.

## 🚀 How to publish on GitHub Pages (step by step)

You need: a GitHub account and Git installed
(<https://git-scm.com/downloads> — during setup, accept all defaults).

1. **Open the project folder** in File Explorer and check every file listed in
   the structure above exists.
2. **Open a terminal** (on Windows: press `Win`, type `powershell`, press
   Enter) and go to the project's *parent* folder:

   ```powershell
   cd "$env:USERPROFILE\OneDrive\Documents\Default Project"
   ```
3. **Create a local Git repository** and add everything:

   ```powershell
   cd odd-word-game
   git init
   git add .
   git commit -m "Odd Word Game first version"
   ```
4. **Create an empty repository on GitHub**: open <https://github.com/new>,
   give it a name such as `odd-word-game`, keep it **Public**, and press
   *Create repository*. GitHub now shows a page with commands — copy the
   repository URL it displays (looks like `https://github.com/YOUR-NAME/odd-word-game.git`).
5. **Connect your local project to GitHub** (replace the URL with yours):

   ```powershell
   git remote add origin https://github.com/YOUR-NAME/odd-word-game.git
   git branch -M main
   git push -u origin main
   ```
   When asked for credentials, GitHub prompts for a username and a **personal
   access token** (or opens your browser for sign-in).
6. **Enable GitHub Pages**: on your repository page click **Settings → Pages**
   (left sidebar). Under *Build and deployment* choose:
   - Source: **Deploy from a branch**
   - Branch: **main**, folder: **/ (root)**
   - Press **Save**.
7. **Wait ~1 minute**, then refresh the Settings → Pages page. It will show:
   *"Your site is live at https://YOUR-NAME.github.io/odd-word-game/"*
8. **Open that URL and test the game.**
9. **To update later**: change files, then run:

   ```powershell
   git add .
   git commit -m "Describe your change"
   git push
   ```
   GitHub Pages rebuilds automatically in about a minute.

> All asset paths in this project are **relative** (`css/style.css`,
> `js/app.js`), so the game works correctly at a repository URL such as
> `https://user.github.io/odd-word-game/`, not just at a domain root.

## ☁️ Connect Supabase (creator setup — the steps only YOU can do)

The game, the tests and the opt-in flow all work **without any backend**.
The two things that do need a backend are (a) players being able to agree to
share their results and (b) you, the creator, being able to see everyone's
statistics on `admin.html`. Both use **Supabase** (free tier is plenty).

Everything below happens in your browser at <https://supabase.com> — these
are the setup steps **you must complete in Supabase yourself**; no file in
this repository can do them for you. Total time: about 10 minutes.

### 0. The rules — what is a secret and what is not

| Value | Secret? | Where it belongs |
|---|---|---|
| Project URL `https://YOUR-REF.supabase.co` | **No** — public | `js/supabase-config.js` → `url` |
| **anon / publishable key** (dashboard: "anon public", newer dashboards also say "publishable") | **No** — designed to be public; the database's Row Level Security is what protects the data | `js/supabase-config.js` → `anonKey` |
| **service_role / secret key** (`sb_secret_…` or old `sbp_…`) | **YES — full database access** | **Never** in this repository, any front-end file, or the browser. This project does not use it at all, so it never needs to be copied anywhere. |
| Admin email + password | **YES — admin credentials** | Typed into `admin.html` when you sign in; stored only as a hash inside Supabase Auth. Never in a file, never in the repo. |

The automated suite enforces this: test **H1** fails if `js/supabase-config.js`
contains anything but empty placeholders as shipped, and test **H2** scans all
front-end files for key/JWT patterns.

### 1. Create the Supabase project — *you*

1. Sign up at <https://supabase.com> (free tier is enough).
2. Click **New project**, give it a name such as `odd-word-game`, choose a
   region near you, and set a **database password** — save it in a password
   manager (it is Supabase's own, unrelated to the admin login).
3. Wait ~2 minutes until the dashboard says the project is ready.

### 2. Allow anonymous player sign-ins — *you*

In the dashboard: **Authentication → Sign In / Providers → Anonymous** →
turn **Enable** on → Save.

This is how opted-in players get an identity: no email, no password — just a
random id that lets the database recognise *their own row* and nothing else.

*(Optional hardening, same area: **Email** provider → switch off "Allow new
users to sign up" — the game never uses email sign-ups, so strangers cannot
create accounts at all.)*

### 3. Create your admin account — *you*

**Authentication → Users → Add user** → enter **your email** and a strong
password → leave **Auto Confirm User** checked → **Create user**.

This email + password is exactly what you will type into `admin.html`.
Store both in a password manager. (If it ever leaks, reset it here.)

### 4. Apply the database schema and security policies — *you*

**SQL Editor → New query** → delete whatever is there → paste the **entire
contents of `docs/supabase-schema.sql`** → press **Run** (Ctrl+Enter).

Before running, replace `'YOUR-ADMIN-EMAIL@example.com'` at the bottom of the
file with the email from step 3 (or run the file now, then run just that last
block again after editing — every statement is idempotent, re-running is safe).

What this creates (detailed in `docs/backend-and-admin.md`):

- `players` — one row per device that opted in (username + full stats JSON),
- `admin_users` — which Supabase Auth users may read those rows (you),
- **Row Level Security + 5 policies** — *the real access control*:
  no session → **zero rows**; a player → only their own row; an admin → all
  rows; non-admin accounts → refused.

### 5. Put the public connection details into the game — *you*

In the Supabase dashboard open **Connect** (top bar) or **Project Settings →
API**, and copy two **public** values into `js/supabase-config.js`:

```js
window.OWG_SUPABASE = {
  url: "https://YOUR-REF.supabase.co",     // Project URL
  anonKey: "eyJ..."                        // anon public / publishable key
};
```

That is the **only** file you edit. Committing it is intended and safe —
remember: never paste the *secret/service role* key, here or anywhere.

Until both fields are filled in, the shipped file has empty strings: the game
never contacts Supabase, the opt-in card says *"Sharing is not set up in this
copy of the game yet"*, and `admin.html` shows the setup panel with no data.

### 6. Publish the updated game + admin page (GitHub Pages) — *you*

Upload/commit **all** changed and new files of this update (your usual flow,
or `git add . && git commit -m "Supabase connection" && git push`):

```
index.html
admin.html
css/style.css
js/app.js
js/admin.js
js/supabase-config.js      ← your URL + anon key (public, safe to commit)
js/supabase-core.js        ← new
js/supabase-sync.js        ← new
docs/backend-and-admin.md
docs/supabase-schema.sql   ← new
README.md
tests/test-runner.html
tests/game-tests.md
```

GitHub Pages republishes in about a minute. The admin page then lives at
`https://YOUR-NAME.github.io/odd-word-game/admin.html` — it is **not linked**
from the game and carries `noindex`, and even so it shows *nothing* without a
valid admin sign-in.

### 7. Sign in and check it — *you*

1. Open `…/admin.html` → enter the step-3 email + password → **Sign in**.
2. First result: **"No players yet."** — correct, nobody has opted in yet.
3. On a player device: Start page → *Share your results?* → **Yes, share my
   results** → back on Statistics the box now reads **Sharing is ON** with a
   **Stop sharing & delete my data** button.
4. Reload `admin.html` → the player appears with username, `x / 6` levels,
   totals, Infinity result and a **Details** view (per-level results).

### What the player is told (already in the game)

- Start page `#privacy-notice`: everything stays in this browser's local
  storage; **nothing is sent unless you choose to share**.
- `#sync-optin` card: username + all statistics go to **Supabase**, only the
  **creator** can view them (password-protected page), and you can **stop
  sharing any time** — which also **deletes your record**; for deletion from
  another device, contact the creator through the game's GitHub repository
  (Issues page).
- Statistics share box shows the current state and the stop/delete button.

### Troubleshooting

| You see | Fix |
|---|---|
| "Supabase not connected yet" (admin) / "Sharing is not set up…" (game) | Step 5 not done — fill in `js/supabase-config.js` and republish |
| "Anonymous sign-ins are not enabled…" | Step 2 — enable the Anonymous provider |
| "Email or password is incorrect" | Check Authentication → Users (passwords are case-sensitive) |
| "This account is not registered as an admin" | Re-run the last block of `docs/supabase-schema.sql` with your email |
| "No players yet" | Normal — nobody opted in (or everyone stopped sharing) |
| CORS error in the console | Supabase → Project Settings → API → leave the CORS origin allowlist **empty** |
| "Too many attempts" while players opt in | Anonymous sign-ins are limited to 30/hour per IP by default — raise it under Authentication → Rate Limits |

Full architecture, the authorization matrix, the request flows and more
troubleshooting: **`docs/backend-and-admin.md`**.

## 💾 How localStorage is used

Everything is saved under the single key **`oddwordgame.data.v1`** as JSON:

```json
{
  "username": "WordWizard",
  "completedLevels": [1, 2],
  "seq": 5,
  "attempts": [
    { "id": 1, "level": 1, "outcome": "win", "reason": "target",
      "correct": 13, "wrong": 1, "rounds": 14, "timeTaken": 96,
      "endedAt": 1712345678900 }
  ],
  "infinity": { "plays": 2, "correct": 30, "wrong": 3, "rounds": 33,
                "timeStayed": 347, "endedAt": 1712345678900 }
}
```

- The **attempt list is the source of truth**: lifetime totals and "latest
  attempt per level" are always calculated from it, so numbers can never drift.
- The **Infinity result lives in its own `infinity` slot** — it is not an
  attempt, so it never changes completed levels, lifetime totals or the
  six-level completion flow. `null` until the mode is first played.
- A level is *completed* only when a **win** attempt exists for it. Losses are
  recorded but never unlock anything, and replaying a completed level and
  losing never erases the unlock.
- Changing the username changes **only** the username field.
- An attempt is recorded **only** when a level actually ends (win, three
  wrong answers, or time over). Refreshing mid-level records nothing; an
  Infinity run is saved only when its third wrong answer ends it.
- Corrupted or old saved data is detected, cleaned and replaced with safe
  defaults instead of crashing the game.

Two additional keys exist **only for optional sharing** (both stay in this
browser's local storage):

| Key | Contents | Lifetime |
|---|---|---|
| `oddwordgame.sync.consent.v1` | `{ "optedIn": true, "at": … }` — the player's agreement | Present only while sharing is on; removed by *Stop sharing* or *No, keep it on this device* |
| `oddwordgame.supabase.session.v1` | The anonymous Supabase session tokens (player side) | Written only after agreeing; deleted by *Stop sharing* |
| `sessionStorage` + same session key | The **admin** sign-in session on `admin.html` | Per tab, gone when the tab closes |

Sharing never writes to `oddwordgame.data.v1` itself — the game save is
exactly the same whether a player shares or not.

## ⚠️ Important limitations

- Progress is stored **per browser, per device** by default — it is not
  synced to an account and is lost if browser data is cleared.
- **Sharing is optional and off until you set it up *and* the player
  agrees.** As shipped, `js/supabase-config.js` holds empty placeholders, so
  no request of any kind is made (proved by tests H1/H5). After you follow
  "Connect Supabase" above, data flows only for players who pressed *Yes, share
  my results*, and only while their consent stands.
- The **admin page cannot show player statistics without your Supabase
  project** (there is no database inside this repository — by design, so that
  no secret ever sits in the code). Unconfigured, it shows a setup panel and
  no data at all.
- No Edge Function / service key is used: every operation is Supabase Auth +
  Row Level Security, so there is no privileged secret to leak from this
  repo. If you later want cross-player aggregates or CAPTCHA-protected
  sign-ups, see `docs/backend-and-admin.md` §5.
- The automated tests run in the browser (`tests/test-runner.html`); there is
  no Node.js test setup because the project deliberately uses no build tools.
  The Supabase tests mock `fetch`, so they need no network and never touch a
  real project.
- The interface was rebuilt directly from the supplied **Canva design PDF**
  (dark navy background, blue gradient chevrons, circuit-brain logo,
  "Baloo 2" + "Poppins" fonts, trophy and LOST-stamp artwork). Your own Canva
  image exports can be dropped into `assets/design-reference/` — that folder is
  reference-only and is not loaded by the game. A few functional elements the
  design does not show were added because the specification requires them:
  the score counters (`✓ 0 ✗ 0`) in the gameplay header, the username chip on
  Home, and a **BACK TO HOME** button on Home 2 (the design shows only
  PLAY/STATISTICS there).
- Test results from the last run (**77/77 automated** + manual end-to-end
  walkthroughs of the opt-in, admin sign-in, access control and statistics
  display, 8 December 2026) are documented in `tests/game-tests.md`, which
  also keeps the earlier runs as history (62/62 for Infinity Mode and the
  first admin/privacy pass; 54/54 for Levels 4–6 on 6 December 2026; 47/47
  for the original three-level game on 18 October 2026).
- This machine has no Git installed, so the repository was **not** created or
  pushed — follow steps 3–5 above after installing Git (or upload the files
  through GitHub's web interface, which is how this project is normally
  published).

## 📄 License / data

The 180 categories and their word lists were supplied by the project owner and
are included complete and unmodified in `js/wordbank.js`.
