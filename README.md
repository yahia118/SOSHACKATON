# SOS Merci – شكراً على دينارك

> **Hackathon prototype** ("Code for a Cause", SOS SUP'COM). **This is not the official SOS Villages d'Enfants Tunisie website.**
> The site **thanks** donors; it never collects money (no payment, no donation form).

In partner supermarkets, shoppers can add a voluntary donation of 1 DT or more at the checkout; it appears on the receipt as
"Don volontaire SOS" (on MG receipts: `DON VOLONTAI`). SOS Merci lets a donor scan that receipt, then:

1. finds the donation amount on the receipt (e.g. 3 × `DON VOLONTAI 1.000` → **3 DT**),
2. checks the receipt date (not in the future, not older than 30 days),
3. refuses a receipt that was **already scanned** (by anyone),
4. thanks the donor according to the amount, and
5. shows the shared progress toward the goals: **20 pens (20 DT) → 10 books → a school bus**.

The interface is in **Arabic (right-to-left) and French**, works on phone and PC, and follows the SOS charter
(colours, Cairo/Quicksand fonts, pill buttons, warm tone). A chatbot, «عم خميس» (3am Khmayes), answers any question,
with SOS Villages d'Enfants as his specialty (facts about SOS Tunisia from sosve.tn, with links).

## Pages

| Page | What it does |
|---|---|
| Home (`#/`) | Slogan «دينارك ... يساهم في قرايتهم», shared goals. Logged out: a "members only" card with Log in, **no scan**. Logged in: totals + **Scan** button. |
| Log in / Sign up (`#/login`, `#/signup`) | Email + password only. |
| Scan (`#/scan`, members only) | Proverb « فليس مع فليس يولي قديس », take a photo or pick one from the gallery, preview, then check. |
| Checking (`#/checking`) | Animated steps: read receipt → donation found → date valid → not used before. |
| Thank you (`#/thanks`) | Heart + confetti, the amount, a message adapted to the amount, the goal that moved ("♥ منك"), share button. |
| Refused (`#/rejected`) | Already used / date too old / date in the future / no donation line / unreadable photo / not a receipt. |
| Our impact (`#/impact`) | Progress ring and the three goals with photos. |
| The 1 dinar operation (`#/dinar`) | What it is and how it works in 4 steps, partners. |
| My account (`#/account`) | Total given, number of receipts, history, log out. |

## How the receipt check works

* **OCR** with [Tesseract.js](https://github.com/naptha/tesseract.js) (French + English models), on the server, free, no API key.
  The photo is cleaned up first (rotation, greyscale, contrast) with [sharp](https://sharp.pixelplumbing.com/).
* **Amount** (`backend/src/receipt.js`): every line matching `DON VOLONT…` (tolerant to OCR mistakes like `D0N`) is counted; the amount is
  read from the **right-hand column** (line total), which prints more cleanly than the unit price. If it can't be read,
  the line counts as 1 DT × quantity (the minimum donation).
* **Date**: `DD/MM/YYYY` + `HH:MM:SS`, compared with today's date in Tunisia.
* **Already used?** Checked against **every account**, not only the donor's own. Two photos of the same receipt
  (other phone, angle, light) don't always read the total or the ticket number the same way, but they read the
  **date and time to the second** the same way. So a receipt counts as already used when a stored receipt has the
  same date + time, unless both show a store number (e.g. «Magasin 00136») and the numbers differ, which means two
  different stores printed a receipt in the same second. Only SHA-256 hashes of these values are stored.

## What is stored (rule Q6)

Only: the account email, a salted **scrypt** hash of the password, a login session token, and for each scan **the donation amount,
the scan time and the receipt fingerprint (a hash)**. The receipt photo, store, ticket number and receipt text are never stored:
the photo stays in memory during the request and is then dropped.

## Demo data (rule Q5)

Everything that is not a real SOS figure is in [`backend/src/config.js`](backend/src/config.js) and is labelled **«بيانات تجريبية»** (demo data) in the UI:

* `DEMO_BASELINE_DT = 14`: amount "already collected" so the goals aren't empty on day one.
* Prices: pens 1 DT (from the brief: 20 pens = 20 DT); book **5 DT** is a demo guess; bus **150,000 DT** is an estimate
  for a new 9-seat minibus like the Renault Trafic in the SOS photo (a used 2022 Trafic is listed at about 55,000 DT in
  Tunisia; new from €42,900 in France). Small bus percentages are shown with decimals (e.g. `0.002%`) so every dinar still shows.
* Shared goals ("أهدافنا معاً", the sum of everyone's donations) fill one after the other:
  **100,000 pens** (100,000 DT), then **100,000 books** (500,000 DT), then **10 buses** (1,500,000 DT).
* Personal goals ("هدفي الشخصي"): a logged-in donor picks 10 pens (10 DT), 5 books (25 DT), one month of school
  transport for a child (60 DT = 300,000 DT ÷ 500 children ÷ 10 months, from the real sosve.tn project) or a custom
  amount; only receipts scanned **after** choosing count. Reached goals are kept in "أهدافي المحقّقة".

Real facts shown, all from [sosve.tn](https://www.sosve.tn): the slogan «دينارك ... يساهم في قرايتهم», "more than 60,000 children
at risk of dropping out of school each year", the partner supermarkets, and the "Transport vers la Réussite de 500 enfants et
jeunes" project (300,000 TND per school year).

## Repository layout: frontend and backend

```
frontend/   the website donors see: plain HTML/CSS/JS, no build step      → see frontend/README.md
backend/    the API: accounts, receipt OCR, checks, database, goals       → see backend/README.md
docs/       design mockups and screenshots of the working site
```

The frontend only talks to the backend through these HTTP endpoints (JSON, session cookie):

| Method | Path | What |
|---|---|---|
| POST | `/api/auth/signup` | `{email, password}` → creates the account and logs in |
| POST | `/api/auth/login` | `{email, password}` → logs in |
| POST | `/api/auth/logout` | logs out |
| GET | `/api/me` | the logged-in donor (email, total, receipts, history) or `null` |
| GET | `/api/progress` | the shared goals (pens, books, bus) |
| GET | `/api/goals/options` | personal goal choices |
| POST | `/api/me/goal` | `{goalId}` or `{goalId:"custom", customDT}` → choose a personal goal |
| POST | `/api/me/goal/cancel` | drop the current personal goal |
| POST | `/api/chat` | `{message, history}` → chatbot «عم خميس» answer from sosve.tn, with sources |
| POST | `/api/receipts` | multipart `photo` (logged in only) → `{ok, read, before, after}` or `{ok:false, code}` |

Refusal codes: `ALREADY_USED`, `DATE_TOO_OLD`, `DATE_FUTURE`, `NO_DONATION`, `UNREADABLE`, `NOT_RECEIPT`, `TOO_BIG`, `LOGIN_REQUIRED`.

## Run it (both parts together)

Requires **Node.js 22.13 or newer** (uses the built-in `node:sqlite`).

```bash
cd backend
npm install
npm start          # http://localhost:3000 (serves the API and the frontend folder)
npm test           # unit tests + an end-to-end test that runs OCR on test/sample-receipt-mg.jpg
```

## Put it online (rule Q2)

**Simplest: one service.** On [Render](https://render.com): New → Web Service → this repo, root directory `backend`,
build command `npm install`, start command `npm start`, environment `NODE_ENV=production`. The backend also serves `../frontend`.

**Keep accounts: use a Turso database.** Render's free disk is wiped whenever the service restarts (after 15 minutes
without visits, and on every deploy), which erased the accounts. Create a free database on [turso.tech](https://turso.tech)
and set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` on Render (see `backend/README.md`).

**Chatbot:** set `ANTHROPIC_API_KEY` on Render so «عم خميس» can answer any question.

**Or two services** (frontend on Netlify, backend on Render): deploy `backend/` on Render (root directory `backend`,
env `NODE_ENV=production`, `NODE_VERSION=22`), then put the Render address in **`frontend/_redirects`**
(`/api/*  https://<your-backend>.onrender.com/api/:splat  200!`). Netlify then forwards `/api` to Render, so the
browser sees one site (no CORS, login works in Safari).

The first scan after start-up takes a few seconds longer while the OCR models load.

## Credits and reused material

* Logo: SOS Villages d'Enfants, used unchanged.
* `frontend/img/bus.jpg` and `frontend/img/partners.png`: from [sosve.tn](https://www.sosve.tn) (official SOS site).
* `frontend/img/pens.jpg`: ["Colouring pencils.jpg"](https://commons.wikimedia.org/wiki/File:Colouring_pencils.jpg), Wikimedia Commons, CC BY-SA 3.0. See the file page for the author.
* `frontend/img/books.jpg`: ["Stack of multicolored books on a table.jpg"](https://commons.wikimedia.org/wiki/File:Stack_of_multicolored_books_on_a_table.jpg), Wikimedia Commons, CC0.
* Libraries: Express, Multer, Tesseract.js (+ `@tesseract.js-data` language models), sharp. Fonts: Cairo and Quicksand (Google Fonts).
* No code template was reused; the code and the design were written for this hackathon.
