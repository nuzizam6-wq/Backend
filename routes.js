// routes.js – Semua REST API endpoint
const express = require('express');
const bcrypt  = require('bcryptjs');
const { stmt, roomId } = require('./db');
const { signToken, requireAuth } = require('./auth');

const router = express.Router();

// ── POST /api/register ──────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { username, name, password, avatar } = req.body;

    if (!username || !name || !password)
      return res.status(400).json({ error: 'username, name, dan password wajib diisi' });

    if (username.length < 3 || username.length > 20)
      return res.status(400).json({ error: 'Username harus 3–20 karakter' });

    if (/\s/.test(username))
      return res.status(400).json({ error: 'Username tidak boleh mengandung spasi' });

    if (password.length < 4)
      return res.status(400).json({ error: 'Password minimal 4 karakter' });

    const hashed = await bcrypt.hash(password, 10);
    const ava = avatar || '😀';

    try {
      stmt.createUser.run(username.toLowerCase(), name.trim(), hashed, ava);
    } catch (e) {
      if (e.message.includes('UNIQUE')) {
        return res.status(409).json({ error: 'Username sudah dipakai' });
      }
      throw e;
    }

    const user = stmt.getUserByUsername.get(username.toLowerCase());
    const token = signToken({ username: user.username, name: user.name });

    res.status(201).json({
      token,
      user: { username: user.username, name: user.name, avatar: user.avatar }
    });
  } catch (e) {
    console.error('[register]', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── POST /api/login ─────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'username dan password wajib diisi' });

    const user = stmt.getUserByUsername.get(username.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Username atau password salah' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Username atau password salah' });

    const token = signToken({ username: user.username, name: user.name });

    res.json({
      token,
      user: { username: user.username, name: user.name, avatar: user.avatar }
    });
  } catch (e) {
    console.error('[login]', e);
    res.status(500).json({ error: 'Server error' });
  }
});

// ── GET /api/me ─────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => {
  const user = stmt.getUserByUsername.get(req.user.username);
  if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
  res.json({ username: user.username, name: user.name, avatar: user.avatar });
});

// ── PUT /api/me ─────────────────────────────────────────────────
router.put('/me', requireAuth, (req, res) => {
  const { name, avatar } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Nama tidak boleh kosong' });

  stmt.updateProfile.run(name.trim(), avatar || '😀', req.user.username);
  const user = stmt.getUserByUsername.get(req.user.username);
  res.json({ username: user.username, name: user.name, avatar: user.avatar });
});

// ── GET /api/users/:username ────────────────────────────────────
// Cari user by username (untuk tambah kontak)
router.get('/users/:username', requireAuth, (req, res) => {
  const user = stmt.getUserByUsername.get(req.params.username.toLowerCase());
  if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
  // Jangan return password!
  res.json({ username: user.username, name: user.name, avatar: user.avatar });
});

// ── GET /api/contacts ───────────────────────────────────────────
router.get('/contacts', requireAuth, (req, res) => {
  const contacts = stmt.getContacts.all(req.user.username);

  // Tambahkan last message & unread count per kontak
  const enriched = contacts.map(c => {
    const rid = roomId(req.user.username, c.username);
    const last = stmt.getLastMessage.get(rid);
    const { count: unread } = stmt.getUnreadCount.get(rid, req.user.username);
    return { ...c, lastMessage: last || null, unread };
  });

  res.json(enriched);
});

// ── POST /api/contacts ──────────────────────────────────────────
router.post('/contacts', requireAuth, (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'username diperlukan' });

  const target = stmt.getUserByUsername.get(username.toLowerCase());
  if (!target) return res.status(404).json({ error: `User @${username} tidak ditemukan` });

  if (target.username === req.user.username)
    return res.status(400).json({ error: 'Tidak bisa menambah diri sendiri' });

  stmt.addContact.run(req.user.username, target.username);
  res.status(201).json({ username: target.username, name: target.name, avatar: target.avatar });
});

// ── DELETE /api/contacts/:username ──────────────────────────────
router.delete('/contacts/:username', requireAuth, (req, res) => {
  stmt.deleteContact.run(req.user.username, req.params.username.toLowerCase());
  res.json({ ok: true });
});

// ── GET /api/messages/:withUser ─────────────────────────────────
router.get('/messages/:withUser', requireAuth, (req, res) => {
  const rid = roomId(req.user.username, req.params.withUser);
  const offset = parseInt(req.query.offset) || 0;
  const messages = stmt.getMessages.all(rid, offset);

  // Tandai sebagai sudah dibaca
  stmt.markRead.run(rid, req.user.username);

  res.json(messages);
});

module.exports = router;
