import { Link, useParams } from 'react-router-dom';
import { ErrorBox, Spinner, StatusBadge, useFetch } from '../ui';
import { fmtDate, rupiah } from '../util';
import type { Order } from '../types';

export default function BookingSuccess() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch<{ order: Order }>(`/orders/${id}`);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error} onRetry={reload} />;
  const o = data.order;
  return (
    <div className="mx-auto max-w-md px-4 py-10 text-center">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/15 text-4xl text-emerald-300">✔</div>
      <h1 className="mt-4 text-3xl font-bold">Pesanan Terkirim!</h1>
      <p className="mt-1 text-ivory-mute">Terima kasih, admin akan segera mengonfirmasi pesananmu.</p>
      <div className="card mt-6 space-y-3 p-5 text-left text-sm">
        <div className="flex justify-between"><span className="text-ivory-mute">ID Booking</span><b>{o.code}</b></div>
        <div className="flex justify-between"><span className="text-ivory-mute">Paket</span><b>{o.package_name} × {o.quantity}</b></div>
        <div className="flex justify-between"><span className="text-ivory-mute">Tanggal</span><b>{fmtDate(o.event_date)}</b></div>
        <div className="flex justify-between"><span className="text-ivory-mute">Total</span><b>{rupiah(o.total_price)}</b></div>
        <div className="flex justify-between"><span className="text-ivory-mute">Status</span><StatusBadge status={o.order_status} /></div>
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <Link to={`/chat?order=${o.id}`} className="btn btn-gold">💬 Chat dengan Admin</Link>
        <Link to={`/pesanan/${o.id}`} className="btn btn-ghost">Lihat Detail Pesanan</Link>
      </div>
    </div>
  );
}