// Menyimpan instance Socket.IO dan status online (jumlah koneksi aktif per user).
let io = null;
const conns = new Map();
module.exports = {
  setIO(instance) { io = instance; },
  toUser(userId, event, payload) { if (io) io.to(`user:${userId}`).emit(event, payload); },
  toAdmins(event, payload) { if (io) io.to('admins').emit(event, payload); },
  connect(userId) { const n = (conns.get(userId) || 0) + 1; conns.set(userId, n); return n === 1; },
  disconnect(userId) {
    const n = (conns.get(userId) || 1) - 1;
    if (n <= 0) { conns.delete(userId); return true; }
    conns.set(userId, n); return false;
  },
  get io() { return io; },
  isOnline: (userId) => conns.has(userId),
};
