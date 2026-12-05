import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useLive } from '../live';
import ChatThread from '../ChatThread';
import { Empty, ErrorBox, Modal, Spinner, StatusBadge, useFetch, cn } from '../ui';
import { fmtDate, fmtTime, mapsUrl, rupiah, initials } from '../util';
import { ORDER_STATUS, PAYMENT_STATUS, type Order } from '../types';

// ---------- PESANAN ----------
export function AdminOrders() {
  const [status, setStatus] = useState('');
  const { data, error, loading, reload, setData } = useFetch<{ orders: Order[] }>(`/orders${status ? `?status=${status}` : ''}`);
  const [sel, setSel] = useState<Order | null>(null);
  const { socket } = useLive();
  useEffect(() => { if (!socket) return; socket.on('order:new', reload); return () => { socket.off('order:new', reload); }; }, [socket, reload]);
  const update = (o: Order) => { setSel(o); setData((d) => d && { orders: d.orders.map((x) => (x.id === o.id ? o : x)) }); };
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-3xl font-bold">Kelola Pesanan</h1>
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Semua status</option>{Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.orders.length ? <Empty title="Belum ada pesanan" /> :
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs uppercase text-ivory-mute"><tr>{['ID', 'Customer', 'Paket', 'Tanggal Acara', 'Lokasi', 'Total', 'Status', 'Dipesan'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-ivory/10">{data.orders.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-ivory/5" onClick={() => setSel(o)}>
                <td className="px-4 py-3 font-semibold">{o.code}</td><td className="px-4 py-3">{o.customer_name}</td><td className="px-4 py-3">{o.package_name} ×{o.quantity}</td>
                <td className="px-4 py-3">{fmtDate(o.event_date)}</td><td className="max-w-[200px] truncate px-4 py-3">{o.location}</td><td className="px-4 py-3">{rupiah(o.total_price)}</td>
                <td className="px-4 py-3"><StatusBadge status={o.order_status} /></td><td className="px-4 py-3">{fmtDate(o.created_at)}</td></tr>))}</tbody>
          </table></div>}
      {sel && <OrderModal order={sel} onClose={() => setSel(null)} onChange={update} />}
    </div>
  );
}
function OrderModal({ order: o, onClose, onChange }: { order: Order; onClose: () => void; onChange: (o: Order) => void }) {
  const { toast } = useLive();
  const [busy, setBusy] = useState(false);
  const act = async (kind: 'status' | 'payment', value: string) => {
    setBusy(true);
    try { const r = await api<{ order: Order }>('PATCH', `/orders/${o.id}/${kind}`, { status: value }); onChange(r.order); toast('Diperbarui. Customer mendapat notifikasi.'); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  const rows: [string, string][] = [['ID', o.code], ['Customer', `${o.customer_name} (${o.customer_email})`], ['WhatsApp', o.phone], ['Alamat', o.address || '-'], ['Paket', `${o.package_name} × ${o.quantity}`], ['Tanggal', `${fmtDate(o.event_date)} · ${o.event_time}`], ['Jenis acara', o.event_type || '-'], ['Jumlah tamu', String(o.guest_count)], ['Lokasi', o.location], ['Catatan customer', o.notes || '-'], ['Total', rupiah(o.total_price)]];
  return (
    <Modal title={`Pesanan ${o.code}`} onClose={onClose} wide>
      <dl className="space-y-2 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-6"><dt className="text-ivory-mute">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}</dl>
      {o.event_latitude != null && o.event_longitude != null && <a className="btn btn-ghost mt-3 w-full" target="_blank" rel="noreferrer" href={mapsUrl(o.event_latitude, o.event_longitude)}>📍 Lihat titik lokasi</a>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label">Status pesanan</span><select className="input" disabled={busy} value={o.order_status} onChange={(e) => act('status', e.target.value)}>{Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="block"><span className="label">Status pembayaran</span><select className="input" disabled={busy} value={o.payment_status} onChange={(e) => act('payment', e.target.value)}>{Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <div className="mt-4 flex gap-3"><Link className="btn btn-gold flex-1" to={`/admin/pesan?customer=${o.user_id}`}>💬 Chat customer</Link><button className="btn btn-danger" disabled={busy || o.order_status === 'DIBATALKAN'} onClick={() => confirm('Batalkan pesanan ini? Tanggal akan tersedia kembali.') && act('status', 'DIBATALKAN')}>Batalkan</button></div>
    </Modal>
  );
}

// ---------- CUSTOMER ----------
interface Cust { id: number; name: string; email: string; phone: string; is_active: boolean; created_at: string; order_count: number; last_order_at: string | null }
export function AdminCustomers() {
  const { data, error, loading, reload } = useFetch<{ customers: Cust[] }>('/admin/customers');
  const [sel, setSel] = useState<number | null>(null);
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Kelola Customer</h1>
      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.customers.length ? <Empty title="Belum ada customer" /> :
        <div className="card overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-xs uppercase text-ivory-mute"><tr>{['Nama', 'Email', 'WhatsApp', 'Pesanan', 'Pesanan Terakhir', 'Terdaftar', 'Status'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-ivory/10">{data.customers.map((c) => (
            <tr key={c.id} className="cursor-pointer hover:bg-ivory/5" onClick={() => setSel(c.id)}>
              <td className="px-4 py-3 font-semibold">{c.name}</td><td className="px-4 py-3">{c.email}</td><td className="px-4 py-3">{c.phone}</td><td className="px-4 py-3">{c.order_count}</td>
              <td className="px-4 py-3">{c.last_order_at ? fmtDate(c.last_order_at) : '-'}</td><td className="px-4 py-3">{fmtDate(c.created_at)}</td>
              <td className="px-4 py-3"><span className={cn('rounded-full px-3 py-1 text-xs font-semibold', c.is_active ? 'bg-emerald-400/15 text-emerald-300' : 'bg-ivory/10 text-ivory-soft')}>{c.is_active ? 'Aktif' : 'Nonaktif'}</span></td></tr>))}</tbody></table></div>}
      {sel && <CustomerModal id={sel} onClose={() => setSel(null)} onChanged={reload} />}
    </div>
  );
}
function CustomerModal({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const { toast } = useLive();
  const { data, error, loading, reload } = useFetch<{ customer: Cust; orders: Order[] }>(`/admin/customers/${id}`);
  const toggle = async () => {
    if (!data) return;
    try { await api('PATCH', `/admin/customers/${id}`, { is_active: !data.customer.is_active }); toast('Status akun diperbarui.'); reload(); onChanged(); } catch (e: any) { toast(e.message, 'err'); }
  };
  return (
    <Modal title="Detail Customer" onClose={onClose} wide>
      {loading ? <Spinner /> : error || !data ? <ErrorBox message={error} onRetry={reload} /> : <div className="space-y-4">
        <div><p className="text-xl font-bold">{data.customer.name}</p><p className="text-sm text-ivory-mute">{data.customer.email} · {data.customer.phone}</p></div>
        <div className="flex gap-3"><Link className="btn btn-gold flex-1" to={`/admin/pesan?customer=${id}`}>💬 Chat</Link><button className="btn btn-ghost flex-1" onClick={toggle}>{data.customer.is_active ? 'Nonaktifkan akun' : 'Aktifkan akun'}</button></div>
        <h3 className="text-lg font-bold">Riwayat Pesanan</h3>
        {!data.orders.length ? <p className="text-sm text-ivory-mute">Belum ada pesanan.</p> : data.orders.map((o) => <div key={o.id} className="flex items-center justify-between gap-3 rounded-2xl bg-panel p-3 text-sm"><div><p className="font-semibold">{o.code} · {o.package_name}</p><p className="text-xs text-ivory-mute">{fmtDate(o.event_date)} · {rupiah(o.total_price)}</p></div><StatusBadge status={o.order_status} /></div>)}
      </div>}
    </Modal>
  );
}

// ---------- PEMBAYARAN ----------
export function AdminPayments() {
  const { toast } = useLive();
  const { data, error, loading, reload, setData } = useFetch<{ payments: Order[] }>('/admin/payments');
  const change = async (o: Order, status: string) => {
    try { const r = await api<{ order: Order }>('PATCH', `/orders/${o.id}/payment`, { status }); setData((d) => d && { payments: d.payments.map((x) => (x.id === o.id ? r.order : x)) }); toast('Status pembayaran diperbarui.'); } catch (e: any) { toast(e.message, 'err'); }
  };
  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">Pembayaran</h1>
      {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.payments.length ? <Empty title="Belum ada data pembayaran" /> :
        <div className="card overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase text-ivory-mute"><tr>{['Pesanan', 'Customer', 'Nominal', 'Status Pesanan', 'Status Pembayaran'].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-ivory/10">{data.payments.map((o) => (
            <tr key={o.id}><td className="px-4 py-3 font-semibold">{o.code}</td><td className="px-4 py-3">{o.customer_name}</td><td className="px-4 py-3">{rupiah(o.payment_amount ?? o.total_price)}</td>
              <td className="px-4 py-3"><StatusBadge status={o.order_status} /></td>
              <td className="px-4 py-3"><select className="input !w-auto !py-2" value={o.payment_status} onChange={(e) => change(o, e.target.value)}>{Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td></tr>))}</tbody></table></div>}
    </div>
  );
}

// ---------- PESAN MASUK ----------
interface ChatItem { customer_id: number; name: string; phone: string; online: boolean; last_seen: string | null; last_message: string; last_at: string; unread: number; latest_order: { id: number; code: string; package_name: string; order_status: string; event_date: string } | null }

export function AdminMessages() {
  const { socket } = useLive();
  const [sp, setSp] = useSearchParams();
  const sel = Number(sp.get('customer')) || null;
  const { data, error, loading, reload } = useFetch<{ chats: ChatItem[] }>('/admin/chats');
  const [online, setOnline] = useState<Record<number, boolean>>({});
  const [typing, setTyping] = useState(false);
  const [extra, setExtra] = useState<{ name: string } | null>(null);
  const refresh = useCallback(() => { reload(); }, [reload]);

  useEffect(() => {
    if (!socket) return;
    const p = (e: { user_id: number; role: string; online: boolean }) => e.role === 'CUSTOMER' && setOnline((o) => ({ ...o, [e.user_id]: e.online }));
    socket.on('message:new', refresh); socket.on('messages:read', refresh); socket.on('presence', p);
    return () => { socket.off('message:new', refresh); socket.off('messages:read', refresh); socket.off('presence', p); };
  }, [socket, refresh]);
  const current = data?.chats.find((c) => c.customer_id === sel);
  useEffect(() => { setTyping(false); setExtra(null); if (sel && data && !current) api<{ customer: { name: string } }>('GET', `/admin/customers/${sel}`).then((r) => setExtra(r.customer)).catch(() => {}); }, [sel, data, current]);
  const isOnline = (c: ChatItem) => online[c.customer_id] ?? c.online;
  const name = current?.name || extra?.name || 'Customer';
  const onTyping = useCallback((b: boolean) => setTyping(b), []);

  return (
    <div className="space-y-4">
      <h1 className={cn('text-3xl font-bold', !!sel && 'hidden md:block')}>Pesan Masuk</h1>
      <div className="card grid h-[calc(100dvh-220px)] min-h-[420px] overflow-hidden md:h-[calc(100dvh-150px)] md:grid-cols-[320px_1fr]">
        <div className={cn('overflow-y-auto border-ivory/10 md:border-r', !!sel && 'hidden md:block')}>
          {loading ? <Spinner /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.chats.length ? <Empty title="Belum ada percakapan" hint="Pesan dari customer akan muncul di sini." /> :
            data.chats.map((c) => (
              <button key={c.customer_id} onClick={() => setSp({ customer: String(c.customer_id) })} className={cn('flex w-full items-center gap-3 border-b border-ivory/5 px-4 py-3 text-left hover:bg-ivory/5', sel === c.customer_id && 'bg-gold-soft')}>
                <div className="relative"><div className="flex h-11 w-11 items-center justify-center rounded-full bg-night-soft text-sm font-bold text-gold-light">{initials(c.name)}</div><span className={cn('absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-panel', isOnline(c) ? 'bg-emerald-500' : 'bg-ivory/30')} /></div>
                <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><p className="truncate font-bold">{c.name}</p><span className="shrink-0 text-[10px] text-ivory-mute">{fmtTime(c.last_at)}</span></div>
                  <div className="flex items-center justify-between gap-2"><p className="truncate text-xs text-ivory-mute">{c.last_message}</p>{c.unread > 0 && <span className="rounded-full bg-rose px-2 text-[10px] font-bold text-white">{c.unread}</span>}</div>
                  {c.latest_order && <p className="truncate text-[10px] font-semibold text-gold-light">Booking {c.latest_order.code}</p>}</div>
              </button>))}
        </div>
        <div className={cn('flex min-h-0 flex-col bg-cream', !sel && 'hidden md:flex')}>
          {!sel ? <Empty title="Pilih percakapan" hint="Pilih customer di sebelah kiri untuk membalas." /> : <>
            <div className="flex items-center gap-3 border-b border-ivory/10 bg-panel px-4 py-3">
              <button className="rounded-full p-2 hover:bg-ivory/5 md:hidden" onClick={() => setSp({})}>←</button>
              <div className="min-w-0 flex-1"><p className="truncate font-bold">{name}</p>
                <p className="text-xs text-ivory-mute">{typing ? <span className="dots font-semibold text-gold-light">sedang mengetik<span>.</span><span>.</span><span>.</span></span> : current ? (isOnline(current) ? '● Online' : current.last_seen ? `Terakhir online ${fmtDate(current.last_seen)} ${fmtTime(current.last_seen)}` : 'Offline') : ''}</p></div>
              {current?.latest_order && <Link className="shrink-0 rounded-full bg-gold-soft px-3 py-1 text-xs font-bold text-gold-light" to="/admin/pesanan" title={current.latest_order.package_name}>{current.latest_order.code}</Link>}
            </div>
            <ChatThread key={sel} mode="admin" customerId={sel} onTyping={onTyping} onActivity={refresh} />
          </>}
        </div>
      </div>
    </div>
  );
}