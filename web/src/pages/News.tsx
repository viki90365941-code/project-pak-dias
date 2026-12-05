import { Link, useParams } from 'react-router-dom';
import { fileUrl } from '../api';
import { Empty, ErrorBox, Spinner, TentArt, useFetch } from '../ui';
import { fmtDate } from '../util';
import type { News } from '../types';

export function NewsList() {
  const { data, error, loading, reload } = useFetch<{ news: News[] }>('/news');
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold">Berita & Info</h1>
      <p className="text-ivory-mute">Promo, tips pernikahan, dan kabar terbaru dari kami.</p>
      <div className="mt-6">
        {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.news.length ? <Empty title="Belum ada berita" /> :
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.news.map((n) => (
            <Link key={n.id} to={`/berita/${n.slug}`} className="card fade-in group overflow-hidden transition hover:-translate-y-1">
              <div className="aspect-video overflow-hidden bg-gradient-to-br from-gold/20 to-night-soft">{n.thumbnail ? <img loading="lazy" src={fileUrl(n.thumbnail)} alt="" className="h-full w-full object-cover transition group-hover:scale-105" /> : <div className="flex h-full items-center justify-center"><TentArt className="h-3/4" /></div>}</div>
              <div className="space-y-2 p-5"><p className="text-xs text-ivory-mute">{fmtDate(n.published_at)}</p><h2 className="text-lg font-bold">{n.title}</h2><p className="line-clamp-3 text-sm text-ivory-soft">{n.summary}</p><span className="text-sm font-semibold text-gold-light">Baca Selengkapnya →</span></div>
            </Link>))}</div>}
      </div>
    </div>
  );
}

export function NewsDetail() {
  const { slug } = useParams();
  const { data, error, loading, reload } = useFetch<{ news: News }>(`/news/${slug}`);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} onRetry={reload} />;
  const n = data.news;
  return (
    <article className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <Link to="/berita" className="text-sm font-semibold text-gold-light">← Semua berita</Link>
      {n.thumbnail && <img src={fileUrl(n.thumbnail)} alt="" className="w-full rounded-3xl object-cover" />}
      <p className="text-xs text-ivory-mute">{fmtDate(n.published_at)}</p>
      <h1 className="text-3xl font-bold">{n.title}</h1>
      {/* Isi berita sengaja ditampilkan sebagai teks biasa (bukan HTML) agar aman dari XSS. */}
      <div className="whitespace-pre-line leading-relaxed text-ivory-soft">{n.content}</div>
    </article>
  );
}