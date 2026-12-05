import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLive } from '../live';
import ChatThread from '../ChatThread';
import { Logo, StatusBadge } from '../ui';
import { fmtDate, fmtTime } from '../util';
import type { Order, Pkg } from '../types';

export default function Chat() {
  const { user } = useAuth();
  const { socket } = useLive();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const orderId = Number(sp.get('order')) || null;
  const paketId = Number(sp.get('paket')) || null;
  const [admin, setAdmin] = useState<{ name: string; online: boolean; last_seen: string | null } | null>(null);
  const [typing, setTyping] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [draft, setDraft] = useState<string | null>(paketId ? null : '');

  useEffect(() => { if (user) api('GET', '/chat/admin-status').then(setAdmin).catch(() => {}); }, [user]);
  useEffect(() => { if (user && orderId) api<{ order: Order }>('GET', `/orders/${orderId}`).then((r) => setOrder(r.order)).catch(() => {}); }, [user, orderId]);
  useEffect(() => { if (user && paketId) api<{ package: Pkg }>('GET', `/packages/${paketId}`).then((r) => setDraft(`Halo admin, saya ingin bertanya tentang paket ${r.package.name}.`)).catch(() => setDraft('')); }, [user, paketId]);
  useEffect(() => {
    if (!socket) return;
    const p = (e: { role: string; online: boolean; last_seen: string | null }) => e.role === 'SUPER_ADMIN' && setAdmin((a) => (a ? { ...a, online: e.online, last_seen: e.last_seen } : a));
    socket.on('presence', p);
    return () => { socket.off('presence', p); };
  }, [socket]);
  const onTyping = useCallback((b: boolean) => setTyping(b), []);

  if (!user) return (
    <div className="mx-auto max-w-md px-4 py-14 text-center"><Logo className="mx-auto h-14" />
      <h1 className="mt-4 text-2xl font-bold">Chat dengan Admin</h1><p className="mt-1 text-ivory-mute">Masuk untuk memulai percakapan langsung dengan admin.</p>
      <Link to={`/masuk?next=${encodeURIComponent('/chat')}`} className="btn btn-gold mt-5">Masuk / Daftar</Link></div>
  );
  const status = typing ? null : admin?.online ? 'Online' : admin?.last_seen ? `Terakhir online ${fmtDate(admin.last_seen)} ${fmtTime(admin.last_seen)}` : 'Offline';
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-cream md:static md:z-auto md:mx-auto md:h-[calc(100dvh-72px)] md:max-w-3xl md:border-x md:border-ivory/10">
      <header className="flex items-center gap-3 border-b border-gold/15 bg-night-soft px-3 py-3 text-ivory" style={{ paddingTop: 'calc(var(--safe-t) + 12px)' }}>
        <button aria-label="Kembali" className="rounded-full p-2 text-lg hover:bg-white/10" onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}>←</button>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gold font-bold text-white">A</div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{admin?.name || 'Admin Oedien Sovista'}</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-ivory/70">
            {typing ? <span className="dots font-semibold text-gold-light">sedang mengetik<span>.</span><span>.</span><span>.</span></span> : <><span className={`h-2 w-2 rounded-full ${admin?.online ? 'bg-emerald-400' : 'bg-stone-400'}`} />{status}</>}
          </p>
        </div>
      </header>
      {order && (
        <div className="flex items-center gap-3 border-b border-ivory/10 bg-gold/15 px-4 py-2 text-xs">
          <div className="min-w-0 flex-1"><p className="truncate font-bold">Booking {order.code} · {order.package_name}</p><p className="truncate text-ivory-soft">{fmtDate(order.event_date)} · {order.location}</p></div>
          <StatusBadge status={order.order_status} />
          <Link to={`/pesanan/${order.id}`} className="shrink-0 font-bold text-gold-light underline">Lihat Detail Pesanan</Link>
        </div>)}
      {draft !== null && <ChatThread key={user.id} mode="customer" orderId={orderId} initialText={draft} onTyping={onTyping} />}
    </div>
  );
}