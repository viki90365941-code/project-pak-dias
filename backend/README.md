# Oedien Sovista — Backend

Node.js + Express + PostgreSQL + Socket.IO. Chat berjalan penuh di dalam aplikasi (tanpa WhatsApp).

## Menjalankan lokal
```bash
createdb oedien_sovista
cp .env.example .env        # isi DATABASE_URL, JWT_SECRET (acak & panjang), ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run migrate             # membuat tabel + seed paket Silver/Gold/Platinum
npm run seed:admin          # membuat/menyetel akun SUPER_ADMIN dari .env
npm start
npm test                    # butuh PostgreSQL; memakai database oedien_test (atau TEST_DATABASE_URL), isinya DIHAPUS tiap tes
```

## Produksi
- Pasang di balik HTTPS (Nginx/Caddy/Railway/Render). Set `PUBLIC_URL` ke URL publik API agar link foto benar, dan `CORS_ORIGIN` ke domain frontend.
- Folder `uploads/` harus persisten (volume), atau pindahkan ke object storage (S3/R2) untuk skala lebih besar.
- Push FCM: isi `FIREBASE_SERVICE_ACCOUNT` (path JSON atau isi JSON). Tanpa itu, notifikasi tetap tersimpan dan tampil real-time saat aplikasi terbuka.

## API ringkas
Semua error berbentuk `{ "error": "pesan ramah" }`. Autentikasi: `Authorization: Bearer <token>`.

| Area | Endpoint |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/me`, `POST /api/devices/token` |
| Publik | `GET /api/packages`, `GET /api/packages/:id`, `GET /api/news`, `GET /api/news/:slug`, `GET /api/contact` |
| Booking | `GET /api/availability?date=`, `POST/GET /api/orders`, `GET /api/orders/:id` |
| Chat customer | `GET /api/chat?after=`, `POST /api/chat` (multipart `image`, atau `message_type=LOCATION&latitude&longitude`), `GET /api/chat/admin-status` |
| Notifikasi | `GET /api/notifications`, `POST /api/notifications/read` |
| Admin | `/api/admin/stats`, `packages` (+`/:id/images`), `package-images/:id`, `customers`, `calendar?month=`, `payments`, `news`, `chats`, `chats/:customerId` |
| Admin pesanan | `PATCH /api/orders/:id/status`, `PATCH /api/orders/:id/payment` |

## Socket.IO
Koneksi: `io(URL, { auth: { token } })`. Event dari server: `message:new`, `messages:read`, `notification:new`, `order:new` (admin), `order:updated`, `typing`, `presence` (`{user_id, role, online, last_seen}`).
Event dari klien: `typing` (admin kirim `{ customer_id }`).

## Keamanan yang sudah dipasang
bcrypt, JWT, role `CUSTOMER` / `SUPER_ADMIN`, customer hanya bisa membaca data miliknya (pesanan orang lain dibalas 404), validasi semua input, upload hanya JPG/PNG/WebP maks 5 MB dengan nama acak, rate limit login/register, helmet, tanggal acara dijaga unique index di database. Teks berita/chat disimpan apa adanya, jadi frontend wajib menampilkannya sebagai teks (escape), bukan HTML.

## Belum termasuk
Kompresi gambar sisi server, frontend (Flutter/Next.js), dan build APK.
