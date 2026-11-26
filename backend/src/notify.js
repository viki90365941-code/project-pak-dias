const { query } = require('./db');
const rt = require('./realtime');
const { sendPush } = require('./push');

async function notifyUser(userId, { title, body, type = 'INFO', data = {} }) {
  const { rows } = await query(
    'INSERT INTO notifications (user_id,title,body,type,data) VALUES ($1,$2,$3,$4,$5) RETURNING *',
    [userId, title, body, type, data]);
  rt.toUser(userId, 'notification:new', rows[0]);
  const u = await query('SELECT fcm_token FROM users WHERE id=$1', [userId]);
  sendPush(u.rows[0]?.fcm_token, { title, body, data: { type, ...data } });
  return rows[0];
}

async function notifyAdmins(payload) {
  const { rows } = await query("SELECT id FROM users WHERE role='SUPER_ADMIN' AND is_active");
  for (const a of rows) await notifyUser(a.id, payload);
}
module.exports = { notifyUser, notifyAdmins };
