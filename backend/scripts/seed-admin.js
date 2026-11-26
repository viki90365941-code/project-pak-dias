require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');
(async () => {
  const email = (process.env.ADMIN_EMAIL || '').toLowerCase();
  const pass = process.env.ADMIN_PASSWORD || '';
  if (!email || pass.length < 8) throw new Error('Isi ADMIN_EMAIL dan ADMIN_PASSWORD (min 8 karakter) di .env');
  const hash = await bcrypt.hash(pass, 10);
  await pool.query(
    `INSERT INTO users (name,email,phone,password_hash,role) VALUES ('Super Admin',$1,'-',$2,'SUPER_ADMIN')
     ON CONFLICT (email) DO UPDATE SET password_hash=EXCLUDED.password_hash, role='SUPER_ADMIN', is_active=TRUE`, [email, hash]);
  console.log('Akun Super Admin siap:', email);
  await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
