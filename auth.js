// auth.js – JWT middleware
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'chatku_secret_ganti_ini_di_production';
const JWT_EXPIRES = '7d';

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

// Middleware untuk Express route
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) return res.status(401).json({ error: 'Token tidak ada' });

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Token tidak valid atau sudah expired' });
  }
}

// Verifikasi token untuk WebSocket (token di query string)
function verifyWsToken(token) {
  try {
    return verifyToken(token);
  } catch {
    return null;
  }
}

module.exports = { signToken, verifyToken, verifyWsToken, requireAuth };
