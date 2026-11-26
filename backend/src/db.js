const { Pool, types } = require('pg');
types.setTypeParser(1082, (v) => v); // DATE tetap string YYYY-MM-DD, tanpa geser zona waktu
require('dotenv').config();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
module.exports = { pool, query: (t, p) => pool.query(t, p) };
