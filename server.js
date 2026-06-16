// server.js – Entry point ChatKu Backend
const express = require('express');
const http    = require('http');
const cors    = require('cors');
const path    = require('path');

const routes         = require('./routes');
const { setupWebSocket } = require('./ws');

const app    = express();
const server = http.createServer(app);
const PORT   = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────────
app.use(cors({
  origin: '*', // Di production, ganti dengan domain frontend kamu
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Static frontend ─────────────────────────────────────────────
// Taruh file chatku.html di folder public/ → otomatis di-serve
app.use(express.static(path.join(__dirname, 'public')));

// ── REST API ────────────────────────────────────────────────────
app.use('/api', routes);

// ── Health check ────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ── 404 fallback ────────────────────────────────────────────────
app.use((_, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan' }));

// ── Error handler ───────────────────────────────────────────────
app.use((err, _, res, __) => {
  console.error('[ERROR]', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── WebSocket ───────────────────────────────────────────────────
setupWebSocket(server);

// ── Start ───────────────────────────────────────────────────────
server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  ╔════════════════════════════════╗');
  console.log('  ║   💬  ChatKu Server Running     ║');
  console.log(`  ║   http://localhost:${PORT}          ║`);
  console.log(`  ║   ws://localhost:${PORT}/ws         ║`);
  console.log('  ╚════════════════════════════════╝');
  console.log('');
});

module.exports = server;
