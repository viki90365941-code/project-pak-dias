// Push notification FCM. Aktif hanya jika FIREBASE_SERVICE_ACCOUNT diisi dan firebase-admin terpasang.
let messaging = null;
let tried = false;
function init() {
  if (tried) return messaging;
  tried = true;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const admin = require('firebase-admin');
    const cred = raw.trim().startsWith('{') ? JSON.parse(raw) : require(require('path').resolve(raw));
    admin.initializeApp({ credential: admin.credential.cert(cred) });
    messaging = admin.messaging();
  } catch (e) {
    console.warn('[push] FCM tidak aktif:', e.message);
  }
  return messaging;
}
async function sendPush(token, { title, body, data = {} }) {
  const m = init();
  if (!m || !token) return false;
  try {
    const strData = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]));
    await m.send({ token, notification: { title, body }, data: strData, android: { priority: 'high' } });
    return true;
  } catch (e) {
    console.warn('[push] gagal kirim:', e.code || e.message);
    return false;
  }
}
module.exports = { sendPush };
