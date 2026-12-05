import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, API_BASE, getToken } from './api';
import { useAuth } from './auth';
import type { Msg, Notif } from './types';

interface LiveCtx {
  socket: Socket | null; unreadChat: number; setUnreadChat: (n: number) => void;
  toast: (msg: string, kind?: 'ok' | 'err') => void; notifUnread: number; refreshNotif: () => void;
}
const Ctx = createContext<LiveCtx>(null as any);
export const useLive = () => useContext(Ctx);

export function LiveProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [unreadChat, setUnreadChat] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: string }[]>([]);
  const idRef = useRef(0);

  const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const refreshNotif = useCallback(() => {
    if (!getToken()) return;
    api<{ unread: number }>('GET', '/notifications').then((r) => setNotifUnread(r.unread)).catch(() => {});
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!user || !token) { setSocket(null); setUnreadChat(0); setNotifUnread(0); return; }
    const s = io(API_BASE || undefined, { auth: { token }, transports: ['websocket', 'polling'] });
    setSocket(s);
    refreshNotif();
    if (user.role === 'CUSTOMER') api<{ unread: number }>('GET', '/chat/unread').then((r) => setUnreadChat(r.unread)).catch(() => {});
    s.on('message:new', (m: Msg) => {
      if (user.role === 'CUSTOMER' && m.from_admin && !location.pathname.startsWith('/chat')) setUnreadChat((n) => n + 1);
    });
    s.on('notification:new', (n: Notif) => { setNotifUnread((x) => x + 1); toast(n.title + ': ' + n.body); });
    return () => { s.close(); };
  }, [user?.id, user?.role, toast, refreshNotif]);

  return (
    <Ctx.Provider value={{ socket, unreadChat, setUnreadChat, toast, notifUnread, refreshNotif }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 p-3" style={{ paddingTop: 'calc(var(--safe-t) + 12px)' }}>
        {toasts.map((t) => (
          <div key={t.id} className={`pop pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm shadow-soft ${t.kind === 'err' ? 'bg-rose text-white' : 'border border-gold/30 bg-panel text-ivory'}`}>{t.msg}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}