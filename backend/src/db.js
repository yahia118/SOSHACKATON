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

const remote = process.env.TURSO_DATABASE_URL;
let url;
if (remote) {
  url = remote;
} else {
  const file = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'sos.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  url = `file:${file}`;
}

const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });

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
  await client.executeMultiple(SCHEMA);
  for (const col of ['time_key TEXT', 'store_key TEXT']) {
    try {
      await client.execute(`ALTER TABLE donations ADD COLUMN ${col}`);
    } catch (e) {
      if (!/duplicate column/i.test(String(e.message))) throw e;
    }
  }
  await client.execute('CREATE INDEX IF NOT EXISTS donations_time_key ON donations (time_key)');
})();

async function query(sql, args = []) {
  await ready;
  return client.execute({ sql, args });
}

module.exports = {
  where: remote ? 'turso' : 'local file',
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
