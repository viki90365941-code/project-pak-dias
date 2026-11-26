const jwt = require('jsonwebtoken');
const { query } = require('./db');

const secret = () => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET belum diisi');
  return process.env.JWT_SECRET;
};
const sign = (u) => jwt.sign({ id: u.id, role: u.role }, secret(), { expiresIn: '30d' });

async function userFromToken(token) {
  const p = jwt.verify(token, secret());
  const { rows } = await query('SELECT id,name,email,phone,role,is_active FROM users WHERE id=$1', [p.id]);
  const u = rows[0];
  if (!u || !u.is_active) throw new Error('akun tidak aktif');
  return u;
}

async function requireAuth(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
    req.user = await userFromToken(h.slice(7));
    next();
  } catch (e) {
    res.status(401).json({ error: 'Sesi berakhir. Silakan login ulang.' });
  }
}
const requireAdmin = (req, res, next) =>
  req.user?.role === 'SUPER_ADMIN' ? next() : res.status(403).json({ error: 'Akses ditolak.' });
const requireCustomer = (req, res, next) =>
  req.user?.role === 'CUSTOMER' ? next() : res.status(403).json({ error: 'Hanya untuk customer.' });

module.exports = { sign, userFromToken, requireAuth, requireAdmin, requireCustomer };
