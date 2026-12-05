import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLive } from '../live';
import { Logo, Spinner, cn } from '../ui';

const menu = [
  { to: '/admin', label: 'Dashboard', icon: '📊', end: true }, { to: '/admin/paket', label: 'Paket', icon: '⛺' },
  { to: '/admin/pesanan', label: 'Pesanan', icon: '📋' }, { to: '/admin/customer', label: 'Customer', icon: '👥' },
  { to: '/admin/pesan', label: 'Pesan', icon: '💬' }, { to: '/admin/pembayaran', label: 'Pembayaran', icon: '💳' },
  { to: '/admin/berita', label: 'Berita', icon: '📰' },
];

export default function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const { socket } = useLive();
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const refresh = useCallback(() => { api<{ stats: { unread_messages: number } }>('GET', '/admin/stats').then((r) => setUnread(r.stats.unread_messages)).catch(() => {}); }, []);
  useEffect(() => { if (user?.role === 'SUPER_ADMIN') refresh(); }, [user, refresh]);
  useEffect(() => {
    if (!socket) return;
    socket.on('message:new', refresh); socket.on('messages:read', refresh);
    return () => { socket.off('message:new', refresh); socket.off('messages:read', refresh); };
  }, [socket, refresh]);

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/masuk?next=/admin" replace />;
  if (user.role !== 'SUPER_ADMIN') return <Navigate to="/" replace />;
  return (
    <div className="flex min-h-[100dvh] flex-col md:flex-row">
      <aside className="border-b border-gold/20 bg-night-soft text-ivory md:sticky md:top-0 md:h-[100dvh] md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-4 py-3 md:block md:py-6" style={{ paddingTop: 'calc(var(--safe-t) + 12px)' }}>
          <Logo className="h-10" dark />
          <button className="text-xs text-ivory/70 underline md:mt-4 md:block" onClick={() => { logout(); nav('/'); }}>Keluar</button>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:px-3">
          {menu.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end} className={({ isActive }) => cn('relative flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition md:rounded-2xl', isActive ? 'bg-gold text-night' : 'hover:bg-ivory/10')}>
              <span>{m.icon}</span>{m.label}
              {m.label === 'Pesan' && unread > 0 && <span className="rounded-full bg-rose px-1.5 text-[10px] text-white">{unread}</span>}
            </NavLink>))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8"><Outlet /></main>
    </div>
  );
}