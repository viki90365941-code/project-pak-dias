const ORDER_STATUS = {
  MENUNGGU_KONFIRMASI: 'Menunggu Konfirmasi',
  DIKONFIRMASI: 'Dikonfirmasi',
  MENUNGGU_PEMBAYARAN: 'Menunggu Pembayaran',
  PEMBAYARAN_DITERIMA: 'Pembayaran Diterima',
  PERSIAPAN: 'Persiapan',
  SEDANG_DIPASANG: 'Sedang Dipasang',
  ACARA_BERLANGSUNG: 'Acara Berlangsung',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
};
const PAYMENT_STATUS = {
  BELUM_BAYAR: 'Belum Bayar',
  MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi',
  DIBAYAR: 'Dibayar',
  DITOLAK: 'Ditolak',
};
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function text(v, { min = 0, max = 500, label = 'Data' } = {}) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min) throw new HttpError(400, `${label} wajib diisi.`);
  if (s.length > max) throw new HttpError(400, `${label} terlalu panjang (maks ${max} karakter).`);
  return s;
}
function int(v, { min = 0, max = 1e9, label = 'Angka' } = {}) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} tidak valid.`);
  return n;
}
function dateStr(v, label = 'Tanggal') {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, `${label} tidak valid.`);
  const d = new Date(v + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new HttpError(400, `${label} tidak valid.`);
  return v;
}
const todayJakarta = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

function abs(req, url) {
  if (!url || /^https?:\/\//.test(url)) return url;
  const base = process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`;
  return base.replace(/\/$/, '') + url;
}
module.exports = { ORDER_STATUS, PAYMENT_STATUS, HttpError, wrap, text, int, dateStr, todayJakarta, abs };
