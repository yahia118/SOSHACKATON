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
| `DB_FILE` | `backend/data/sos.db` | SQLite database file |
| `NODE_ENV` | | `production` → secure cookies (use behind HTTPS) |
| `SERVE_FRONTEND` | `true` | `false` → API only |
| `FRONTEND_DIR` | `../frontend` | where the website files are |
| `FRONTEND_ORIGIN` | | address of a frontend hosted elsewhere, e.g. `https://sos-merci.netlify.app` (comma-separated for several). Turns on CORS and cross-site cookies (`SameSite=None; Secure`, so HTTPS is required). |
| `MAX_RECEIPT_AGE_DAYS` | `30` | receipts older than this are refused |

Goals, prices and demo numbers are in [`src/config.js`](src/config.js): pens 1 DT (20 pens = 20 DT), book 5 DT (demo),
bus 150,000 DT (estimate), demo starting amount 14 DT.

## Code

```
server.js          Express app + routes (/api/auth/*, /api/me, /api/progress, /api/receipts)
src/receipt.js     reads amount / date / time / total from the OCR text, builds the fingerprint, accepts or refuses
src/ocr.js         photo clean-up (sharp) + Tesseract.js (French + English models, no API key)
src/progress.js    shared pool of donations → goals, filled in order: pens, books, bus
src/auth.js        email + password accounts (scrypt), sessions (httpOnly cookie)
src/db.js          SQLite tables: users, sessions, donations (amount + hashed fingerprint only)
src/config.js      all demo numbers and prices
test/              tests + sample-receipt-mg.jpg (a real MG receipt with 3 × DON VOLONTAIRE = 3 DT)
```

See the root [README](../README.md) for the API endpoints and how the receipt check works.
