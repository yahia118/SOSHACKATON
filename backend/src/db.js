// Database. What is stored, and nothing else (rule Q6):
//  - users: email + salted password hash
//  - sessions: random login token
//  - donations: amount, scan time, and a SHA-256 fingerprint of the receipt
//    (never the photo, the store, the ticket number or the receipt text)
//  - user_goals: the personal goal a donor picked
//
// Where the data lives:
//  - TURSO_DATABASE_URL set (+ TURSO_AUTH_TOKEN): a Turso database (hosted SQLite). Use this in
//    production: free hosts like Render wipe their disk on every restart, which erased accounts.
//  - otherwise: a local SQLite file (DB_FILE, default backend/data/sos.db), for development and tests.

const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@libsql/client');

// Settings pasted into a hosting dashboard often carry a hidden space or line break
// (e.g. "libsql://….turso.io\n"), which makes the URL invalid: trim them.
const clean = (v) => (v ? String(v).trim().replace(/^["']|["']$/g, '').trim() : '');
const remote = clean(process.env.TURSO_DATABASE_URL);
const token = clean(process.env.TURSO_AUTH_TOKEN).replace(/^Bearer\s+/i, '');
let url;
if (remote) {
  url = remote;
} else {
  const file = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'sos.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  url = `file:${file}`;
}

let client = null;
let initError = null;
try {
  client = createClient({ url, authToken: token || undefined });
} catch (e) {
  initError = e; // e.g. an invalid TURSO_DATABASE_URL: reported on /api/health instead of crashing
  console.error(`DATABASE ERROR (turso): ${e.message}`);
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    email      TEXT NOT NULL UNIQUE,
    pass_hash  TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS user_goals (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    goal_id        TEXT NOT NULL,
    title          TEXT NOT NULL,
    target_millimes INTEGER NOT NULL,
    after_donation_id INTEGER NOT NULL DEFAULT 0, -- only receipts scanned after choosing count
    started_at     TEXT NOT NULL DEFAULT (datetime('now')),
    completed_at   TEXT
  );

  CREATE TABLE IF NOT EXISTS donations (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    millimes    INTEGER NOT NULL,
    fingerprint TEXT NOT NULL UNIQUE,
    time_key    TEXT,               -- hash of date + time: finds the same receipt scanned by anyone
    store_key   TEXT,               -- hash of the store number, when printed
    scanned_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
`;

// Creates the tables once (and adds the newer columns to older databases); every query waits for it.
const ready = (async () => {
  if (initError) return;
  await client.executeMultiple(SCHEMA);
  for (const col of ['time_key TEXT', 'store_key TEXT']) {
    try {
      await client.execute(`ALTER TABLE donations ADD COLUMN ${col}`);
    } catch (e) {
      if (!/duplicate column/i.test(String(e.message))) throw e;
    }
  }
  await client.execute('CREATE INDEX IF NOT EXISTS donations_time_key ON donations (time_key)');
})().catch((e) => {
  // Keep the server up and explain the problem on /api/health instead of crashing on start
  // (a crash makes Render silently keep the previous version running).
  initError = e;
  console.error(`DATABASE ERROR (${remote ? 'turso' : 'local file'}): ${e.message}`);
});

async function query(sql, args = []) {
  await ready;
  if (initError) throw initError;
  return client.execute({ sql, args });
}

// Short, secret-free description of a database problem, for /api/health.
function problem() {
  if (!initError) return null;
  return String(initError.message || initError).replace(/[A-Za-z0-9_-]{40,}/g, '[hidden]').slice(0, 300);
}

module.exports = {
  where: remote ? 'turso' : 'local file',
  problem,
  configured: {
    TURSO_DATABASE_URL: Boolean(remote),
    TURSO_AUTH_TOKEN: Boolean(token),
    urlLooksRight: remote ? /^(libsql|https|wss):\/\/[^\s]+$/.test(remote) : null,
  },
  ready,
  // First row (or undefined)
  get: async (sql, ...args) => (await query(sql, args)).rows[0],
  // All rows
  all: async (sql, ...args) => (await query(sql, args)).rows,
  // INSERT / UPDATE / DELETE → { lastInsertRowid: number, changes: number }
  run: async (sql, ...args) => {
    const r = await query(sql, args);
    return { lastInsertRowid: r.lastInsertRowid === undefined ? 0 : Number(r.lastInsertRowid), changes: r.rowsAffected };
  },
};
