import { useState } from 'react';
import { PackageCard, PackageSkeletons, ErrorBox, Empty, cn, useFetch } from '../ui';
import type { Pkg } from '../types';

export default function Packages() {
  const { data, error, loading, reload } = useFetch<{ packages: Pkg[] }>('/packages');
  const [cat, setCat] = useState('Semua');
  const list = data?.packages || [];
  const cats = ['Semua', ...Array.from(new Set(list.map((p) => p.category)))];
  const shown = cat === 'Semua' ? list : list.filter((p) => p.category === cat);
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold">Pilihan Paket Tenda</h1>
      <p className="mt-1 text-ink-mute">Pilih paket yang paling pas untuk hari spesialmu.</p>
      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4">
        {cats.map((c) => <button key={c} onClick={() => setCat(c)} className={cn('whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition', cat === c ? 'bg-ink text-cream' : 'bg-white hover:bg-gold-soft')}>{c}</button>)}
      </div>
      <div className="mt-6">
        {loading ? <PackageSkeletons /> : error ? <ErrorBox message={error} onRetry={reload} /> : shown.length === 0 ? <Empty title="Belum ada paket" hint="Paket akan tampil di sini setelah admin menambahkannya." /> :
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{shown.map((p) => <PackageCard key={p.id} p={p} />)}</div>}
      </div>
    </div>
  );
}
