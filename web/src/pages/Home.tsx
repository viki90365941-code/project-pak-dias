import { Link } from 'react-router-dom';
import { PackageCard, PackageSkeletons, ErrorBox, TentArt, Logo, useFetch } from '../ui';
import type { Pkg } from '../types';

const highlights = [
  ['⛺', 'Tenda Berkualitas', 'Rangka kokoh dan terpal bersih untuk segala cuaca.'],
  ['✨', 'Dekorasi Elegan', 'Backdrop, lampu, dan pelaminan yang tertata cantik.'],
  ['🏷️', 'Harga Transparan', 'Semua isi paket jelas, tanpa biaya tersembunyi.'],
  ['🤝', 'Tim Profesional', 'Pasang dan bongkar tepat waktu oleh tim berpengalaman.'],
];

export default function Home() {
  const { data, error, loading, reload } = useFetch<{ packages: Pkg[] }>('/packages');
  const featured = (data?.packages || []).slice(0, 3);
  const from = data?.packages?.length ? Math.min(...data.packages.map((p) => p.price)) : 0;
  return (
    <>
      <section className="relative overflow-hidden border-b border-gold/15 text-ivory">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold/25 blur-3xl" />
        <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-rose/30 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-2 md:py-20">
          <div className="space-y-5">
            <Logo className="h-12" dark />
            <h1 className="text-4xl font-bold leading-tight md:text-5xl">Wujudkan Pernikahan Impianmu <span className="text-gold-light">Bersama Kami</span></h1>
            <p className="text-ivory/80">Sewa tenda pernikahan elegan, modern, dan siap membuat hari spesialmu semakin berkesan.</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/paket" className="btn btn-gold">Lihat Paket Tenda</Link>
              <Link to="/booking" className="btn border border-ivory/30 text-ivory hover:bg-white/10">Pesan Sekarang</Link>
            </div>
            {from > 0 && <p className="text-sm text-ivory/60">Mulai dari <b className="text-gold-light">Rp {from.toLocaleString('id-ID')}</b></p>}
          </div>
          <TentArt className="mx-auto w-full max-w-md drop-shadow-2xl" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {highlights.map(([i, t, d]) => (
            <div key={t} className="card p-5"><div className="text-3xl">{i}</div><h3 className="mt-2 text-base font-bold">{t}</h3><p className="mt-1 text-xs text-ivory-mute">{d}</p></div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-10">
        <div className="mb-5 flex items-end justify-between"><h2 className="text-2xl font-bold">Pilihan Paket</h2><Link to="/paket" className="text-sm font-semibold text-gold-light">Lihat semua →</Link></div>
        {loading ? <PackageSkeletons /> : error ? <ErrorBox message={error} onRetry={reload} /> :
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((p) => <PackageCard key={p.id} p={p} />)}</div>}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-12">
        <div className="rounded-3xl bg-gradient-to-br from-gold to-gold-dark p-8 text-center text-white md:p-12">
          <h2 className="text-2xl font-bold md:text-3xl">Siap Membuat Pernikahanmu Lebih Berkesan?</h2>
          <Link to="/booking" className="btn btn-dark mt-6">Booking Sekarang</Link>
        </div>
      </section>
    </>
  );
}