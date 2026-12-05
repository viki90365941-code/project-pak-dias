import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorBox, Lightbox, Spinner, TentArt, useFetch, cn } from '../ui';
import { fileUrl } from '../api';
import { useAuth } from '../auth';
import { rupiah } from '../util';
import type { Pkg } from '../types';

export default function PackageDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch<{ package: Pkg }>(`/packages/${id}`);
  const { user } = useAuth();
  const nav = useNavigate();
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error || 'Paket tidak ditemukan.'} onRetry={reload} />;
  const p = data.package;
  const main = p.images[idx]?.url;
  const ask = () => nav(user ? `/chat?paket=${p.id}` : `/masuk?next=${encodeURIComponent('/chat?paket=' + p.id)}`);
  const info: [string, string][] = [['Ukuran', p.size || '-'], ['Kapasitas', `${p.capacity} tamu`], ['Dekorasi', p.decoration_detail || '-'], ['Estimasi pemasangan', p.setup_estimate || '-']];
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Link to="/paket" className="text-sm font-semibold text-gold-light">← Semua paket</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-2">
        <div>
          <div className="card aspect-[4/3] cursor-zoom-in overflow-hidden bg-gradient-to-br from-gold/20 to-night-soft" onClick={() => main && setZoom(true)}>
            {main ? <img src={fileUrl(main)} alt={p.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><TentArt className="h-2/3" /></div>}
          </div>
          {p.images.length > 1 && (
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
              {p.images.map((im, i) => <button key={im.id} onClick={() => setIdx(i)} className={cn('h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2', i === idx ? 'border-gold' : 'border-transparent')}><img src={fileUrl(im.url)} alt={im.caption} className="h-full w-full object-cover" /></button>)}
            </div>
          )}
        </div>
        <div className="space-y-5">
          <div>
            <div className="flex flex-wrap gap-2"><span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold">{p.category}</span>{p.is_popular && <span className="rounded-full bg-rose px-3 py-1 text-xs font-bold text-white">Populer</span>}</div>
            <h1 className="mt-2 text-3xl font-bold">{p.name}</h1>
            <p className="mt-1 text-2xl font-bold text-gold-light">{rupiah(p.price)}</p>
          </div>
          <p className="text-ivory-soft">{p.description}</p>
          <dl className="grid grid-cols-2 gap-3">{info.map(([k, v]) => <div key={k} className="rounded-2xl bg-panel p-3"><dt className="label !mb-0">{k}</dt><dd className="text-sm font-semibold">{v}</dd></div>)}</dl>
          <div className="card p-5">
            <h2 className="mb-2 text-lg font-bold">Sudah termasuk</h2>
            <ul className="grid gap-1 text-sm sm:grid-cols-2">{p.includes.map((f) => <li key={f}>✔ {f}</li>)}</ul>
            {p.excludes.length > 0 && <><h2 className="mb-2 mt-4 text-lg font-bold">Tidak termasuk</h2><ul className="grid gap-1 text-sm text-ivory-mute sm:grid-cols-2">{p.excludes.map((f) => <li key={f}>✕ {f}</li>)}</ul></>}
          </div>
          <div className="flex gap-3">
            <Link to={`/booking?paket=${p.id}`} className="btn btn-gold flex-1">Sewa Tenda Ini</Link>
            <button onClick={ask} className="btn btn-ghost flex-1">💬 Tanya Admin</button>
          </div>
        </div>
      </div>
      {zoom && main && <Lightbox src={fileUrl(main)} onClose={() => setZoom(false)} />}
    </div>
  );
}