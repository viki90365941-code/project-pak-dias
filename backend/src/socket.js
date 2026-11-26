const { userFromToken } = require('./auth');
const { query } = require('./db');
const rt = require('./realtime');

// Dipakai oleh server.js dan oleh tes, supaya perilaku yang diuji sama dengan produksi.
function attachSocket(io) {
  rt.setIO(io);
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || (socket.handshake.headers.authorization || '').replace('Bearer ', '');
      socket.user = await userFromToken(token);
      next();
    } catch { next(new Error('unauthorized')); }
  });

  io.on('connection', async (socket) => {
    const u = socket.user;
    socket.join(`user:${u.id}`);
    if (u.role === 'SUPER_ADMIN') socket.join('admins');
    if (rt.connect(u.id)) broadcastPresence(u, true, null);

    socket.on('typing', (p = {}) => {
      if (u.role === 'CUSTOMER') rt.toAdmins('typing', { customer_id: u.id, name: u.name });
      else if (Number.isInteger(p.customer_id)) rt.toUser(p.customer_id, 'typing', { from_admin: true });
    });
    socket.on('disconnect', async () => {
      if (!rt.disconnect(u.id)) return;
      const r = await query('UPDATE users SET last_seen=now() WHERE id=$1 RETURNING last_seen', [u.id]).catch(() => null);
      broadcastPresence(u, false, r?.rows[0]?.last_seen || new Date());
    });
  });
}

// Customer online -> kabari semua admin. Admin online -> kabari semua customer.
function broadcastPresence(u, online, lastSeen) {
  const payload = { user_id: u.id, role: u.role, online, last_seen: lastSeen };
  if (u.role === 'CUSTOMER') rt.toAdmins('presence', payload);
  else if (rt.io) rt.io.emit('presence', payload);
}
module.exports = { attachSocket };
