import { useCallback, useEffect, useState, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api, fileUrl } from './api';
import { ORDER_STATUS, PAYMENT_STATUS, type Pkg } from './types';
import { rupiah } from './util';

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Logo brand. Taruh logo asli di web/public/logo.png — otomatis dipakai tanpa diubah. Jika belum ada, tampil logo sementara. */
export function Logo({ className = 'h-10', dark = false }: { className?: string; dark?: boolean }) {
  const [fallback, setFallback] = useState(false);
  if (!fallback) return <img src="/logo.png" alt="Oedien Sovista" className={cn(className, 'w-auto object-contain')} onError={() => setFallback(true)} />;
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 64 64" className="h-full aspect-square"><rect width="64" height="64" rx="16" fill="#0C0A07" /><path d="M32 12 10 44h44L32 12Z" fill="none" stroke="#C9A227" strokeWidth="4" strokeLinejoin="round" /><path d="M32 12v32M22 44c0-8 4-14 10-32 6 18 10 24 10 32" fill="none" stroke="#C9A227" strokeWidth="3" /></svg>
      <span className={cn('font-serif text-lg font-bold leading-none', dark ? 'text-ivory' : 'text-ivory')}>Oedien<br /><span className="text-gold">Sovista</span></span>
    </span>
  );
}

export function TentArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 260" className={className} aria-hidden>
      <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stopColor="#E9D58B" /><stop offset="1" stopColor="#C9A227" /></linearGradient></defs>
      <path d="M20 230h360" stroke="#C9A227" strokeWidth="3" strokeLinecap="round" opacity=".5" />
      <path d="M200 30 60 130h280L200 30Z" fill="url(#g)" opacity=".95" />
      <path d="M60 130v100M340 130v100M130 130v100M270 130v100M200 30v200" stroke="#0C0A07" strokeWidth="5" strokeLinecap="round" />
      <path d="M60 130q35 28 70 0t70 0 70 0 70 0" fill="#F5EFDF" stroke="#0C0A07" strokeWidth="3" />
      {[90, 130, 170, 230, 270, 310].map((x) => <circle key={x} cx={x} cy="165" r="5" fill="#B8325A" />)}
    </svg>
  );
}

export const Spinner = ({ label = 'Memuat…' }: { label?: string }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-ivory-mute">
    <div className="h-9 w-9 animate-spin rounded-full border-4 border-gold/30 border-t-gold" /><span className="text-sm">{label}</span>
  </div>
);
export const Skeleton = ({ className = '' }: { className?: string }) => <div className={cn('animate-pulse rounded-2xl bg-ivory/10', className)} />;

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
      <TentArt className="h-24 opacity-70" />
      <p className="font-serif text-lg font-semibold">{title}</p>
      {hint && <p className="max-w-xs text-sm text-ivory-mute">{hint}</p>}
      {action}
    </div>
  );
}
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto my-8 max-w-md rounded-3xl bg-rose/15 p-6 text-center">
      <p className="text-sm text-rose">{message}</p>
      {onRetry && <button className="btn btn-dark mt-4" onClick={onRetry}>Coba lagi</button>}
    </div>
  );
}

export function useFetch<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!path);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true); setError('');
    try { setData(await api<T>('GET', path)); } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setData };
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div className={cn('pop flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-gold/20 bg-night-soft sm:rounded-3xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-ivory/10 px-5 py-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button aria-label="Tutup" className="rounded-full p-2 hover:bg-ivory/10" onClick={onClose}>✕</button>
        </div>
        <div className="overflow-y-auto p-5" style={{ paddingBottom: 'calc(var(--safe-b) + 20px)' }}>{children}</div>
      </div>
    </div>
  );
}

export function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-3" onClick={onClose}>
      <img src={src} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
      <button className="absolute right-4 rounded-full bg-white/20 px-3 py-2 text-white" style={{ top: 'calc(var(--safe-t) + 12px)' }}>✕</button>
    </div>
  );
}

const tone: Record<string, string> = {
  MENUNGGU_KONFIRMASI: 'bg-amber-400/15 text-amber-300', DIKONFIRMASI: 'bg-sky-400/15 text-sky-300', MENUNGGU_PEMBAYARAN: 'bg-orange-400/15 text-orange-300',
  PEMBAYARAN_DITERIMA: 'bg-emerald-400/15 text-emerald-300', PERSIAPAN: 'bg-indigo-400/15 text-indigo-300', SEDANG_DIPASANG: 'bg-violet-400/15 text-violet-300',
  ACARA_BERLANGSUNG: 'bg-fuchsia-400/15 text-fuchsia-300', SELESAI: 'bg-emerald-400/25 text-emerald-200', DIBATALKAN: 'bg-rose/15 text-rose',
  BELUM_BAYAR: 'bg-ivory/10 text-ivory-soft', MENUNGGU_VERIFIKASI: 'bg-amber-400/15 text-amber-300', DIBAYAR: 'bg-emerald-400/15 text-emerald-300', DITOLAK: 'bg-rose/15 text-rose',
};
export const StatusBadge = ({ status, payment = false }: { status: string; payment?: boolean }) => (
  <span className={cn('inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold', tone[status] || 'bg-ivory/10')}>
    {(payment ? PAYMENT_STATUS : ORDER_STATUS)[status] || status}
  </span>
);

export function PackageCard({ p }: { p: Pkg }) {
  return (
    <article className="card fade-in group overflow-hidden transition hover:-translate-y-1">
      <Link to={`/paket/${p.id}`} className="relative block aspect-[4/3] overflow-hidden bg-gradient-to-br from-gold/20 to-night-soft">
        {p.cover ? <img src={fileUrl(p.cover)} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <div className="flex h-full items-center justify-center"><TentArt className="h-3/4" /></div>}
        <span className="absolute left-3 top-3 rounded-full bg-night/80 px-3 py-1 text-xs font-semibold text-ivory backdrop-blur">{p.category}</span>
        {p.is_popular && <span className="absolute right-3 top-3 rounded-full bg-rose px-3 py-1 text-xs font-bold text-white">Populer</span>}
        <span className="absolute bottom-3 left-3 rounded-full bg-night/85 px-3 py-1 text-xs font-bold text-gold-light backdrop-blur">{rupiah(p.price)}</span>
      </Link>
      <div className="space-y-3 p-5">
        <div>
          <h3 className="text-xl font-bold">{p.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-ivory-mute">{p.description}</p>
        </div>
        <p className="text-xs text-ivory-soft">👥 {p.capacity} tamu · 📐 {p.size || '-'} · ✔ {p.item_count} item</p>
        <div className="flex gap-2">
          <Link to={`/paket/${p.id}`} className="btn btn-ghost flex-1 !px-3">Lihat Detail</Link>
          <Link to={`/booking?paket=${p.id}`} className="btn btn-gold flex-1 !px-3">Sewa Sekarang</Link>
        </div>
      </div>
    </article>
  );
}

export const PackageSkeletons = () => (
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-80" />)}</div>
);
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="block"><span className="label">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-ivory-mute">{hint}</span>}</label>
);