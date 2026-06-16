# 💬 ChatKu – Backend Server

Backend real-time chat menggunakan **Node.js**, **WebSocket**, dan **SQLite**.

---

## 🚀 Cara Menjalankan

### 1. Install Node.js
Download dari https://nodejs.org (minimal versi 18)

### 2. Install dependencies
```bash
cd chatku-server
npm install
```

### 3. Setup environment
```bash
cp .env.example .env
# Edit .env dan ganti JWT_SECRET
```

### 4. Jalankan server
```bash
# Mode production
npm start

# Mode development (auto-restart saat file berubah)
npm run dev
```

### 5. Buka browser
Buka `http://localhost:3000` → langsung tampil ChatKu!

---

## 📁 Struktur File

```
chatku-server/
├── server.js        ← Entry point, HTTP + WebSocket
├── db.js            ← Database SQLite + semua query
├── auth.js          ← JWT sign/verify middleware
├── routes.js        ← Semua REST API endpoint
├── ws.js            ← WebSocket handler real-time
├── public/
│   └── index.html   ← Frontend ChatKu
├── chatku.db        ← Database (dibuat otomatis)
├── package.json
└── .env             ← Konfigurasi (buat dari .env.example)
```

---

## 🔌 API Endpoints

| Method | Path | Auth | Keterangan |
|--------|------|------|------------|
| POST | `/api/register` | ❌ | Daftar akun baru |
| POST | `/api/login` | ❌ | Masuk, dapat token JWT |
| GET | `/api/me` | ✅ | Info profil saya |
| PUT | `/api/me` | ✅ | Update nama & avatar |
| GET | `/api/users/:username` | ✅ | Cari user |
| GET | `/api/contacts` | ✅ | Daftar kontak |
| POST | `/api/contacts` | ✅ | Tambah kontak |
| DELETE | `/api/contacts/:username` | ✅ | Hapus kontak |
| GET | `/api/messages/:withUser` | ✅ | Riwayat pesan |

---

## 📡 WebSocket Events

Koneksi: `ws://localhost:3000/ws?token=<JWT_TOKEN>`

### Client → Server
```json
{ "type": "message",  "to": "username",  "text": "Halo!" }
{ "type": "typing",   "to": "username",  "isTyping": true }
{ "type": "read",     "from": "username" }
{ "type": "ping" }
```

### Server → Client
```json
{ "type": "connected",     "username": "..." }
{ "type": "message",       "message": { ... } }
{ "type": "message_sent",  "message": { ... } }
{ "type": "typing",        "from": "...", "isTyping": true }
{ "type": "read",          "by": "username" }
{ "type": "online_status", "username": "...", "online": true }
{ "type": "pong" }
```

---

## ☁️ Deploy ke VPS / Cloud

### Menggunakan PM2 (process manager)
```bash
npm install -g pm2
pm2 start server.js --name chatku
pm2 startup   # Auto-start saat server reboot
pm2 save
```

### Nginx reverse proxy (opsional)
```nginx
server {
    listen 80;
    server_name domain-kamu.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }
}
```

---

## 🔒 Catatan Keamanan (Production)

1. Ganti `JWT_SECRET` di `.env` dengan string random yang panjang
2. Ganti `origin: '*'` di CORS dengan domain frontend kamu
3. Gunakan HTTPS + WSS (via Nginx + Certbot)
4. Backup database `chatku.db` secara berkala
