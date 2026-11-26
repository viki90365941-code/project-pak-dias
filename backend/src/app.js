const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const { pool, query } = require('./db');
const { sign, requireAuth, requireAdmin, requireCustomer } = require('./auth');
const { upload, uploadFile, deleteFile } = require('./upload');
const rt = require('./realtime');
const { notifyUser, notifyAdmins } = require('./notify');
const H = require('./helpers');
const { ORDER_STATUS, PAYMENT_STATUS, HttpError, wrap, text, int, dateStr, todayJakarta, abs } = H;
function coord(v, min, max, label) {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${label} tidak valid.`);
  return n;
}
const slugify = (t) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'berita';

const RUNNING = ['DIKONFIRMASI','MENUNGGU_PEMBAYARAN','PEMBAYARAN_DITERIMA','PERSIAPAN','SEDANG_DIPASANG','ACARA_BERLANGSUNG'];

function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'img-src': ["'self'", 'data:', 'blob:', 'https://*.supabase.co'],
    },
  },
}));
  app.use(cors({ origin: process.env.CORS_ORIGIN === '*' || !process.env.CORS_ORIGIN ? true : process.env.CORS_ORIGIN.split(',') }));
  app.use(express.json({ limit: '1mb' }));


  const api = express.Router();
  app.get('/health', (req, res) => res.json({ ok: true }));

  if (process.env.NODE_ENV !== 'test') {
    api.use('/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false,
      message: { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' } }));
  }

  // ---------- AUTH ----------
  api.post('/auth/register', wrap(async (req, res) => {
    const name = text(req.body.name, { min: 2, max: 100, label: 'Nama' });
    const email = text(req.body.email, { min: 5, max: 150, label: 'Email' }).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Format email tidak valid.');
    const phone = text(req.body.phone, { min: 8, max: 20, label: 'Nomor WhatsApp' });
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (password.length < 8) throw new HttpError(400, 'Password minimal 8 karakter.');
    const hash = await bcrypt.hash(password, 10);
    try {
      const { rows } = await query(
        "INSERT INTO users (name,email,phone,password_hash,role) VALUES ($1,$2,$3,$4,'CUSTOMER') RETURNING id,name,email,phone,role",
        [name, email, phone, hash]);
      res.status(201).json({ token: sign(rows[0]), user: rows[0] });
    } catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'Email sudah terdaftar.');
      throw e;
    }
  }));

  api.post('/auth/login', wrap(async (req, res) => {
    const email = text(req.body.email, { max: 150, label: 'Email' }).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const { rows } = await query('SELECT * FROM users WHERE email=$1', [email]);
    const u = rows[0];
    const ok = u && (await bcrypt.compare(password, u.password_hash));
    if (!ok) throw new HttpError(401, 'Email atau password salah.');
    if (!u.is_active) throw new HttpError(403, 'Akun Anda dinonaktifkan. Hubungi admin.');
    const user = { id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role };
    res.json({ token: sign(user), user });
  }));

  api.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
  api.put('/me', requireAuth, wrap(async (req, res) => {
    const name = text(req.body.name, { min: 2, max: 100, label: 'Nama' });
    const phone = text(req.body.phone, { min: 8, max: 20, label: 'Nomor WhatsApp' });
    const { rows } = await query('UPDATE users SET name=$1, phone=$2 WHERE id=$3 RETURNING id,name,email,phone,role', [name, phone, req.user.id]);
    res.json({ user: rows[0] });
  }));
  api.post('/devices/token', requireAuth, wrap(async (req, res) => {
    const token = text(req.body.token, { min: 10, max: 4096, label: 'Token' });
    await query('UPDATE users SET fcm_token=NULL WHERE fcm_token=$1 AND id<>$2', [token, req.user.id]);
    await query('UPDATE users SET fcm_token=$1 WHERE id=$2', [token, req.user.id]);
    res.json({ ok: true });
  }));

  // ---------- PAKET ----------
  async function loadPackages(req, { all = false, id = null } = {}) {
    const params = [];
    const where = [];
    if (!all) where.push('p.is_active');
    if (id) { params.push(id); where.push(`p.id=$${params.length}`); }
    const { rows } = await query(
      `SELECT p.*,
        COALESCE((SELECT json_agg(json_build_object('id',i.id,'url',i.url,'caption',i.caption) ORDER BY i.sort_order,i.id) FROM package_images i WHERE i.package_id=p.id),'[]') AS images,
        COALESCE((SELECT json_agg(json_build_object('id',f.id,'name',f.name,'is_included',f.is_included) ORDER BY f.sort_order,f.id) FROM package_features f WHERE f.package_id=p.id),'[]') AS features
       FROM packages p ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY p.price, p.id`, params);
    return rows.map((p) => {
      const images = p.images.map((i) => ({ ...i, url: abs(req, i.url) }));
      const included = p.features.filter((f) => f.is_included);
      return { ...p, price: Number(p.price), images, cover: images[0]?.url || null, item_count: included.length,
        includes: included.map((f) => f.name), excludes: p.features.filter((f) => !f.is_included).map((f) => f.name) };
    });
  }
  api.get('/packages', wrap(async (req, res) => res.json({ packages: await loadPackages(req) })));
  api.get('/packages/:id', wrap(async (req, res) => {
    const [p] = await loadPackages(req, { id: int(req.params.id, { min: 1 }) });
    if (!p) throw new HttpError(404, 'Paket tidak ditemukan.');
    res.json({ package: p });
  }));

  // ---------- KETERSEDIAAN ----------
  api.get('/availability', requireAuth, wrap(async (req, res) => {
    const date = dateStr(req.query.date);
    if (date < todayJakarta()) return res.json({ date, available: false, message: 'Tanggal sudah lewat. Silakan pilih tanggal lain.' });
    const { rowCount } = await query("SELECT 1 FROM orders WHERE event_date=$1 AND order_status<>'DIBATALKAN'", [date]);
    res.json({ date, available: rowCount === 0,
      message: rowCount === 0 ? 'Tanggal tersedia' : 'Maaf, tanggal tersebut sudah terisi. Silakan pilih tanggal lain.' });
  }));

  // ---------- PESANAN ----------
  const orderSelect = `SELECT o.*, p.status AS payment_status, p.amount AS payment_amount, u.email AS customer_email
    FROM orders o JOIN payments p ON p.order_id=o.id JOIN users u ON u.id=o.user_id`;
  const fmtOrder = (o) => ({ ...o, total_price: Number(o.total_price), payment_amount: Number(o.payment_amount),
    order_status_label: ORDER_STATUS[o.order_status], payment_status_label: PAYMENT_STATUS[o.payment_status] });

  api.post('/orders', requireAuth, requireCustomer, wrap(async (req, res) => {
    const b = req.body;
    const packageId = int(b.package_id, { min: 1, label: 'Paket' });
    const customer_name = text(b.customer_name, { min: 2, max: 100, label: 'Nama lengkap' });
    const phone = text(b.phone, { min: 8, max: 20, label: 'Nomor WhatsApp' });
    const location = text(b.location, { min: 5, max: 300, label: 'Alamat lokasi acara' });
    const event_date = dateStr(b.event_date, 'Tanggal acara');
    const event_time = text(b.event_time, { min: 3, max: 20, label: 'Jam acara' });
    const guest_count = int(b.guest_count, { min: 1, max: 10000, label: 'Jumlah tamu' });
    const notes = text(b.notes ?? '', { max: 1000, label: 'Catatan' });
    const address = text(b.address ?? '', { max: 300, label: 'Alamat' });
    const event_type = text(b.event_type ?? '', { max: 50, label: 'Jenis acara' });
    const quantity = b.quantity === undefined ? 1 : int(b.quantity, { min: 1, max: 50, label: 'Jumlah tenda' });
    const lat = coord(b.event_latitude, -90, 90, 'Latitude');
    const lon = coord(b.event_longitude, -180, 180, 'Longitude');
    if ((lat === null) !== (lon === null)) throw new HttpError(400, 'Latitude dan longitude harus diisi berpasangan.');
    if (event_date < todayJakarta()) throw new HttpError(400, 'Tanggal acara tidak boleh di masa lalu.');

    const pk = (await query('SELECT * FROM packages WHERE id=$1 AND is_active', [packageId])).rows[0];
    if (!pk) throw new HttpError(404, 'Paket tidak tersedia.');

    const client = await pool.connect();
    let order;
    try {
      await client.query('BEGIN');
      const code = 'OS-' + event_date.replace(/-/g, '') + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
      const ins = await client.query(
        `INSERT INTO orders (code,user_id,package_id,package_name,customer_name,phone,location,event_date,event_time,guest_count,notes,total_price,address,event_type,quantity,event_latitude,event_longitude)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING id`,
        [code, req.user.id, pk.id, pk.name, customer_name, phone, location, event_date, event_time, guest_count, notes, Number(pk.price) * quantity, address, event_type, quantity, lat, lon]);
      await client.query('INSERT INTO payments (order_id, amount) VALUES ($1,$2)', [ins.rows[0].id, Number(pk.price) * quantity]);
      await client.query('COMMIT');
      order = ins.rows[0].id;
    } catch (e) {
      await client.query('ROLLBACK');
      if (e.code === '23505') throw new HttpError(409, 'Maaf, tanggal tersebut sudah terisi. Silakan pilih tanggal lain.');
      throw e;
    } finally { client.release(); }

    const full = (await query(orderSelect + ' WHERE o.id=$1', [order])).rows[0];
    await notifyUser(req.user.id, { title: 'Pesanan diterima', body: `Pesanan ${full.code} (${full.package_name}) sudah kami terima. Mohon tunggu konfirmasi admin.`, type: 'ORDER', data: { order_id: full.id } });
    await notifyAdmins({ title: 'Pesanan baru', body: `${customer_name} memesan ${pk.name} untuk ${event_date}.`, type: 'ORDER', data: { order_id: full.id } });
    rt.toAdmins('order:new', { id: full.id });
    res.status(201).json({ order: fmtOrder(full) });
  }));

  api.get('/orders', requireAuth, wrap(async (req, res) => {
    const admin = req.user.role === 'SUPER_ADMIN';
    const params = [];
    const where = [];
    if (!admin) { params.push(req.user.id); where.push(`o.user_id=$${params.length}`); }
    if (admin && req.query.status) { params.push(String(req.query.status)); where.push(`o.order_status=$${params.length}`); }
    const { rows } = await query(`${orderSelect} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY o.created_at DESC, o.id DESC`, params);
    res.json({ orders: rows.map(fmtOrder) });
  }));

  api.get('/orders/:id', requireAuth, wrap(async (req, res) => {
    const { rows } = await query(orderSelect + ' WHERE o.id=$1', [int(req.params.id, { min: 1 })]);
    const o = rows[0];
    // Customer lain mendapat 404 (bukan 403) supaya keberadaan pesanan tidak bocor.
    if (!o || (req.user.role !== 'SUPER_ADMIN' && o.user_id !== req.user.id)) throw new HttpError(404, 'Pesanan tidak ditemukan.');
    res.json({ order: fmtOrder(o) });
  }));

  api.patch('/orders/:id/status', requireAuth, requireAdmin, wrap(async (req, res) => {
    const id = int(req.params.id, { min: 1 });
    const status = String(req.body.status || '');
    if (!ORDER_STATUS[status]) throw new HttpError(400, 'Status pesanan tidak valid.');
    let r;
    try { r = await query('UPDATE orders SET order_status=$1 WHERE id=$2 RETURNING id,user_id,code', [status, id]); }
    catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'Tanggal pesanan ini sudah dipakai pesanan aktif lain.');
      throw e;
    }
    if (!r.rowCount) throw new HttpError(404, 'Pesanan tidak ditemukan.');
    const o = r.rows[0];
    const body = status === 'DIKONFIRMASI' ? 'Pesanan kamu sudah dikonfirmasi oleh admin.'
      : `Status pesanan ${o.code} berubah menjadi ${ORDER_STATUS[status]}.`;
    await notifyUser(o.user_id, { title: 'Status pesanan diperbarui', body, type: 'ORDER_STATUS', data: { order_id: o.id, status } });
    rt.toUser(o.user_id, 'order:updated', { id: o.id });
    res.json({ order: fmtOrder((await query(orderSelect + ' WHERE o.id=$1', [id])).rows[0]) });
  }));

  api.patch('/orders/:id/payment', requireAuth, requireAdmin, wrap(async (req, res) => {
    const id = int(req.params.id, { min: 1 });
    const status = String(req.body.status || '');
    if (!PAYMENT_STATUS[status]) throw new HttpError(400, 'Status pembayaran tidak valid.');
    const r = await query('UPDATE payments SET status=$1, updated_at=now() WHERE order_id=$2 RETURNING order_id', [status, id]);
    if (!r.rowCount) throw new HttpError(404, 'Pesanan tidak ditemukan.');
    const o = (await query(orderSelect + ' WHERE o.id=$1', [id])).rows[0];
    await notifyUser(o.user_id, { title: 'Status pembayaran diperbarui', body: `Pembayaran pesanan ${o.code}: ${PAYMENT_STATUS[status]}.`, type: 'PAYMENT', data: { order_id: id, status } });
    rt.toUser(o.user_id, 'order:updated', { id });
    res.json({ order: fmtOrder(o) });
  }));

  // ---------- CHAT ----------
  const fmtMsg = (req, m) => ({ id: m.id, customer_id: m.customer_id, sender_id: m.sender_id, order_id: m.order_id,
    from_admin: m.sender_id !== m.customer_id, sender_name: m.sender_name, message_type: m.message_type, body: m.body, image_url: abs(req, m.image_url),
    latitude: m.latitude, longitude: m.longitude,
    is_read: m.is_read, created_at: m.created_at });
  const msgSelect = `SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_id`;

  async function thread(req, customerId, viewerIsAdmin) {
    const after = Number(req.query.after) || 0;
    const { rows } = await query(`${msgSelect} WHERE m.customer_id=$1 AND m.id>$2 ORDER BY m.id ASC LIMIT 500`, [customerId, after]);
    // Tandai pesan dari pihak lawan sebagai sudah dibaca.
    const upd = await query(
      `UPDATE messages SET is_read=TRUE WHERE customer_id=$1 AND is_read=FALSE AND ${viewerIsAdmin ? 'sender_id=customer_id' : 'sender_id<>customer_id'} RETURNING id`, [customerId]);
    if (upd.rowCount) {
      const payload = { customer_id: customerId, ids: upd.rows.map((r) => r.id) };
      if (viewerIsAdmin) rt.toUser(customerId, 'messages:read', payload); else rt.toAdmins('messages:read', payload);
    }
    return rows.map((m) => fmtMsg(req, upd.rows.some((u) => u.id === m.id) ? { ...m, is_read: true } : m));
  }

  async function postMessage(req, customerId, senderId, fromAdmin) {
    const body = text(req.body.body ?? req.body.message ?? '', { max: 2000, label: 'Pesan' });
    let type = 'TEXT', imageUrl = null, lat = null, lon = null;
    if (req.file) {
  type = 'IMAGE';
  imageUrl = await uploadFile(req.file, 'chat');
}
    else if (String(req.body.message_type || '').toUpperCase() === 'LOCATION') {
      type = 'LOCATION';
      lat = coord(req.body.latitude, -90, 90, 'Latitude');
      lon = coord(req.body.longitude, -180, 180, 'Longitude');
      if (lat === null || lon === null) throw new HttpError(400, 'Lokasi tidak valid.');
    } else if (!body) throw new HttpError(400, 'Pesan tidak boleh kosong.');
    let orderId = null;
    if (req.body.order_id) {
      orderId = int(req.body.order_id, { min: 1, label: 'Pesanan' });
      const ok = await query('SELECT 1 FROM orders WHERE id=$1 AND user_id=$2', [orderId, customerId]);
      if (!ok.rowCount) orderId = null;
    }
    const ins = await query('INSERT INTO messages (customer_id,sender_id,order_id,message_type,body,image_url,latitude,longitude) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [customerId, senderId, orderId, type, body, imageUrl, lat, lon]);
    const m = fmtMsg(req, (await query(`${msgSelect} WHERE m.id=$1`, [ins.rows[0].id])).rows[0]);
    rt.toUser(customerId, 'message:new', m);
    rt.toAdmins('message:new', m);
    const preview = body || (type === 'IMAGE' ? 'Mengirim foto' : 'Membagikan lokasi');
    if (fromAdmin) await notifyUser(customerId, { title: 'Pesan baru dari admin', body: preview, type: 'CHAT', data: { customer_id: customerId } });
    else await notifyAdmins({ title: `Pesan baru dari ${m.sender_name}`, body: preview, type: 'CHAT', data: { customer_id: customerId } });
    return m;
  }

  api.get('/chat/unread', requireAuth, requireCustomer, wrap(async (req, res) => {
    const r = await query('SELECT count(*)::int AS n FROM messages WHERE customer_id=$1 AND sender_id<>customer_id AND NOT is_read', [req.user.id]);
    res.json({ unread: r.rows[0].n });
  }));

  // Status admin untuk header chat customer: online / terakhir dilihat.
  api.get('/chat/admin-status', requireAuth, wrap(async (req, res) => {
    const { rows } = await query("SELECT id,name,avatar,last_seen FROM users WHERE role='SUPER_ADMIN' AND is_active ORDER BY id");
    const online = rows.some((a) => rt.isOnline(a.id));
    const last = rows.map((a) => a.last_seen).filter(Boolean).sort().pop() || null;
    res.json({ name: 'Admin Oedien Sovista', avatar: abs(req, rows[0]?.avatar || null), online, last_seen: online ? null : last });
  }));

  api.get('/chat', requireAuth, requireCustomer, wrap(async (req, res) => res.json({ messages: await thread(req, req.user.id, false) })));
  api.post('/chat', requireAuth, requireCustomer, upload.single('image'), wrap(async (req, res) =>
    res.status(201).json({ message: await postMessage(req, req.user.id, req.user.id, false) })));

  api.get('/admin/chats', requireAuth, requireAdmin, wrap(async (req, res) => {
    const { rows } = await query(`
      SELECT u.id AS customer_id, u.name, u.phone, u.avatar, u.last_seen, last.body, last.image_url, last.message_type, last.created_at, last.sender_id,
        (SELECT count(*) FROM messages x WHERE x.customer_id=u.id AND x.sender_id=u.id AND NOT x.is_read)::int AS unread,
        (SELECT json_build_object('id',o.id,'code',o.code,'package_name',o.package_name,'order_status',o.order_status,'event_date',to_char(o.event_date,'YYYY-MM-DD'))
           FROM orders o WHERE o.user_id=u.id ORDER BY o.created_at DESC LIMIT 1) AS latest_order
      FROM users u JOIN LATERAL (SELECT * FROM messages m WHERE m.customer_id=u.id ORDER BY m.id DESC LIMIT 1) last ON TRUE
      ORDER BY last.created_at DESC`);
    res.json({ chats: rows.map((r) => ({ customer_id: r.customer_id, name: r.name, phone: r.phone, avatar: abs(req, r.avatar),
      online: rt.isOnline(r.customer_id), last_seen: r.last_seen,
      last_message: r.body || (r.message_type === 'IMAGE' ? 'Foto' : r.message_type === 'LOCATION' ? 'Lokasi' : ''),
      last_at: r.created_at, last_from_admin: r.sender_id !== r.customer_id, unread: r.unread, latest_order: r.latest_order })) });
  }));
  api.get('/admin/chats/:customerId', requireAuth, requireAdmin, wrap(async (req, res) =>
    res.json({ messages: await thread(req, int(req.params.customerId, { min: 1 }), true) })));
  api.post('/admin/chats/:customerId', requireAuth, requireAdmin, upload.single('image'), wrap(async (req, res) => {
    const cid = int(req.params.customerId, { min: 1 });
    const c = await query("SELECT 1 FROM users WHERE id=$1 AND role='CUSTOMER'", [cid]);
    if (!c.rowCount) throw new HttpError(404, 'Customer tidak ditemukan.');
    res.status(201).json({ message: await postMessage(req, cid, req.user.id, true) });
  }));

  // ---------- BERITA & KONTAK (publik) ----------
  api.get('/contact', (req, res) => res.json({
    whatsapp: process.env.CONTACT_WHATSAPP || '', email: process.env.CONTACT_EMAIL || '',
    address: process.env.CONTACT_ADDRESS || '', hours: process.env.CONTACT_HOURS || '',
    instagram: process.env.CONTACT_INSTAGRAM || '' }));
  const fmtNews = (req, n, full) => ({ id: n.id, title: n.title, slug: n.slug, summary: n.summary,
    ...(full ? { content: n.content } : {}), thumbnail: abs(req, n.thumbnail), published_at: n.published_at });
  api.get('/news', wrap(async (req, res) => {
    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const { rows } = await query('SELECT * FROM news WHERE published_at <= now() ORDER BY published_at DESC, id DESC LIMIT $1 OFFSET $2', [limit, offset]);
    res.json({ news: rows.map((n) => fmtNews(req, n, false)) });
  }));
  api.get('/news/:slug', wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM news WHERE slug=$1 AND published_at <= now()', [String(req.params.slug)]);
    if (!rows[0]) throw new HttpError(404, 'Berita tidak ditemukan.');
    res.json({ news: fmtNews(req, rows[0], true) });
  }));

  // ---------- NOTIFIKASI ----------
  api.get('/notifications', requireAuth, wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY id DESC LIMIT 100', [req.user.id]);
    const unread = (await query('SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND NOT is_read', [req.user.id])).rows[0].n;
    res.json({ notifications: rows, unread });
  }));
  api.post('/notifications/read', requireAuth, wrap(async (req, res) => {
    await query('UPDATE notifications SET is_read=TRUE WHERE user_id=$1', [req.user.id]);
    res.json({ ok: true });
  }));

  // ---------- ADMIN: PAKET ----------
  const admin = express.Router();
  admin.use(requireAuth, requireAdmin);

  admin.get('/packages', wrap(async (req, res) => res.json({ packages: await loadPackages(req, { all: true }) })));

  function pkgFields(b) {
    return {
      name: text(b.name, { min: 2, max: 100, label: 'Nama paket' }),
      category: text(b.category ?? 'Tenda Pernikahan', { min: 2, max: 50, label: 'Kategori' }),
      price: int(b.price, { min: 0, max: 1e11, label: 'Harga' }),
      description: text(b.description ?? '', { max: 2000, label: 'Deskripsi' }),
      capacity: int(b.capacity ?? 0, { min: 0, max: 100000, label: 'Kapasitas' }),
      size: text(b.size ?? '', { max: 100, label: 'Ukuran tenda' }),
      decoration_detail: text(b.decoration_detail ?? '', { max: 500, label: 'Detail dekorasi' }),
      setup_estimate: text(b.setup_estimate ?? '', { max: 100, label: 'Estimasi pemasangan' }),
      is_popular: !!b.is_popular,
      is_active: b.is_active === undefined ? true : !!b.is_active,
    };
  }
  async function replaceFeatures(client, packageId, features) {
    if (!Array.isArray(features)) return;
    await client.query('DELETE FROM package_features WHERE package_id=$1', [packageId]);
    let i = 0;
    for (const f of features) {
      const name = text(typeof f === 'string' ? f : f?.name, { min: 1, max: 150, label: 'Nama fasilitas' });
      const inc = typeof f === 'string' ? true : f.is_included !== false;
      await client.query('INSERT INTO package_features (package_id,name,is_included,sort_order) VALUES ($1,$2,$3,$4)', [packageId, name, inc, i++]);
    }
  }
  async function savePackage(req, res, id) {
    const f = pkgFields(req.body);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      let pid = id;
      if (id) {
        const r = await client.query(
          `UPDATE packages SET name=$1,price=$2,description=$3,capacity=$4,size=$5,decoration_detail=$6,setup_estimate=$7,is_popular=$8,is_active=$9,category=$10 WHERE id=$11 RETURNING id`,
          [f.name, f.price, f.description, f.capacity, f.size, f.decoration_detail, f.setup_estimate, f.is_popular, f.is_active, f.category, id]);
        if (!r.rowCount) throw new HttpError(404, 'Paket tidak ditemukan.');
      } else {
        const r = await client.query(
          `INSERT INTO packages (name,price,description,capacity,size,decoration_detail,setup_estimate,is_popular,is_active,category) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
          [f.name, f.price, f.description, f.capacity, f.size, f.decoration_detail, f.setup_estimate, f.is_popular, f.is_active, f.category]);
        pid = r.rows[0].id;
      }
      await replaceFeatures(client, pid, req.body.features);
      await client.query('COMMIT');
      const [p] = await loadPackages(req, { all: true, id: pid });
      res.status(id ? 200 : 201).json({ package: p });
    } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  }
  admin.post('/packages', wrap((req, res) => savePackage(req, res, null)));
  admin.put('/packages/:id', wrap((req, res) => savePackage(req, res, int(req.params.id, { min: 1 }))));
  admin.delete('/packages/:id', wrap(async (req, res) => {
  const id = int(req.params.id, { min: 1 });

  try {
    const imgs = await query(
      'SELECT url FROM package_images WHERE package_id=$1',
      [id]
    );

    const r = await query(
      'DELETE FROM packages WHERE id=$1',
      [id]
    );

    if (!r.rowCount) throw new HttpError(404, 'Paket tidak ditemukan.');

    for (const img of imgs.rows) {
      await deleteFile(img.url);
    }

    res.json({ ok: true });
  } catch (e) {
    if (e.code === '23503') {
      throw new HttpError(409, 'Paket sudah dipakai pesanan, jadi tidak bisa dihapus. Nonaktifkan saja.');
    }
    throw e;
  }
}));
  admin.post('/packages/:id/images', upload.array('images', 10), wrap(async (req, res) => {
  const id = int(req.params.id, { min: 1 });
  const files = req.files || [];

  if (!files.length) throw new HttpError(400, 'Pilih minimal satu foto.');

  const exists = await query('SELECT 1 FROM packages WHERE id=$1', [id]);
  if (!exists.rowCount) throw new HttpError(404, 'Paket tidak ditemukan.');

  const captions = [].concat(req.body.captions ?? req.body.caption ?? []);
  const base = (await query(
    'SELECT COALESCE(max(sort_order),-1)+1 AS n FROM package_images WHERE package_id=$1',
    [id]
  )).rows[0].n;

  for (let i = 0; i < files.length; i++) {
    const url = await uploadFile(files[i], 'packages');

    await query(
      'INSERT INTO package_images (package_id,url,caption,sort_order) VALUES ($1,$2,$3,$4)',
      [id, url, String(captions[i] || '').slice(0, 100), base + i]
    );
  }

  const [p] = await loadPackages(req, { all: true, id });
  res.status(201).json({ package: p });
}));
  admin.delete('/package-images/:imageId', wrap(async (req, res) => {
  const r = await query(
    'DELETE FROM package_images WHERE id=$1 RETURNING url',
    [int(req.params.imageId, { min: 1 })]
  );

  if (!r.rowCount) throw new HttpError(404, 'Foto tidak ditemukan.');

  await deleteFile(r.rows[0].url);

  res.json({ ok: true });
}));

  // ---------- ADMIN: DASHBOARD, CUSTOMER, KALENDER, PEMBAYARAN ----------
  admin.get('/stats', wrap(async (req, res) => {
    const { rows } = await query(`SELECT
      (SELECT count(*) FROM orders)::int AS total_orders,
      (SELECT count(*) FROM orders WHERE order_status='MENUNGGU_KONFIRMASI')::int AS new_orders,
      (SELECT count(*) FROM orders WHERE order_status = ANY($1))::int AS running_orders,
      (SELECT count(*) FROM orders WHERE order_status='SELESAI')::int AS done_orders,
      (SELECT count(*) FROM users WHERE role='CUSTOMER')::int AS total_customers,
      (SELECT count(*) FROM messages WHERE sender_id=customer_id AND NOT is_read)::int AS unread_messages`, [RUNNING]);
    res.json({ stats: rows[0] });
  }));
  admin.get('/customers', wrap(async (req, res) => {
    const { rows } = await query(`SELECT u.id,u.name,u.email,u.phone,u.is_active,u.created_at,
      (SELECT count(*) FROM orders o WHERE o.user_id=u.id)::int AS order_count,
      (SELECT max(o.created_at) FROM orders o WHERE o.user_id=u.id) AS last_order_at
      FROM users u WHERE u.role='CUSTOMER' ORDER BY u.created_at DESC`);
    res.json({ customers: rows });
  }));
  admin.get('/customers/:id', wrap(async (req, res) => {
    const id = int(req.params.id, { min: 1 });
    const u = (await query("SELECT id,name,email,phone,is_active,created_at FROM users WHERE id=$1 AND role='CUSTOMER'", [id])).rows[0];
    if (!u) throw new HttpError(404, 'Customer tidak ditemukan.');
    const orders = (await query(orderSelect + ' WHERE o.user_id=$1 ORDER BY o.created_at DESC', [id])).rows.map(fmtOrder);
    res.json({ customer: u, orders });
  }));
  admin.patch('/customers/:id', wrap(async (req, res) => {
    const r = await query("UPDATE users SET is_active=$1 WHERE id=$2 AND role='CUSTOMER' RETURNING id,is_active", [!!req.body.is_active, int(req.params.id, { min: 1 })]);
    if (!r.rowCount) throw new HttpError(404, 'Customer tidak ditemukan.');
    res.json({ customer: r.rows[0] });
  }));
  admin.get('/calendar', wrap(async (req, res) => {
    const m = String(req.query.month || '');
    if (!/^\d{4}-\d{2}$/.test(m)) throw new HttpError(400, 'Parameter month harus berformat YYYY-MM.');
    const { rows } = await query(`SELECT id,code,customer_name,package_name,order_status,to_char(event_date,'YYYY-MM-DD') AS event_date
      FROM orders WHERE to_char(event_date,'YYYY-MM')=$1 AND order_status<>'DIBATALKAN' ORDER BY event_date`, [m]);
    res.json({ events: rows });
  }));
  admin.get('/payments', wrap(async (req, res) => {
    const { rows } = await query(orderSelect + ' ORDER BY p.updated_at DESC');
    res.json({ payments: rows.map(fmtOrder) });
  }));

  // ---------- ADMIN: BERITA ----------
  async function uniqueSlug(title, exceptId = null) {
    const base = slugify(title);
    for (let i = 0; ; i++) {
      const slug = i === 0 ? base : `${base}-${i + 1}`;
      const r = await query('SELECT id FROM news WHERE slug=$1', [slug]);
      if (!r.rowCount || r.rows[0].id === exceptId) return slug;
    }
  }
  admin.get('/news', wrap(async (req, res) => {
    const { rows } = await query('SELECT * FROM news ORDER BY published_at DESC, id DESC');
    res.json({ news: rows.map((n) => fmtNews(req, n, true)) });
  }));
  admin.post('/news', upload.single('thumbnail'), wrap(async (req, res) => {
  const title = text(req.body.title, { min: 3, max: 150, label: 'Judul' });
  const summary = text(req.body.summary ?? '', { max: 300, label: 'Ringkasan' });
  const content = text(req.body.content, { min: 1, max: 20000, label: 'Isi berita' });
  const when = req.body.published_at ? new Date(req.body.published_at) : new Date();

  if (Number.isNaN(when.getTime())) {
    throw new HttpError(400, 'Tanggal terbit tidak valid.');
  }

  const thumbnail = req.file
    ? await uploadFile(req.file, 'news')
    : null;

  const { rows } = await query(
    'INSERT INTO news (title,slug,summary,content,thumbnail,published_at) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
    [title, await uniqueSlug(title), summary, content, thumbnail, when]
  );

  res.status(201).json({ news: fmtNews(req, rows[0], true) });
}));
  admin.put('/news/:id', upload.single('thumbnail'), wrap(async (req, res) => {
  const id = int(req.params.id, { min: 1 });
  const cur = (await query('SELECT * FROM news WHERE id=$1', [id])).rows[0];

  if (!cur) throw new HttpError(404, 'Berita tidak ditemukan.');

  const title = text(req.body.title ?? cur.title, { min: 3, max: 150, label: 'Judul' });
  const summary = text(req.body.summary ?? cur.summary, { max: 300, label: 'Ringkasan' });
  const content = text(req.body.content ?? cur.content, { min: 1, max: 20000, label: 'Isi berita' });
  const when = req.body.published_at ? new Date(req.body.published_at) : cur.published_at;

  if (Number.isNaN(new Date(when).getTime())) {
    throw new HttpError(400, 'Tanggal terbit tidak valid.');
  }

  const thumb = req.file
    ? await uploadFile(req.file, 'news')
    : cur.thumbnail;

  const { rows } = await query(
    'UPDATE news SET title=$1,slug=$2,summary=$3,content=$4,thumbnail=$5,published_at=$6 WHERE id=$7 RETURNING *',
    [title, title === cur.title ? cur.slug : await uniqueSlug(title, id), summary, content, thumb, when, id]
  );

  if (req.file && cur.thumbnail) {
    await deleteFile(cur.thumbnail);
  }

  res.json({ news: fmtNews(req, rows[0], true) });
}));
  admin.delete('/news/:id', wrap(async (req, res) => {
  const r = await query(
    'DELETE FROM news WHERE id=$1 RETURNING thumbnail',
    [int(req.params.id, { min: 1 })]
  );

  if (!r.rowCount) throw new HttpError(404, 'Berita tidak ditemukan.');

  if (r.rows[0].thumbnail) {
    await deleteFile(r.rows[0].thumbnail);
  }

  res.json({ ok: true });
}));

  api.use('/admin', admin);
  app.use('/api', api);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));

  // Sajikan hasil build web (folder web/dist) dari server yang sama, dengan fallback SPA.
  const dist = process.env.WEB_DIST ? path.resolve(process.env.WEB_DIST) : path.join(__dirname, '..', '..', 'web', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get(/^\/(?!api\/|uploads\/|socket\.io\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof multer.MulterError) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran foto maksimal 5 MB.' : 'Gagal mengunggah foto.';
      return res.status(400).json({ error: msg });
    }
    if (err.message?.startsWith('Format foto')) return res.status(400).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Format data tidak valid.' });
    console.error(err);
    res.status(500).json({ error: 'Terjadi kesalahan. Silakan coba lagi.' });
  });
  return app;
}
module.exports = { createApp };
