// SQLite database (built into Node 22, no native module to install).
// What is stored, and nothing else (rule Q6):
//  - users: email + salted password hash
//  - sessions: random login token
//  - donations: amount, scan time, and a SHA-256 fingerprint of the receipt
//    (never the photo, the store, the ticket number or the receipt text).

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'sos.db');
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });

const db = new DatabaseSync(DB_FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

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
    scanned_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

module.exports = db;
