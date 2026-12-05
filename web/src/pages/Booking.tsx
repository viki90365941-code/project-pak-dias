import { useEffect, useMemo, useState, FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLive } from '../live';
import { EVENT_TYPES } from '../content';
import { ErrorBox, Field, Spinner, useFetch, Logo } from '../ui';
import { fmtDate, rupiah, todayStr } from '../util';
import type { Order, Pkg } from '../types';

export default function Booking() {
  const { user } = useAuth();
  const { toast } = useLive();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const { data, error, loading, reload } = useFetch<{ packages: Pkg[] }>('/packages');
  const [f, setF] = useState({ package_id: sp.get('paket') || '', quantity: 1, customer_name: user?.name || '', phone: user?.phone || '', address: '',
    event_date: '', event_time: '10:00', location: '', event_type: EVENT_TYPES[2], guest_count: 100, notes: '' });
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [avail, setAvail] = useState<{ available: boolean; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { if (user) setF((x) => ({ ...x, customer_name: x.customer_name || user.name, phone: x.phone || user.phone })); }, [user]);
  useEffect(() => {
    if (!f.event_date || !user) { setAvail(null); return; }
    const t = setTimeout(() => api('GET', `/availability?date=${f.event_date}`).then(setAvail).catch(() => setAvail(null)), 300);
    return () => clearTimeout(t);
  }, [f.event_date, user]);

  const pkg = useMemo(() => data?.packages.find((p) => String(p.id) === String(f.package_id)), [data, f.package_id]);
  const total = pkg ? pkg.price * Number(f.quantity || 1) : 0;

  if (!user) return (
    <div className="mx-auto max-w-md px-4 py-14 text-center"><Logo className="mx-auto h-14" />
      <h1 className="mt-4 text-2xl font-bold">Masuk untuk memesan</h1><p className="mt-1 text-ivory-mute">Akun dibutuhkan agar pesanan dan chat dengan admin tersimpan.</p>
      <Link to={`/masuk?next=${encodeURIComponent('/booking' + (sp.get('paket') ? '?paket=' + sp.get('paket') : ''))}`} className="btn btn-gold mt-5">Masuk / Daftar</Link></div>
  );
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} onRetry={reload} />;

  const useMyLocation = () => {
    if (!navigator.geolocation) { toast('Perangkat tidak mendukung lokasi. Isi alamat secara manual.', 'err'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }); toast('Titik lokasi disimpan.'); },
      () => toast('Izin lokasi tidak diberikan. Tidak apa-apa, isi alamat secara manual.', 'err'), { timeout: 10000 });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!pkg) { setErr('Pilih paket tenda terlebih dahulu.'); return; }
    if (avail && !avail.available) { setErr(avail.message); return; }
    setBusy(true);
    try {
      const body: any = { ...f, package_id: Number(f.package_id), quantity: Number(f.quantity), guest_count: Number(f.guest_count) };
      if (coords) { body.event_latitude = coords.lat; body.event_longitude = coords.lon; }
      const r = await api<{ order: Order }>('POST', '/orders', body);
      nav(`/booking/sukses/${r.order.id}`, { replace: true });
    } catch (x: any) { setErr(x.message || 'Gagal menyimpan pesanan. Silakan coba lagi.'); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <div><h1 className="text-3xl font-bold">Pemesanan Tenda</h1><p className="text-ivory-mute">Isi data berikut, lalu cek ringkasan sebelum mengirim.</p></div>
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">Pilihan Tenda</h2>
          <Field label="Paket"><select className="input" required value={f.package_id} onChange={set('package_id')}><option value="">Pilih paket…</option>{data.packages.map((p) => <option key={p.id} value={p.id}>{p.name} — {rupiah(p.price)}</option>)}</select></Field>
          <Field label="Jumlah tenda"><input className="input" type="number" min={1} max={50} required value={f.quantity} onChange={set('quantity')} /></Field>
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">Data Pelanggan</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama lengkap"><input className="input" required minLength={2} value={f.customer_name} onChange={set('customer_name')} /></Field>
            <Field label="Nomor WhatsApp"><input className="input" type="tel" required minLength={8} value={f.phone} onChange={set('phone')} /></Field>
            <Field label="Email"><input className="input bg-cream" readOnly value={user.email} /></Field>
            <Field label="Alamat"><input className="input" value={f.address} onChange={set('address')} placeholder="Alamat tempat tinggal" /></Field>
          </div>
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-bold">Data Acara</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tanggal acara"><input className="input" type="date" required min={todayStr()} value={f.event_date} onChange={set('event_date')} /></Field>
            <Field label="Waktu acara"><input className="input" type="time" required value={f.event_time} onChange={set('event_time')} /></Field>
            <Field label="Jenis acara"><select className="input" value={f.event_type} onChange={set('event_type')}>{EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}</select></Field>
            <Field label="Jumlah tamu"><input className="input" type="number" min={1} required value={f.guest_count} onChange={set('guest_count')} /></Field>
          </div>
          {avail && <p className={`rounded-2xl px-4 py-3 text-sm font-semibold ${avail.available ? 'bg-emerald-400/15 text-emerald-300' : 'bg-rose/15 text-rose'}`}>{avail.available ? '✔ ' : '✕ '}{avail.message}</p>}
          <Field label="Lokasi acara"><textarea className="input" rows={2} required minLength={5} value={f.location} onChange={set('location')} placeholder="Alamat lengkap lokasi acara" /></Field>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-ghost !py-2" onClick={useMyLocation}>📍 Gunakan lokasi saya (opsional)</button>
            {coords && <span className="text-xs text-emerald-300">Titik tersimpan ({coords.lat.toFixed(4)}, {coords.lon.toFixed(4)})</span>}
          </div>
          <Field label="Catatan atau permintaan khusus"><textarea className="input" rows={3} value={f.notes} onChange={set('notes')} placeholder="Contoh: Saya ingin dekorasi warna putih dan gold." /></Field>
        </section>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card space-y-3 p-5">
          <h2 className="text-lg font-bold">Ringkasan Pesanan</h2>
          <dl className="space-y-2 text-sm">
            {([['Pelanggan', f.customer_name || '-'], ['Tenda', pkg ? `${pkg.name}` : '-'], ['Jumlah', String(f.quantity)], ['Tanggal', f.event_date ? fmtDate(f.event_date) : '-'], ['Lokasi', f.location || '-']] as [string, string][]).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4"><dt className="text-ivory-mute">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>))}
          </dl>
          <div className="flex items-end justify-between border-t border-ivory/10 pt-3"><span className="text-ivory-mute">Total</span><span className="text-2xl font-bold text-gold-light">{rupiah(total)}</span></div>
          {err && <p className="rounded-2xl bg-rose/15 px-4 py-3 text-sm text-rose">{err}</p>}
          <button className="btn btn-gold w-full" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim Pesanan'}</button>
          <p className="text-center text-xs text-ivory-mute">Pembayaran dikonfirmasi admin lewat chat di aplikasi.</p>
        </div>
      </aside>
    </form>
  );
}