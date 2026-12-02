// Email + password accounts. Passwords are hashed with scrypt (built into Node).
// The login is kept in an httpOnly cookie holding a random session token.

const crypto = require('node:crypto');
const db = require('./db');

const COOKIE = 'sos_sid';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = String(stored).split('$');
  if (scheme !== 'scrypt') return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function createUser(email, password) {
  email = normalizeEmail(email);
  if (!EMAIL_RE.test(email)) return { error: 'BAD_EMAIL' };
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) return { error: 'SHORT_PASSWORD' };
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return { error: 'EMAIL_TAKEN' };
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (email, pass_hash) VALUES (?, ?)')
    .run(email, hashPassword(password));
  return { userId: Number(lastInsertRowid) };
}

function checkLogin(email, password) {
  const user = db.prepare('SELECT id, pass_hash FROM users WHERE email = ?').get(normalizeEmail(email));
  if (!user || typeof password !== 'string' || !verifyPassword(password, user.pass_hash)) {
    return { error: 'BAD_LOGIN' };
  }
  return { userId: user.id };
}

function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, userId);
  res.cookie(COOKIE, token, {
    httpOnly: true,
    // Frontend on another site (FRONTEND_ORIGIN set): the cookie must be SameSite=None + Secure.
    sameSite: process.env.FRONTEND_ORIGIN ? 'none' : 'lax',
    secure: Boolean(process.env.FRONTEND_ORIGIN) || process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 3600 * 1000,
  });
}

function endSession(req, res) {
  const token = readToken(req);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie(COOKIE, {
    sameSite: process.env.FRONTEND_ORIGIN ? 'none' : 'lax',
    secure: Boolean(process.env.FRONTEND_ORIGIN) || process.env.NODE_ENV === 'production',
  });
}

function readToken(req) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
}

// Express middleware: sets req.user = { id, email } when logged in.
function loadUser(req, _res, next) {
  const token = readToken(req);
  if (token) {
    const row = db
      .prepare('SELECT u.id, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?')
      .get(token);
    if (row) req.user = row;
  }
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ ok: false, code: 'LOGIN_REQUIRED' });
  next();
}

module.exports = { createUser, checkLogin, startSession, endSession, loadUser, requireUser, hashPassword, verifyPassword };
