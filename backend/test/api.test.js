process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://oedien:oedien@localhost:5432/oedien_test';
process.env.JWT_SECRET = 'test-secret';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { Server } = require('socket.io');
const ioc = require('socket.io-client');

const { pool, query } = require('../src/db');
const { createApp } = require('../src/app');
const { attachSocket } = require('../src/socket');

let server, io, base, adminTok, aTok, bTok, aId, bId, packages;
const api = async (method, url, { token, body, form } = {}) => {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (form) payload = form; else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(base + url, { method, headers, body: payload });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const future = (days) => new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
const orderBody = (pkg, date, extra = {}) => ({ package_id: pkg, customer_name: 'Budi', phone: '081234567890',
  location: 'Jl. Mawar No. 1, Tangerang', event_date: date, event_time: '10:00', guest_count: 120, notes: 'Putih dan gold', ...extra });
const png = () => new Blob([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')], { type: 'image/png' });

before(async () => {
  const schema = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await pool.query(schema);
  await pool.query(fs.readFileSync(path.join(__dirname, '../db/seed.sql'), 'utf8'));
  await query("INSERT INTO users (name,email,phone,password_hash,role) VALUES ('Super Admin','admin@test.com','-',$1,'SUPER_ADMIN')", [await bcrypt.hash('AdminPass123', 4)]);
  server = http.createServer(createApp());
  io = new Server(server, { cors: { origin: true } });
  attachSocket(io);
  await new Promise((r) => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
});
after(async () => { io.close(); server.close(); await pool.end(); });

test('register, login, dan validasi', async () => {
  let r = await api('POST', '/api/auth/register', { body: { name: 'Ani', email: 'ani@test.com', phone: '0811111111', password: 'rahasia123' } });
  assert.equal(r.status, 201); aTok = r.json.token; aId = r.json.user.id;
  r = await api('POST', '/api/auth/register', { body: { name: 'Budi', email: 'budi@test.com', phone: '0822222222', password: 'rahasia123' } });
  bTok = r.json.token; bId = r.json.user.id;
  r = await api('POST', '/api/auth/register', { body: { name: 'Ani2', email: 'ani@test.com', phone: '0811111111', password: 'rahasia123' } });
  assert.equal(r.status, 409);
  r = await api('POST', '/api/auth/register', { body: { name: 'X', email: 'x@test.com', phone: '0811111111', password: 'pendek' } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/auth/login', { body: { email: 'ani@test.com', password: 'salah' } });
  assert.equal(r.status, 401);
  r = await api('POST', '/api/auth/login', { body: { email: 'admin@test.com', password: 'AdminPass123' } });
  assert.equal(r.json.user.role, 'SUPER_ADMIN'); adminTok = r.json.token;
});

test('hak akses: customer tidak bisa membuka endpoint admin', async () => {
  assert.equal((await api('GET', '/api/admin/stats')).status, 401);
  assert.equal((await api('GET', '/api/admin/stats', { token: aTok })).status, 403);
  assert.equal((await api('POST', '/api/admin/packages', { token: aTok, body: { name: 'Hack', price: 1 } })).status, 403);
  assert.equal((await api('GET', '/api/admin/stats', { token: adminTok })).status, 200);
});

test('paket berasal dari database seeder', async () => {
  const r = await api('GET', '/api/packages', { token: aTok });
  packages = r.json.packages;
  assert.deepEqual(packages.map((p) => p.name), ['Silver Wedding', 'Gold Wedding', 'Platinum Wedding']);
  const gold = packages[1];
  assert.equal(gold.price, 12500000); assert.equal(gold.is_popular, true);
  assert.equal(gold.item_count, 9); assert.ok(gold.excludes.includes('Dekorasi bunga'));
});

test('ketersediaan, pemesanan, dan tanggal tidak bisa bentrok', async () => {
  const d = future(30);
  assert.equal((await api('GET', `/api/availability?date=${d}`, { token: aTok })).json.available, true);
  assert.equal((await api('GET', `/api/availability?date=2020-01-01`, { token: aTok })).json.available, false);
  let r = await api('POST', '/api/orders', { token: aTok, body: orderBody(packages[1].id, d) });
  assert.equal(r.status, 201);
  assert.equal(r.json.order.order_status, 'MENUNGGU_KONFIRMASI'); assert.equal(r.json.order.payment_status, 'BELUM_BAYAR');
  assert.equal(r.json.order.total_price, 12500000);
  assert.equal((await api('GET', `/api/availability?date=${d}`, { token: bTok })).json.available, false);
  r = await api('POST', '/api/orders', { token: bTok, body: orderBody(packages[0].id, d) });
  assert.equal(r.status, 409); assert.match(r.json.error, /sudah terisi/);
  r = await api('POST', '/api/orders', { token: bTok, body: orderBody(packages[0].id, future(31), { location: '' }) });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/orders', { token: bTok, body: orderBody(packages[0].id, '2020-01-01') });
  assert.equal(r.status, 400);
});

test('balapan: dua pemesanan serentak untuk tanggal sama, hanya satu berhasil', async () => {
  const d = future(45);
  const rs = await Promise.all([
    api('POST', '/api/orders', { token: aTok, body: orderBody(packages[0].id, d) }),
    api('POST', '/api/orders', { token: bTok, body: orderBody(packages[2].id, d) }),
    api('POST', '/api/orders', { token: bTok, body: orderBody(packages[1].id, d) }),
  ]);
  const codes = rs.map((r) => r.status).sort();
  assert.deepEqual(codes, [201, 409, 409]);
});

test('customer hanya melihat pesanannya sendiri', async () => {
  const mine = (await api('GET', '/api/orders', { token: aTok })).json.orders;
  assert.ok(mine.length >= 1 && mine.every((o) => o.user_id === aId));
  const other = (await api('GET', '/api/orders', { token: bTok })).json.orders;
  const aOrder = mine.find((o) => !other.some((x) => x.id === o.id));
  assert.equal((await api('GET', `/api/orders/${aOrder.id}`, { token: bTok })).status, 404);
  assert.equal((await api('GET', `/api/orders/${aOrder.id}`, { token: aTok })).status, 200);
  assert.equal((await api('PATCH', `/api/orders/${aOrder.id}/status`, { token: aTok, body: { status: 'SELESAI' } })).status, 403);
});

test('admin ubah status & pembayaran, customer dapat notifikasi, batal membebaskan tanggal', async () => {
  const all = (await api('GET', '/api/orders', { token: adminTok })).json.orders;
  const o = all.find((x) => x.user_id === aId && x.event_date === future(30));
  let r = await api('PATCH', `/api/orders/${o.id}/status`, { token: adminTok, body: { status: 'DIKONFIRMASI' } });
  assert.equal(r.json.order.order_status, 'DIKONFIRMASI');
  assert.equal((await api('PATCH', `/api/orders/${o.id}/status`, { token: adminTok, body: { status: 'ASAL' } })).status, 400);
  r = await api('PATCH', `/api/orders/${o.id}/payment`, { token: adminTok, body: { status: 'MENUNGGU_VERIFIKASI' } });
  assert.equal(r.json.order.payment_status, 'MENUNGGU_VERIFIKASI');
  const n = (await api('GET', '/api/notifications', { token: aTok })).json;
  assert.ok(n.notifications.some((x) => x.body.includes('dikonfirmasi oleh admin')));
  assert.ok(n.unread >= 3);
  await api('POST', '/api/notifications/read', { token: aTok });
  assert.equal((await api('GET', '/api/notifications', { token: aTok })).json.unread, 0);
  await api('PATCH', `/api/orders/${o.id}/status`, { token: adminTok, body: { status: 'DIBATALKAN' } });
  assert.equal((await api('GET', `/api/availability?date=${o.event_date}`, { token: bTok })).json.available, true);
  const admNotif = (await api('GET', '/api/notifications', { token: adminTok })).json;
  assert.ok(admNotif.notifications.some((x) => x.title === 'Pesanan baru'));
});

test('chat: teks, foto, unread admin, tanda dibaca, dan real-time via Socket.IO', async () => {
  const sock = ioc(base, { auth: { token: aTok }, transports: ['websocket'] });
  const adminSock = ioc(base, { auth: { token: adminTok }, transports: ['websocket'] });
  await Promise.all([new Promise((r) => sock.on('connect', r)), new Promise((r) => adminSock.on('connect', r))]);
  const gotByCustomer = new Promise((r) => sock.once('message:new', r));
  const gotByAdmin = new Promise((r) => adminSock.once('message:new', r));

  let r = await api('POST', '/api/admin/chats/' + aId, { token: adminTok, form: (() => { const f = new FormData(); f.append('body', 'Masih tersedia kak.'); return f; })() });
  assert.equal(r.status, 201); assert.equal(r.json.message.from_admin, true);
  assert.equal((await gotByCustomer).body, 'Masih tersedia kak.');
  await gotByAdmin;

  const f = new FormData(); f.append('body', 'Ini foto lokasi'); f.append('image', png(), 'lokasi.png');
  r = await api('POST', '/api/chat', { token: aTok, form: f });
  assert.equal(r.status, 201); assert.match(r.json.message.image_url, /^http.*\/uploads\/[a-f0-9]{32}\.png$/);
  const img = await fetch(base + new URL(r.json.message.image_url).pathname); assert.equal(img.status, 200);

  let chats = (await api('GET', '/api/admin/chats', { token: adminTok })).json.chats;
  assert.equal(chats[0].customer_id, aId); assert.equal(chats[0].unread, 1);
  assert.equal((await api('GET', '/api/admin/stats', { token: adminTok })).json.stats.unread_messages, 1);
  const msgs = (await api('GET', '/api/admin/chats/' + aId, { token: adminTok })).json.messages;
  assert.equal(msgs.length, 2);
  chats = (await api('GET', '/api/admin/chats', { token: adminTok })).json.chats;
  assert.equal(chats[0].unread, 0);
  const cm = (await api('GET', '/api/chat', { token: aTok })).json.messages;
  assert.ok(cm.find((m) => m.from_admin).is_read);
  // customer lain tidak melihat percakapan Ani
  assert.equal((await api('GET', '/api/chat', { token: bTok })).json.messages.length, 0);
  // kosong ditolak, file non-gambar ditolak
  assert.equal((await api('POST', '/api/chat', { token: aTok, body: { body: '   ' } })).status, 400);
  const bad = new FormData(); bad.append('image', new Blob(['<script>'], { type: 'text/html' }), 'x.html');
  assert.equal((await api('POST', '/api/chat', { token: aTok, form: bad })).status, 400);
  sock.close(); adminSock.close();
});

test('socket menolak koneksi tanpa token valid', async () => {
  const s = ioc(base, { auth: { token: 'palsu' }, transports: ['websocket'], reconnection: false });
  const err = await new Promise((r) => s.on('connect_error', r));
  assert.equal(err.message, 'unauthorized'); s.close();
});

test('admin kelola paket, foto, dan fasilitas', async () => {
  let r = await api('POST', '/api/admin/packages', { token: adminTok, body: { name: 'Diamond', price: 25000000, capacity: 400, size: '10 x 20 meter',
    is_popular: true, features: ['Tenda 10 x 20', { name: 'Air Conditioner', is_included: false }] } });
  assert.equal(r.status, 201); const id = r.json.package.id;
  assert.equal(r.json.package.item_count, 1);
  const f = new FormData(); f.append('images', png(), 'a.png'); f.append('images', png(), 'b.png'); f.append('captions', 'Foto depan'); f.append('captions', 'Interior');
  r = await api('POST', `/api/admin/packages/${id}/images`, { token: adminTok, form: f });
  assert.equal(r.json.package.images.length, 2); assert.ok(r.json.package.cover);
  r = await api('PUT', `/api/admin/packages/${id}`, { token: adminTok, body: { name: 'Diamond', price: 26000000, is_active: false, features: ['A', 'B', 'C'] } });
  assert.equal(r.json.package.price, 26000000); assert.equal(r.json.package.item_count, 3);
  assert.equal((await api('GET', '/api/packages', { token: aTok })).json.packages.some((p) => p.id === id), false);
  assert.equal((await api('GET', '/api/admin/packages', { token: adminTok })).json.packages.some((p) => p.id === id), true);
  const imgId = r.json.package.images[0].id;
  assert.equal((await api('DELETE', `/api/admin/package-images/${imgId}`, { token: adminTok })).status, 200);
  assert.equal((await api('DELETE', `/api/admin/packages/${id}`, { token: adminTok })).status, 200);
  // paket yang sudah dipakai pesanan tidak bisa dihapus
  const used = (await api('DELETE', `/api/admin/packages/${packages[1].id}`, { token: adminTok }));
  assert.equal(used.status, 409);
});

test('dashboard, customer, kalender, pembayaran', async () => {
  const s = (await api('GET', '/api/admin/stats', { token: adminTok })).json.stats;
  assert.equal(s.total_customers, 2); assert.ok(s.total_orders >= 2); assert.ok(s.new_orders >= 1);
  const c = (await api('GET', '/api/admin/customers', { token: adminTok })).json.customers;
  assert.ok(c.find((x) => x.id === aId).order_count >= 1);
  const det = (await api('GET', `/api/admin/customers/${aId}`, { token: adminTok })).json;
  assert.equal(det.customer.email, 'ani@test.com'); assert.ok(det.orders.length >= 1);
  const m = future(45).slice(0, 7);
  assert.ok((await api('GET', `/api/admin/calendar?month=${m}`, { token: adminTok })).json.events.length >= 1);
  assert.ok((await api('GET', '/api/admin/payments', { token: adminTok })).json.payments.length >= 1);
  assert.equal((await api('PATCH', `/api/admin/customers/${bId}`, { token: adminTok, body: { is_active: false } })).status, 200);
  assert.equal((await api('GET', '/api/orders', { token: bTok })).status, 401); // akun nonaktif langsung ditolak
  assert.equal((await api('POST', '/api/auth/login', { body: { email: 'budi@test.com', password: 'rahasia123' } })).status, 403);
});

const connect = async (token) => { const c = ioc(base, { auth: { token }, transports: ['websocket'] }); await new Promise((r) => c.on('connect', r)); return c; };
const waitFor = (sock, ev, ms = 3000) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout ' + ev)), ms); sock.once(ev, (p) => { clearTimeout(t); res(p); }); });

test('pemesanan dengan jumlah tenda, jenis acara, dan titik koordinat', async () => {
  const c = await api('POST', '/api/auth/register', { body: { name: 'Citra', email: 'citra@test.com', phone: '0833333333', password: 'rahasia123' } });
  const tok = c.json.token;
  let r = await api('POST', '/api/orders', { token: tok, body: orderBody(packages[0].id, future(60), { quantity: 2, event_type: 'Akad & Resepsi', address: 'Jl. Melati 5', event_latitude: -6.2, event_longitude: 106.6 }) });
  assert.equal(r.status, 201); assert.equal(r.json.order.total_price, 17000000); assert.equal(r.json.order.quantity, 2);
  assert.equal(r.json.order.event_type, 'Akad & Resepsi');
  r = await api('POST', '/api/orders', { token: tok, body: orderBody(packages[0].id, future(61), { quantity: 0 }) });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/orders', { token: tok, body: orderBody(packages[0].id, future(62), { event_latitude: 200, event_longitude: 10 }) });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/orders', { token: tok, body: orderBody(packages[0].id, future(63), { event_latitude: -6.2 }) });
  assert.equal(r.status, 400);
});

test('chat: kirim lokasi (customer & admin), validasi koordinat, kaitan booking', async () => {
  const cust = (await api('POST', '/api/auth/login', { body: { email: 'citra@test.com', password: 'rahasia123' } })).json;
  const cid = cust.user.id;
  const order = (await api('GET', '/api/orders', { token: cust.token })).json.orders[0];
  const adminSock = await connect(adminTok);
  const seen = waitFor(adminSock, 'message:new');
  let r = await api('POST', '/api/chat', { token: cust.token, body: { message_type: 'LOCATION', latitude: -6.2, longitude: 106.8, body: 'Lokasi Acara', order_id: order.id } });
  assert.equal(r.status, 201);
  assert.equal(r.json.message.message_type, 'LOCATION'); assert.equal(r.json.message.latitude, -6.2); assert.equal(r.json.message.order_id, order.id);
  const ev = await seen; assert.equal(ev.message_type, 'LOCATION');
  r = await api('POST', '/api/chat', { token: cust.token, body: { message_type: 'LOCATION', latitude: 999, longitude: 1 } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/chat', { token: cust.token, body: { message_type: 'LOCATION' } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/admin/chats/' + cid, { token: adminTok, body: { message_type: 'LOCATION', latitude: -6.3, longitude: 106.7, body: 'Gudang kami' } });
  assert.equal(r.status, 201); assert.equal(r.json.message.from_admin, true);
  const chats = (await api('GET', '/api/admin/chats', { token: adminTok })).json.chats;
  const mine = chats.find((x) => x.customer_id === cid);
  assert.equal(mine.latest_order.id, order.id); assert.equal(mine.unread, 1);
  // order_id milik customer lain diabaikan
  const other = (await api('GET', '/api/orders', { token: adminTok })).json.orders.find((o) => o.user_id !== cid);
  r = await api('POST', '/api/chat', { token: cust.token, body: { body: 'tes', order_id: other.id } });
  assert.equal(r.json.message.order_id, null);
  adminSock.close();
});

test('status online/offline, last seen, dan sedang mengetik', async () => {
  let st = (await api('GET', '/api/chat/admin-status', { token: aTok })).json;
  assert.equal(st.online, false);
  const custSock = await connect(aTok);
  const adminSock = await connect(adminTok);
  st = (await api('GET', '/api/chat/admin-status', { token: aTok })).json;
  assert.equal(st.online, true); assert.equal(st.last_seen, null);
  let chats = (await api('GET', '/api/admin/chats', { token: adminTok })).json.chats;
  assert.equal(chats.find((c) => c.customer_id === aId).online, true);
  // typing customer -> admin, admin -> customer
  const t1 = waitFor(adminSock, 'typing'); custSock.emit('typing'); assert.equal((await t1).customer_id, aId);
  const t2 = waitFor(custSock, 'typing'); adminSock.emit('typing', { customer_id: aId }); assert.equal((await t2).from_admin, true);
  // admin disconnect -> customer menerima presence offline
  const p = waitFor(custSock, 'presence');
  adminSock.close();
  const ev = await p; assert.equal(ev.online, false); assert.ok(ev.last_seen);
  st = (await api('GET', '/api/chat/admin-status', { token: aTok })).json;
  assert.equal(st.online, false); assert.ok(st.last_seen);
  custSock.close();
});

test('berita: CRUD admin, tampil publik tanpa login, slug unik, jadwal terbit', async () => {
  let r = await api('POST', '/api/admin/news', { token: aTok, body: { title: 'Promo', content: 'x' } });
  assert.equal(r.status, 403);
  const f = (t) => { const x = new FormData(); x.append('title', t); x.append('summary', 'Ringkas'); x.append('content', 'Isi <b>berita</b>'); x.append('thumbnail', png(), 't.png'); return x; };
  r = await api('POST', '/api/admin/news', { token: adminTok, form: f('Promo Akhir Tahun!') });
  assert.equal(r.status, 201); assert.equal(r.json.news.slug, 'promo-akhir-tahun'); assert.ok(r.json.news.thumbnail);
  const id = r.json.news.id;
  r = await api('POST', '/api/admin/news', { token: adminTok, form: f('Promo Akhir Tahun!') });
  assert.equal(r.json.news.slug, 'promo-akhir-tahun-2');
  const future1 = new FormData(); future1.append('title', 'Akan Datang'); future1.append('content', 'nanti'); future1.append('published_at', new Date(Date.now() + 864e5).toISOString());
  await api('POST', '/api/admin/news', { token: adminTok, form: future1 });
  const list = (await api('GET', '/api/news')).json.news; // tanpa token
  assert.equal(list.length, 2); assert.ok(!list.some((n) => n.title === 'Akan Datang')); assert.equal(list[0].content, undefined);
  assert.equal((await api('GET', '/api/news/promo-akhir-tahun')).json.news.content, 'Isi <b>berita</b>');
  assert.equal((await api('GET', '/api/news/akan-datang')).status, 404);
  r = await api('PUT', `/api/admin/news/${id}`, { token: adminTok, body: { title: 'Promo Akhir Tahun!', summary: 'Baru' } });
  assert.equal(r.json.news.summary, 'Baru'); assert.equal(r.json.news.slug, 'promo-akhir-tahun');
  assert.equal((await api('DELETE', `/api/admin/news/${id}`, { token: adminTok })).status, 200);
  assert.equal((await api('GET', '/api/news/promo-akhir-tahun')).status, 404);
});

test('paket publik tanpa login (untuk landing page) dan kontak', async () => {
  const r = await api('GET', '/api/packages');
  assert.equal(r.status, 200); assert.equal(r.json.packages[0].category, 'Tenda Pernikahan');
  assert.equal((await api('GET', '/api/contact')).status, 200);
  assert.equal((await api('GET', '/api/orders')).status, 401);
});
