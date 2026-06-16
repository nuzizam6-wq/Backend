// ws.js – WebSocket handler untuk real-time chat
const { WebSocketServer } = require('ws');
const { verifyWsToken } = require('./auth');
const { stmt, roomId } = require('./db');

// Map: username → WebSocket connection
const clients = new Map();

function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    // Ambil token dari query string: ws://host/ws?token=xxx
    const url   = new URL(req.url, 'http://localhost');
    const token = url.searchParams.get('token');
    const user  = verifyWsToken(token);

    if (!user) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const username = user.username;
    console.log(`[WS] Connected: @${username}`);

    // Simpan koneksi (satu user bisa buka beberapa tab)
    if (!clients.has(username)) clients.set(username, new Set());
    clients.get(username).add(ws);

    // Kirim konfirmasi koneksi berhasil
    send(ws, { type: 'connected', username });

    // Broadcast ke kontak bahwa user ini online
    broadcastOnlineStatus(username, true);

    // ── Handle pesan masuk ──────────────────────────────────────
    ws.on('message', (raw) => {
      let data;
      try { data = JSON.parse(raw); } catch { return; }

      switch (data.type) {

        case 'message': {
          const { to, text } = data;
          if (!to || !text || !text.trim()) return;

          const rid = roomId(username, to);

          // Simpan ke database
          const result = stmt.saveMessage.run(rid, username, to, text.trim());
          const msg = {
            id: result.lastInsertRowid,
            from_user: username,
            to_user: to,
            text: text.trim(),
            sent_at: Date.now(),
            read_at: null,
          };

          // Kirim konfirmasi ke pengirim
          send(ws, { type: 'message_sent', message: msg });

          // Kirim ke penerima jika sedang online
          sendToUser(to, { type: 'message', message: msg });
          break;
        }

        case 'typing': {
          // Broadcast "sedang mengetik" ke lawan chat
          sendToUser(data.to, { type: 'typing', from: username, isTyping: data.isTyping });
          break;
        }

        case 'read': {
          // Tandai pesan sudah dibaca
          const rid = roomId(username, data.from);
          stmt.markRead.run(rid, username);
          sendToUser(data.from, { type: 'read', by: username });
          break;
        }

        case 'ping': {
          send(ws, { type: 'pong' });
          break;
        }
      }
    });

    // ── Disconnect ──────────────────────────────────────────────
    ws.on('close', () => {
      const conns = clients.get(username);
      if (conns) {
        conns.delete(ws);
        if (conns.size === 0) {
          clients.delete(username);
          console.log(`[WS] Disconnected: @${username}`);
          broadcastOnlineStatus(username, false);
        }
      }
    });

    ws.on('error', (e) => console.error(`[WS] Error @${username}:`, e.message));
  });

  console.log('[WS] WebSocket server siap');
  return wss;
}

// Kirim ke satu koneksi
function send(ws, data) {
  if (ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

// Kirim ke semua koneksi satu user
function sendToUser(username, data) {
  const conns = clients.get(username);
  if (conns) conns.forEach(ws => send(ws, data));
}

// Beritahu kontak user tentang status online/offline
function broadcastOnlineStatus(username, online) {
  try {
    const contacts = stmt.getContacts.all(username);
    contacts.forEach(c => {
      sendToUser(c.username, { type: 'online_status', username, online });
    });
  } catch {}
}

// Cek apakah user sedang online
function isOnline(username) {
  return clients.has(username);
}

module.exports = { setupWebSocket, sendToUser, isOnline };
