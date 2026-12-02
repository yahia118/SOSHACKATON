# SOS Merci – frontend

The website donors see (hackathon prototype, not the official SOS site). Plain HTML, CSS and JavaScript:
no framework and no build step. **Arabic (right-to-left) and French (left-to-right)**, SOS charter colours and fonts.

**Languages:** the «FR / ع» button in the header switches language (kept in the browser; `?lang=fr` or `?lang=ar` in
the address also works). `i18n.js` holds the French translation of every Arabic text, keyed by the Arabic sentence;
scripts call `t('…')` for the texts they build.

**Responsive:** phone layout (bottom tab bar) below 960 px; PC layout from 960 px (menu in the top bar, two-column pages,
big goal photos, drag-and-drop receipt upload on the scan page). Screenshots: `docs/screenshots/` (phone) and
`docs/screenshots/desktop/` (PC).

```
index.html     all pages (home, log in, sign up, scan, checking, thank-you, refused, impact, 1 dinar operation, account)
styles.css     the design (SOS cyan / blue / navy, Heart Rose accents, Cairo + Quicksand, pill buttons)
app.js         page switching (#/scan, #/thanks…), calls to the backend API, animations
kid.js         talking child on the thank-you page (picks a school supply from the amount; demo prices)
chat.js        chatbot «عم خميس» (button bottom-left): answers from sosve.tn via the backend /api/chat, with source links
config.js      address of the backend API
i18n.js        Arabic / French: dictionary, t(), language switch
img/           logo, goal photos (pens, books, bus), partners
```

## Run

The frontend needs the backend. The easy way: start the backend (`cd ../backend && npm install && npm start`); it
serves this folder at http://localhost:3000.

## Host it separately (optional)

1. Put the backend online (e.g. Render) and note its address, e.g. `https://sos-merci-api.onrender.com`.
2. In `config.js` set `window.SOS_API_BASE = 'https://sos-merci-api.onrender.com';`
3. Publish this folder on any static host (Netlify, Vercel, GitHub Pages…). All paths are relative, so a sub-folder works.
4. On the backend set `FRONTEND_ORIGIN` to the frontend's address, e.g. `https://sos-merci.netlify.app`.

Some browsers (Safari) block cookies between two different sites. If login does not stick there, use the
single-service setup (backend serving this folder) or put both on the same domain.

## Pages and routes

| Route | Page | Logged in? |
|---|---|---|
| `#/` | Home: slogan, shared goals; log in card (guests) or Scan button (members) | – |
| `#/login`, `#/signup` | Email + password | guests |
| `#/scan` | Proverb « فليس مع فليس يولي قديس », take or pick a photo | yes |
| `#/checking` | Animated checks | yes |
| `#/thanks` | Thank-you adapted to the amount, goals moving, share | yes |
| `#/rejected` | Why the receipt was refused | yes |
| `#/impact` | Progress ring + goals with photos | – |
| `#/dinar` | The 1 dinar operation explained | – |
| `#/account` | Totals, history, log out | yes |
