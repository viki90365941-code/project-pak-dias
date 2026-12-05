import { useEffect, useMemo, useState, FormEvent } from 'react';
import { api, fileUrl } from '../api';
import { useLive } from '../live';
import { Empty, ErrorBox, Field, Modal, Skeleton, Spinner, StatusBadge, useFetch, cn } from '../ui';
import { compressImage, fmtDate, rupiah } from '../util';
import type { News, Pkg } from '../types';

// ---------- DASHBOARD ----------
export function Dashboard() {
  const { data, error, loading, reload } = useFetch<{ stats: Record<string, number> }>('/admin/stats');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const cal = useFetch<{ events: { id: number; code: string; customer_name: string; package_name: string; event_date: string; order_status: string }[] }>(`/admin/calendar?month=${month}`);
  const cards: [string, string, string][] = [['total_orders', 'Total Pesanan', '📋'], ['new_orders', 'Pesanan Baru', '🆕'], ['running_orders', 'Pesanan Berjalan', '⏳'], ['done_orders', 'Pesanan Selesai', '✅'], ['total_customers', 'Total Customer', '👥'], ['unread_messages', 'Pesan Belum Dibaca', '💬']];
  const [y, m] = month.split('-').map(Number);
  const days = new Date(y, m, 0).getDate();
  const offset = new Date(y, m - 1, 1).getDay();
  const byDay = useMemo(() => { const r: Record<number, any[]> = {}; cal.data?.events.forEach((e) => { (r[Number(e.event_date.slice(8))] ||= []).push(e); }); return r; }, [cal.data]);
  const shift = (d: number) => { const t = new Date(y, m - 1 + d, 1); setMonth(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`); };
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      {error ? <ErrorBox message={error} onRetry={reload} /> : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {cards.map(([k, l, i]) => <div key={k} className="card p-5">{loading ? <Skeleton className="h-14" /> : <><div className="text-2xl">{i}</div><p className="mt-1 text-3xl font-bold">{data?.stats[k] ?? 0}</p><p className="text-xs font-semibold text-ivory-mute">{l}</p></>}</div>)}
        </div>)}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">Kalender Pesanan</h2>
          <div className="flex items-center gap-2"><button className="btn btn-ghost !px-3 !py-1" onClick={() => shift(-1)}>‹</button><span className="w-36 text-center text-sm font-semibold">{new Date(y, m - 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</span><button className="btn btn-ghost !px-3 !py-1" onClick={() => shift(1)}>›</button></div></div>
        {cal.error ? <ErrorBox message={cal.error} onRetry={cal.reload} /> : (
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => <div key={d} className="py-1 font-semibold text-ivory-mute">{d}</div>)}
            {Array.from({ length: offset }).map((_, i) => <div key={'e' + i} />)}
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
              const ev = byDay[d];
              return <div key={d} title={ev?.map((e) => `${e.customer_name} — ${e.package_name}`).join('\n')} className={cn('min-h-[3.5rem] rounded-xl p-1 text-left', ev ? 'bg-gold-soft ring-1 ring-gold' : 'bg-cream')}>
                <span className="font-semibold">{d}</span>{ev?.map((e) => <p key={e.id} className="truncate text-[10px] font-semibold text-gold-light">{e.customer_name}</p>)}</div>;
            })}
          </div>)}
      </div>
    </div>
  );
}

// ---------- PAKET ----------
const blank = { name: '', category: 'Tenda Pernikahan', price: '', description: '', capacity: '', size: '', decoration_detail: '', setup_estimate: '', is_popular: false, is_active: true, includes: '', excludes: '' };

export function AdminPackages() {
  const { toast } = useLive();
  const { data, error, loading, reload } = useFetch<{ packages: Pkg[] }>('/admin/packages');
  const [editing, setEditing] = useState<Pkg | 'new' | null>(null);
  const del = async (p: Pkg) => {
    if (!confirm(`Hapus paket "${p.name}"?`)) return;
    try { await api('DELETE', `/admin/packages/${p.id}`); toast('Paket dihapus.'); reload(); } catch (e: any) { toast(e.message, 'err'); }
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-bold">Kelola Paket</h1><button className="btn btn-gold" onClick={() => setEditing('new')}>＋ Tambah Paket</button></div>
      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.packages.length ? <Empty title="Belum ada paket" /> :
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.packages.map((p) => (
          <div key={p.id} className="card overflow-hidden">
            <div className="aspect-video bg-gold-soft">{p.cover && <img src={fileUrl(p.cover)} alt="" className="h-full w-full object-cover" />}</div>
            <div className="space-y-2 p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{p.name}</h3>{p.is_popular && <span className="rounded-full bg-rose px-2 py-0.5 text-[10px] font-bold text-white">Populer</span>}{!p.is_active && <span className="rounded-full bg-ivory/15 px-2 py-0.5 text-[10px] font-bold text-ivory-soft">Nonaktif</span>}</div>
              <p className="font-bold text-gold-light">{rupiah(p.price)}</p>
              <p className="text-xs text-ivory-mute">{p.category} · {p.capacity} tamu · {p.images.length} foto</p>
              <div className="flex gap-2 pt-1"><button className="btn btn-ghost flex-1 !py-2" onClick={() => setEditing(p)}>Edit</button><button className="btn btn-danger !py-2" onClick={() => del(p)}>Hapus</button></div>
            </div>
          </div>))}</div>}
      {editing && <PackageForm pkg={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={(p) => { reload(); setEditing(p); }} />}
    </div>
  );
}

function PackageForm({ pkg, onClose, onSaved }: { pkg: Pkg | null; onClose: () => void; onSaved: (p: Pkg) => void }) {
  const { toast } = useLive();
  const [f, setF] = useState(() => pkg ? { name: pkg.name, category: pkg.category, price: String(pkg.price), description: pkg.description, capacity: String(pkg.capacity), size: pkg.size, decoration_detail: pkg.decoration_detail, setup_estimate: pkg.setup_estimate, is_popular: pkg.is_popular, is_active: pkg.is_active, includes: pkg.includes.join('\n'), excludes: pkg.excludes.join('\n') } : blank);
  const [busy, setBusy] = useState(false);
  const [cur, setCur] = useState<Pkg | null>(pkg);
  useEffect(() => { setCur(pkg); }, [pkg]);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const body = { ...f, price: Number(f.price), capacity: Number(f.capacity || 0), features: [...lines(f.includes).map((name) => ({ name, is_included: true })), ...lines(f.excludes).map((name) => ({ name, is_included: false }))] };
      const r = cur ? await api<{ package: Pkg }>('PUT', `/admin/packages/${cur.id}`, body) : await api<{ package: Pkg }>('POST', '/admin/packages', body);
      toast(cur ? 'Paket disimpan.' : 'Paket dibuat. Sekarang Anda bisa menambahkan foto.'); setCur(r.package); onSaved(r.package);
      if (cur) onClose();
    } catch (x: any) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length || !cur) return;
    setBusy(true);
    try {
      const fd = new FormData();
      for (const file of Array.from(files)) fd.append('images', await compressImage(file, 2000));
      const r = await api<{ package: Pkg }>('POST', `/admin/packages/${cur.id}/images`, fd);
      setCur(r.package); onSaved(r.package); toast('Foto ditambahkan.');
    } catch (x: any) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  const delImg = async (id: number) => {
    if (!cur || !confirm('Hapus foto ini?')) return;
    try { await api('DELETE', `/admin/package-images/${id}`); const r = await api<{ package: Pkg }>('GET', `/packages/${cur.id}`); setCur(r.package); onSaved(r.package); } catch (x: any) { toast(x.message, 'err'); }
  };
  return (
    <Modal title={cur ? `Edit ${cur.name}` : 'Paket Baru'} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama paket"><input className="input" required value={f.name} onChange={set('name')} /></Field>
          <Field label="Kategori"><input className="input" required value={f.category} onChange={set('category')} list="cats" /><datalist id="cats">{['Tenda Pernikahan', 'Tenda VIP', 'Tenda Dekorasi', 'Tenda Garden', 'Tenda Premium'].map((c) => <option key={c} value={c} />)}</datalist></Field>
          <Field label="Harga (Rp)"><input className="input" type="number" min={0} required value={f.price} onChange={set('price')} /></Field>
          <Field label="Kapasitas (tamu)"><input className="input" type="number" min={0} value={f.capacity} onChange={set('capacity')} /></Field>
          <Field label="Ukuran tenda"><input className="input" value={f.size} onChange={set('size')} placeholder="6 x 12 meter" /></Field>
          <Field label="Estimasi pemasangan"><input className="input" value={f.setup_estimate} onChange={set('setup_estimate')} placeholder="6-8 jam" /></Field>
        </div>
        <Field label="Detail dekorasi"><input className="input" value={f.decoration_detail} onChange={set('decoration_detail')} /></Field>
        <Field label="Deskripsi"><textarea className="input" rows={3} value={f.description} onChange={set('description')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sudah termasuk" hint="Satu fasilitas per baris"><textarea className="input" rows={6} value={f.includes} onChange={set('includes')} /></Field>
          <Field label="Tidak termasuk" hint="Satu per baris"><textarea className="input" rows={6} value={f.excludes} onChange={set('excludes')} /></Field>
        </div>
        <div className="flex flex-wrap gap-6 text-sm font-semibold">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_popular} onChange={set('is_popular')} /> Tandai Populer</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Aktif (tampil ke customer)</label>
        </div>
        <button className="btn btn-gold w-full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Paket'}</button>
      </form>
      <div className="mt-6 border-t border-ivory/10 pt-5">
        <h3 className="mb-3 text-lg font-bold">Foto Paket</h3>
        {!cur ? <p className="text-sm text-ivory-mute">Simpan paket dulu, lalu tambahkan foto.</p> : <>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">{cur.images.map((im) => <div key={im.id} className="relative aspect-square overflow-hidden rounded-2xl bg-panel"><img src={fileUrl(im.url)} alt="" className="h-full w-full object-cover" /><button type="button" aria-label="Hapus foto" onClick={() => delImg(im.id)} className="absolute right-1 top-1 rounded-full bg-night/80 px-2 text-xs text-white">✕</button></div>)}</div>
          <label className="btn btn-ghost mt-3 cursor-pointer">＋ Unggah foto<input type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} /></label>
          <p className="mt-2 text-xs text-ivory-mute">JPG/PNG/WebP, maks 5 MB per foto. Foto pertama menjadi foto utama.</p></>}
      </div>
    </Modal>
  );
}

// ---------- BERITA ----------
export function AdminNews() {
  const { toast } = useLive();
  const { data, error, loading, reload } = useFetch<{ news: News[] }>('/admin/news');
  const [editing, setEditing] = useState<News | 'new' | null>(null);
  const del = async (n: News) => { if (!confirm(`Hapus berita "${n.title}"?`)) return; try { await api('DELETE', `/admin/news/${n.id}`); toast('Berita dihapus.'); reload(); } catch (e: any) { toast(e.message, 'err'); } };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="text-3xl font-bold">Kelola Berita</h1><button className="btn btn-gold" onClick={() => setEditing('new')}>＋ Tambah Berita</button></div>
      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.news.length ? <Empty title="Belum ada berita" /> :
        <div className="card divide-y divide-ivory/10">{data.news.map((n) => (
          <div key={n.id} className="flex items-center gap-4 p-4">
            <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-gold-soft">{n.thumbnail && <img src={fileUrl(n.thumbnail)} alt="" className="h-full w-full object-cover" />}</div>
            <div className="min-w-0 flex-1"><p className="truncate font-bold">{n.title}</p><p className="text-xs text-ivory-mute">{fmtDate(n.published_at)}{new Date(n.published_at) > new Date() && ' · Terjadwal'}</p></div>
            <button className="btn btn-ghost !py-2" onClick={() => setEditing(n)}>Edit</button><button className="btn btn-danger !py-2" onClick={() => del(n)}>Hapus</button>
          </div>))}</div>}
      {editing && <NewsForm item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </div>
  );
}
function NewsForm({ item, onClose, onSaved }: { item: News | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useLive();
  const [f, setF] = useState({ title: item?.title || '', summary: item?.summary || '', content: item?.content || '', published_at: item ? item.published_at.slice(0, 16) : '' });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', f.title); fd.append('summary', f.summary); fd.append('content', f.content);
      if (f.published_at) fd.append('published_at', new Date(f.published_at).toISOString());
      if (file) fd.append('thumbnail', await compressImage(file, 1600));
      await api(item ? 'PUT' : 'POST', item ? `/admin/news/${item.id}` : '/admin/news', fd);
      toast('Berita disimpan.'); onSaved();
    } catch (x: any) { toast(x.message, 'err'); } finally { setBusy(false); }
  };
  return (
    <Modal title={item ? 'Edit Berita' : 'Berita Baru'} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <Field label="Judul"><input className="input" required minLength={3} value={f.title} onChange={set('title')} /></Field>
        <Field label="Ringkasan"><textarea className="input" rows={2} maxLength={300} value={f.summary} onChange={set('summary')} /></Field>
        <Field label="Isi berita"><textarea className="input" rows={8} required value={f.content} onChange={set('content')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal terbit" hint="Kosongkan untuk terbit sekarang"><input className="input" type="datetime-local" value={f.published_at} onChange={set('published_at')} /></Field>
          <Field label="Thumbnail"><input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
        </div>
        <button className="btn btn-gold w-full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Berita'}</button>
      </form>
    </Modal>
  );
}
export { StatusBadge };