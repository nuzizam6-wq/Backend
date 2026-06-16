// db.js – Setup SQLite database
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, 'chatku.db');
const db = new Database(DB_PATH);

// Aktifkan WAL mode untuk performa lebih baik
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── Buat tabel jika belum ada ──────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    username    TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    name        TEXT    NOT NULL,
    password    TEXT    NOT NULL,
    avatar      TEXT    NOT NULL DEFAULT '😀',
    created_at  INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    owner      TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    contact    TEXT NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    added_at   INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(owner, contact)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id    TEXT    NOT NULL,
    from_user  TEXT    NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    to_user    TEXT    NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    text       TEXT    NOT NULL,
    sent_at    INTEGER NOT NULL DEFAULT (unixepoch('now','subsec') * 1000),
    read_at    INTEGER
  );

  CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_id, sent_at);
  CREATE INDEX IF NOT EXISTS idx_contacts_owner ON contacts(owner);
`);

// ── Helper room ID (selalu konsisten antar dua user) ───────────
function roomId(a, b) {
  return [a.toLowerCase(), b.toLowerCase()].sort().join('__');
}

// ── User queries ───────────────────────────────────────────────
const stmt = {
  createUser:   db.prepare('INSERT INTO users (username, name, password, avatar) VALUES (?, ?, ?, ?)'),
  getUserByUsername: db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE'),
  updateProfile: db.prepare('UPDATE users SET name = ?, avatar = ? WHERE username = ?'),

  addContact:   db.prepare('INSERT OR IGNORE INTO contacts (owner, contact) VALUES (?, ?)'),
  getContacts:  db.prepare(`
    SELECT u.username, u.name, u.avatar
    FROM contacts c
    JOIN users u ON u.username = c.contact
    WHERE c.owner = ?
    ORDER BY c.added_at ASC
  `),
  deleteContact: db.prepare('DELETE FROM contacts WHERE owner = ? AND contact = ?'),

  saveMessage: db.prepare(`
    INSERT INTO messages (room_id, from_user, to_user, text)
    VALUES (?, ?, ?, ?)
  `),
  getMessages: db.prepare(`
    SELECT id, from_user, to_user, text, sent_at, read_at
    FROM messages
    WHERE room_id = ?
    ORDER BY sent_at ASC
    LIMIT 100 OFFSET ?
  `),
  markRead: db.prepare(`
    UPDATE messages
    SET read_at = unixepoch('now','subsec') * 1000
    WHERE room_id = ? AND to_user = ? AND read_at IS NULL
  `),
  getUnreadCount: db.prepare(`
    SELECT COUNT(*) as count FROM messages
    WHERE room_id = ? AND to_user = ? AND read_at IS NULL
  `),
  getLastMessage: db.prepare(`
    SELECT from_user, text, sent_at FROM messages
    WHERE room_id = ? ORDER BY sent_at DESC LIMIT 1
  `),
};

module.exports = { db, stmt, roomId };
