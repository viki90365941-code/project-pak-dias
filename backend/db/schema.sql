CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER','SUPER_ADMIN')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  fcm_token TEXT,
  avatar TEXT,
  last_seen TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS packages (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Tenda Pernikahan',
  price NUMERIC(14,0) NOT NULL CHECK (price >= 0),
  description TEXT NOT NULL DEFAULT '',
  capacity INT NOT NULL DEFAULT 0,
  size TEXT NOT NULL DEFAULT '',
  decoration_detail TEXT NOT NULL DEFAULT '',
  setup_estimate TEXT NOT NULL DEFAULT '',
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS package_images (
  id SERIAL PRIMARY KEY,
  package_id INT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS package_features (
  id SERIAL PRIMARY KEY,
  package_id INT NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_included BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  user_id INT NOT NULL REFERENCES users(id),
  package_id INT NOT NULL REFERENCES packages(id),
  package_name TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL,
  event_latitude DOUBLE PRECISION,
  event_longitude DOUBLE PRECISION,
  event_type TEXT NOT NULL DEFAULT '',
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 50),
  event_date DATE NOT NULL,
  event_time TEXT NOT NULL,
  guest_count INT NOT NULL CHECK (guest_count > 0),
  notes TEXT NOT NULL DEFAULT '',
  total_price NUMERIC(14,0) NOT NULL,
  order_status TEXT NOT NULL DEFAULT 'MENUNGGU_KONFIRMASI' CHECK (order_status IN (
    'MENUNGGU_KONFIRMASI','DIKONFIRMASI','MENUNGGU_PEMBAYARAN','PEMBAYARAN_DITERIMA',
    'PERSIAPAN','SEDANG_DIPASANG','ACARA_BERLANGSUNG','SELESAI','DIBATALKAN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Satu tanggal hanya boleh punya satu pesanan aktif (dijaga di level database).
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_active_date
  ON orders (event_date) WHERE order_status <> 'DIBATALKAN';
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders (user_id);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  order_id INT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  amount NUMERIC(14,0) NOT NULL,
  status TEXT NOT NULL DEFAULT 'BELUM_BAYAR' CHECK (status IN
    ('BELUM_BAYAR','MENUNGGU_VERIFIKASI','DIBAYAR','DITOLAK')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Satu percakapan per customer dengan admin.
CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_id INT NOT NULL REFERENCES users(id),
  order_id INT REFERENCES orders(id) ON DELETE SET NULL,
  message_type TEXT NOT NULL DEFAULT 'TEXT' CHECK (message_type IN ('TEXT','IMAGE','LOCATION')),
  body TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (message_type='TEXT' AND body <> '') OR
    (message_type='IMAGE' AND image_url IS NOT NULL) OR
    (message_type='LOCATION' AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  )
);
CREATE INDEX IF NOT EXISTS idx_messages_customer ON messages (customer_id, id);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'INFO',
  data JSONB NOT NULL DEFAULT '{}',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, id DESC);

CREATE TABLE IF NOT EXISTS news (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  thumbnail TEXT,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
