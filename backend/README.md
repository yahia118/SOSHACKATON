# SOS Merci – backend

The API of the SOS Merci hackathon prototype (not the official SOS site): accounts, receipt reading (OCR),
receipt checks, database and the shared goals. Node.js + Express + SQLite (built into Node).

## Run

Requires **Node.js 22.13 or newer**.

```bash
npm install
npm start      # http://localhost:3000
npm test       # parser unit tests + end-to-end test (sign up → scan the sample receipt → duplicate refused)
```

By default it also serves the website from `../frontend`, so opening http://localhost:3000 shows the whole site.

## Settings (environment variables, all optional)

| Variable | Default | What |
|---|---|---|
| `PORT` | `3000` | port to listen on |
| `TURSO_DATABASE_URL` | | **Use this in production.** Address of a [Turso](https://turso.tech) database (`libsql://…turso.io`). Free hosts like Render wipe their disk on every restart, which erased accounts ("user not found" after a while). |
| `TURSO_AUTH_TOKEN` | | Turso token for that database |
| `DB_FILE` | `backend/data/sos.db` | local SQLite file, used when `TURSO_DATABASE_URL` is not set (development, tests) |
| `NODE_ENV` | | `production` → secure cookies (use behind HTTPS) |
| `SERVE_FRONTEND` | `true` | `false` → API only |
| `FRONTEND_DIR` | `../frontend` | where the website files are |
| `FRONTEND_ORIGIN` | | address of a frontend hosted elsewhere, e.g. `https://sos-merci.netlify.app` (comma-separated for several). Turns on CORS and cross-site cookies (`SameSite=None; Secure`, so HTTPS is required). |
| `MAX_RECEIPT_AGE_DAYS` | `30` | receipts older than this are refused |
| `ANTHROPIC_API_KEY` | | Claude API key for the chatbot «عم خميس». Without it the chatbot only quotes the best sosve.tn passage word for word. |
| `CHAT_MODEL` | `claude-opus-5-5` | Claude model used by the chatbot |

## Chatbot «عم خميس» (3am Khmayes)

`POST /api/chat` `{message, history}` → `{ok, answer, sources:[{n,url,title}], mode:"ai"|"search"}`. No login needed;
limited to 15 questions per visitor per 5 minutes.

* Knowledge: `knowledge/sosve.json`, the text of 210 pages of the official site sosve.tn (menus and footers removed).
  Refresh it with `npm run crawl`.
* For each question, a BM25 search (`src/knowledge.js`, Arabic/French normalisation, Tunisian verb prefixes) picks
  the best passages, plus a few key pages (who we are, 1 dinar operation, how to donate, contact, volunteering).
* With `ANTHROPIC_API_KEY`: Claude (`claude-opus-5-5`, effort `low`, server-side refusal fallback enabled) answers
  **any question**, as a warm Tunisian uncle whose specialty is the SOS movement. Facts about SOS Tunisia come from
  those passages and are cited as `[1]`, `[2]` (the website turns them into links to sosve.tn); other questions are
  answered from Claude's general knowledge. Replies in the user's language (derja, Arabic, French, English).
* Without a key, or if the API fails: the best passage is shown word for word with its link.

Goals, prices and demo numbers are in [`src/config.js`](src/config.js): pens 1 DT (20 pens = 20 DT), book 5 DT (demo),
bus 150,000 DT (estimate), demo starting amount 14 DT.

## Code

```
server.js          Express app + routes (/api/auth/*, /api/me, /api/progress, /api/receipts)
src/receipt.js     reads amount / date / time / total from the OCR text, builds the fingerprint, accepts or refuses
src/ocr.js         photo clean-up (sharp) + Tesseract.js (French + English models, no API key)
src/progress.js    shared pool of donations → goals, filled in order: pens, books, bus
src/auth.js        email + password accounts (scrypt), sessions (httpOnly cookie)
src/db.js          database (Turso in production, local SQLite file otherwise): users, sessions, user_goals,
                   donations (amount + hashed fingerprint only)
src/config.js      all demo numbers and prices
src/chatbot.js     chatbot «عم خميس»: picks sosve.tn passages, asks Claude, links the cited pages
src/knowledge.js   search over the sosve.tn text
knowledge/         sosve.json (text of the official site) - scripts/crawl-sosve.js rebuilds it
test/              tests + sample-receipt-mg.jpg (a real MG receipt with 3 × DON VOLONTAIRE = 3 DT)
```

See the root [README](../README.md) for the API endpoints and how the receipt check works.
