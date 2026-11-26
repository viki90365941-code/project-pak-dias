require('dotenv').config();
const { Client } = require('pg');

const url = new URL(process.env.DATABASE_URL);
const name = url.pathname.slice(1);
url.pathname = '/postgres';

(async () => {
  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  const r = await c.query('SELECT 1 FROM pg_database WHERE datname=$1', [name]);
  if (r.rowCount) console.log('Database sudah ada:', name);
  else { await c.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`); console.log('Database dibuat:', name); }
  await c.end();
})().catch((e) => { console.error(e.message); process.exit(1); });