import { Link, useParams } from 'react-router-dom';
import { Empty, ErrorBox, Spinner, StatusBadge, useFetch } from '../ui';
import { fmtDate, mapsUrl, rupiah } from '../util';
import type { Order } from '../types';

export function Orders() {
  const { data, error, loading, reload } = useFetch<{ orders: Order[] }>('/orders');
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold">Pesanan Saya</h1>
      <div className="mt-5 space-y-4">
        {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.orders.length ?
          <Empty title="Belum ada pesanan" hint="Pesanan yang kamu buat akan muncul di sini." action={<Link to="/paket" className="btn btn-gold mt-3">Lihat Paket</Link>} /> :
          data.orders.map((o) => (
            <Link key={o.id} to={`/pesanan/${o.id}`} className="card fade-in block space-y-2 p-5 transition hover:-translate-y-0.5">
              <div className="flex items-start justify-between gap-3"><div><p className="text-xs text-ivory-mute">{o.code}</p><h2 className="text-lg font-bold">{o.package_name}</h2></div><StatusBadge status={o.order_status} /></div>
              <p className="text-sm text-ivory-soft">📅 {fmtDate(o.event_date)} · 📍 {o.location}</p>
              <div className="flex items-center justify-between"><b className="text-gold-light">{rupiah(o.total_price)}</b><StatusBadge status={o.payment_status} payment /></div>
            </Link>))}
      </div>
    </div>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch<{ order: Order }>(`/orders/${id}`);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} onRetry={reload} />;
  const o = data.order;
  const rows: [string, string][] = [['Nomor pesanan', o.code], ['Paket', `${o.package_name} × ${o.quantity}`], ['Tanggal acara', fmtDate(o.event_date)], ['Jam', o.event_time], ['Jenis acara', o.event_type || '-'],
    ['Jumlah tamu', `${o.guest_count} orang`], ['Lokasi', o.location], ['Atas nama', o.customer_name], ['WhatsApp', o.phone], ['Catatan', o.notes || '-']];
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-8">
      <Link to="/pesanan" className="text-sm font-semibold text-gold-light">← Pesanan saya</Link>
      <div className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Detail Pesanan</h1><StatusBadge status={o.order_status} /></div>
        <dl className="space-y-3 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6"><dt className="text-ivory-mute">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
        {o.event_latitude != null && o.event_longitude != null && <a className="btn btn-ghost w-full" target="_blank" rel="noreferrer" href={mapsUrl(o.event_latitude, o.event_longitude)}>📍 Lihat titik lokasi</a>}
        <div className="flex items-center justify-between border-t border-ivory/10 pt-4"><div><p className="text-xs text-ivory-mute">Total</p><p className="text-2xl font-bold text-gold-light">{rupiah(o.total_price)}</p></div><div className="text-right"><p className="mb-1 text-xs text-ivory-mute">Pembayaran</p><StatusBadge status={o.payment_status} payment /></div></div>
      </div>
      <Link to={`/chat?order=${o.id}`} className="btn btn-gold w-full">💬 Chat dengan Admin tentang pesanan ini</Link>
    </div>
  );
}