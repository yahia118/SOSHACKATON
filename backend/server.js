// SOS Merci: hackathon prototype, not the official SOS Villages d'Enfants site.
// A thank-you site: it never collects money (no payment, no donation form).

const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const multer = require('multer');

const config = require('./src/config');
const db = require('./src/db');
const auth = require('./src/auth');
const { parseReceipt, checkReceipt, sameReceipt } = require('./src/receipt');
const { readReceiptText, warmUp } = require('./src/ocr');
const { currentProgress, computeProgress } = require('./src/progress');
const chatbot = require('./src/chatbot');
const goals = require('./src/goals');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true); // behind Netlify / Render: req.ip = the visitor's address

// CORS: only needed when the frontend is hosted on another address than this API.
// Set FRONTEND_ORIGIN, e.g. "https://sos-merci.netlify.app" (several: comma-separated).
const ALLOWED_ORIGINS = (process.env.FRONTEND_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: '10kb' }));
app.use(auth.loadUser);
// By default the API also serves the website from ../frontend, so one deploy is enough.
// Set FRONTEND_DIR to serve it from elsewhere, or SERVE_FRONTEND=false for an API-only server.
const FRONTEND_DIR = process.env.FRONTEND_DIR || path.join(__dirname, '..', 'frontend');
if (process.env.SERVE_FRONTEND !== 'false' && fs.existsSync(FRONTEND_DIR)) {
  app.use(express.static(FRONTEND_DIR, { extensions: ['html'] }));
}

const upload = multer({
  storage: multer.memoryStorage(), // the photo stays in memory and is dropped after the request
  limits: { fileSize: config.MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, /^image\//.test(file.mimetype)),
});

// ---------- Accounts ----------

app.post('/api/auth/signup', async (req, res) => {
  const { email, password } = req.body || {};
  const result = await auth.createUser(email, password);
  if (result.error) return res.status(400).json({ ok: false, code: result.error });
  await auth.startSession(res, result.userId);
  res.json({ ok: true });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  const result = await auth.checkLogin(email, password);
  if (result.error) return res.status(401).json({ ok: false, code: result.error });
  await auth.startSession(res, result.userId);
  res.json({ ok: true });
});

app.post('/api/auth/logout', async (req, res) => {
  await auth.endSession(req, res);
  res.json({ ok: true });
});

app.get('/api/me', async (req, res) => {
  if (!req.user) return res.json({ ok: true, user: null });
  const donations = await db.all(
    'SELECT millimes, scanned_at FROM donations WHERE user_id = ? ORDER BY scanned_at DESC, id DESC', req.user.id);
  const totalMillimes = donations.reduce((s, d) => s + Number(d.millimes), 0);
  res.json({
    ok: true,
    user: {
      email: req.user.email,
      memberSince: req.user.created_at,
      totalMillimes,
      receipts: donations.length,
      donations: donations.map((d) => ({ millimes: Number(d.millimes), scannedAt: d.scanned_at })),
      goal: await goals.active(req.user.id),
      achievedGoals: await goals.achieved(req.user.id),
    },
  });
});

// ---------- Personal goals ----------

app.get('/api/goals/options', (_req, res) => {
  res.json({ ok: true, options: goals.options(), customMaxDT: config.PERSONAL_CUSTOM_MAX_DT });
});

app.post('/api/me/goal', auth.requireUser, async (req, res) => {
  const result = await goals.choose(req.user.id, req.body || {});
  if (result.error) return res.status(400).json({ ok: false, code: result.error });
  res.json({ ok: true, goal: result.goal });
});

app.post('/api/me/goal/cancel', auth.requireUser, async (req, res) => {
  await goals.cancel(req.user.id);
  res.json({ ok: true });
});

// ---------- Health: which database is in use (no secrets) ----------
app.get('/api/health', async (_req, res) => {
  await db.ready;
  const problem = db.problem();
  res.json({
    ok: !problem,
    database: db.where, // "turso" = accounts are kept; "local file" = erased when the server restarts
    accountsKeptAfterRestart: db.where === 'turso' && !problem,
    databaseProblem: problem, // e.g. a wrong Turso URL or token (never shows the token)
    settingsSeen: db.configured, // which settings the server actually received (true/false only)
    chatbotAI: Boolean(process.env.ANTHROPIC_API_KEY),
  });
});

// ---------- Collective progress ----------

app.get('/api/progress', async (_req, res) => {
  // Also used as Render's health check: if the database is down, still answer (demo baseline only)
  // so a database problem never blocks a deploy; /api/health shows the problem.
  let progress;
  try {
    progress = await currentProgress();
  } catch (e) {
    console.error('progress: database unavailable -', e.message);
    progress = { ...computeProgress(config.DEMO_BASELINE_DT), demoBaselineDT: config.DEMO_BASELINE_DT, databaseUnavailable: true };
  }
  res.json({ ok: true, progress });
});

// ---------- Receipt scan (logged-in donors only) ----------

app.post('/api/receipts', auth.requireUser, (req, res, next) => {
  upload.single('photo')(req, res, (err) => {
    if (err && err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ ok: false, code: 'TOO_BIG' });
    if (err) return next(err);
    next();
  });
}, async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, code: 'NO_PHOTO' });

    const text = await readReceiptText(req.file.buffer);
    const parsed = parseReceipt(text);
    const read = {
      donationCount: parsed.donationCount,
      millimes: parsed.donationMillimes,
      date: parsed.date,
      time: parsed.time,
    };

    const problem = checkReceipt(parsed, {
      maxAgeDays: config.MAX_RECEIPT_AGE_DAYS,
      timeZone: config.TIME_ZONE,
    });
    if (problem) return res.status(422).json({ ok: false, code: problem, read });

    const before = await currentProgress();
    const personalBefore = await goals.active(req.user.id);
    // Already scanned, by this donor or by anyone else?
    const candidates = await db.all(
      'SELECT user_id, scanned_at, time_key, store_key FROM donations WHERE time_key = ? OR fingerprint = ?',
      parsed.timeKey, parsed.fingerprint);
    const existing = candidates.find((row) => sameReceipt(row, parsed) || !row.time_key);
    if (existing) {
      return res.status(409).json({
        ok: false,
        code: 'ALREADY_USED',
        scannedAt: existing.scanned_at,
        byYou: Number(existing.user_id) === req.user.id,
        read,
      });
    }

    try {
      await db.run('INSERT INTO donations (user_id, millimes, fingerprint, time_key, store_key) VALUES (?, ?, ?, ?, ?)',
        req.user.id, parsed.donationMillimes, parsed.fingerprint, parsed.timeKey, parsed.storeKey);
    } catch (e) {
      if (/UNIQUE/i.test(String(e.message))) {
        return res.status(409).json({ ok: false, code: 'ALREADY_USED', byYou: false, read });
      }
      throw e;
    }

    const personal = await goals.afterDonation(req.user.id);
    res.json({
      ok: true, read, before, after: await currentProgress(),
      personal: { before: personalBefore, after: personal.goal, reached: personal.reached },
    });
  } catch (e) {
    next(e);
  }
});

// ---------- Chatbot "3am Khmayes" (answers from sosve.tn) ----------

// Small per-visitor limit so the Claude API key can't be drained: 15 questions / 5 minutes.
const chatHits = new Map();
function chatAllowed(ip) {
  const now = Date.now();
  const recent = (chatHits.get(ip) || []).filter((t) => now - t < 5 * 60_000);
  if (recent.length >= 15) return false;
  recent.push(now);
  chatHits.set(ip, recent);
  if (chatHits.size > 5000) chatHits.clear();
  return true;
}

app.post('/api/chat', async (req, res, next) => {
  try {
    if (!chatAllowed(req.ip)) return res.status(429).json({ ok: false, code: 'TOO_MANY_QUESTIONS' });
    const { message, history, lang } = req.body || {};
    const reply = await chatbot.ask(message, history, lang === 'fr' ? 'fr' : 'ar');
    res.json({ ok: true, ...reply });
  } catch (e) {
    next(e);
  }
});

// ---------- Errors & SPA fallback ----------

app.use('/api', (_req, res) => res.status(404).json({ ok: false, code: 'NOT_FOUND' }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ ok: false, code: 'SERVER_ERROR' });
});

const PORT = Number(process.env.PORT) || 3000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`SOS Merci running on http://localhost:${PORT} (database: ${db.where})`);
    if (db.where !== 'turso' && process.env.NODE_ENV === 'production') {
      console.warn('WARNING: no TURSO_DATABASE_URL - accounts are stored on this server\'s disk and are lost when it restarts.');
    }
    warmUp().then(() => console.log('OCR ready')).catch((e) => console.error('OCR failed to start', e));
  });
}

module.exports = app;
