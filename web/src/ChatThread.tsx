import { useCallback, useEffect, useRef, useState } from 'react';
import { api, fileUrl } from './api';
import { useLive } from './live';
import { Lightbox, Modal, Spinner, ErrorBox, cn } from './ui';
import { compressImage, dayLabel, fmtTime, mapsUrl } from './util';
import type { Msg } from './types';

interface Props { mode: 'customer' | 'admin'; customerId?: number; orderId?: number | null; initialText?: string; onTyping?: (b: boolean) => void; onActivity?: () => void }

export default function ChatThread({ mode, customerId, orderId, initialText = '', onTyping, onActivity }: Props) {
  const { socket, toast, setUnreadChat } = useLive();
  const base = mode === 'admin' ? `/admin/chats/${customerId}` : '/chat';
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [text, setText] = useState(initialText);
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState('');
  const [locOpen, setLocOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const lastTyping = useRef(0);
  const typingTimer = useRef<number>();
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const msgsRef = useRef<Msg[]>([]);
  msgsRef.current = msgs;

  const merge = useCallback((incoming: Msg[]) => {
    setMsgs((cur) => {
      const map = new Map(cur.filter((m) => !m.pending || m.id < 0).map((m) => [m.id, m]));
      incoming.forEach((m) => map.set(m.id, m));
      return Array.from(map.values()).sort((a, b) => (a.id < 0 || b.id < 0 ? (a.id < 0 ? 1 : -1) : a.id - b.id));
    });
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setError(''); }
    try {
      const r = await api<{ messages: Msg[] }>('GET', base);
      setMsgs(r.messages);
      if (mode === 'customer') setUnreadChat(0);
      onActivity?.();
    } catch (e: any) { if (!silent) setError(e.message); } finally { setLoading(false); }
  }, [base, mode, setUnreadChat, onActivity]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (m: Msg) => {
      if (mode === 'admin' && m.customer_id !== customerId) return;
      const incoming = mode === 'admin' ? !m.from_admin : m.from_admin;
      merge([m]);
      if (incoming && document.visibilityState === 'visible') api('GET', `${base}?after=${m.id}`).then(() => { if (mode === 'customer') setUnreadChat(0); onActivity?.(); }).catch(() => {});
    };
    const onRead = (p: { customer_id: number; ids: number[] }) => {
      if (mode === 'admin' && p.customer_id !== customerId) return;
      setMsgs((cur) => cur.map((m) => (p.ids.includes(m.id) ? { ...m, is_read: true } : m)));
    };
    const onType = (p: { customer_id?: number; from_admin?: boolean }) => {
      if (mode === 'admin' && p.customer_id !== customerId) return;
      onTyping?.(true);
      window.clearTimeout(typingTimer.current);
      typingTimer.current = window.setTimeout(() => onTyping?.(false), 3000);
    };
    const onReconnect = () => load(true);
    socket.on('message:new', onNew); socket.on('messages:read', onRead); socket.on('typing', onType); socket.io.on('reconnect', onReconnect);
    return () => { socket.off('message:new', onNew); socket.off('messages:read', onRead); socket.off('typing', onType); socket.io.off('reconnect', onReconnect); window.clearTimeout(typingTimer.current); };
  }, [socket, mode, customerId, base, merge, load, onTyping, onActivity, setUnreadChat]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs.length, loading]);

  const emitTyping = () => {
    const now = Date.now();
    if (now - lastTyping.current < 2000) return;
    lastTyping.current = now;
    socket?.emit('typing', mode === 'admin' ? { customer_id: customerId } : {});
  };

  const post = async (build: () => any, optimistic: Partial<Msg>): Promise<boolean> => {
    const tempId = -Date.now();
    const temp: Msg = { id: tempId, customer_id: customerId || 0, sender_id: 0, order_id: orderId || null, from_admin: mode === 'admin', sender_name: '', message_type: 'TEXT', body: '', image_url: null, latitude: null, longitude: null, is_read: false, created_at: new Date().toISOString(), pending: true, ...optimistic };
    setMsgs((c) => [...c, temp]);
    try {
      const r = await api<{ message: Msg }>('POST', base, build());
      setMsgs((c) => { const rest = c.filter((m) => m.id !== tempId && m.id !== r.message.id); return [...rest, r.message].sort((a, b) => (a.id < 0 || b.id < 0 ? (a.id < 0 ? 1 : -1) : a.id - b.id)); });
      return true;
    } catch (e: any) {
      setMsgs((c) => c.filter((m) => m.id !== tempId));
      toast(e.message || 'Pesan gagal terkirim. Silakan coba lagi.', 'err');
      return false;
    }
  };

  const sendText = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setText(''); setSending(true);
    const ok = await post(() => ({ body, ...(orderId ? { order_id: orderId } : {}) }), { body });
    if (!ok) setText(body);
    setSending(false);
  };
  const sendImage = async (file?: File | null) => {
    setMenu(false);
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Pilih file foto (JPG, PNG, atau WebP).', 'err'); return; }
    const small = await compressImage(file);
    if (small.size > 5 * 1024 * 1024) { toast('Ukuran foto maksimal 5 MB.', 'err'); return; }
    const preview = URL.createObjectURL(small);
    await post(() => { const f = new FormData(); f.append('image', small); if (orderId) f.append('order_id', String(orderId)); return f; }, { message_type: 'IMAGE', image_url: preview });
  };
  const sendLocation = async (lat: number, lon: number, label: string) => {
    setLocOpen(false);
    await post(() => ({ message_type: 'LOCATION', latitude: lat, longitude: lon, body: label, ...(orderId ? { order_id: orderId } : {}) }), { message_type: 'LOCATION', latitude: lat, longitude: lon, body: label });
  };
  const sendAddress = async (addr: string) => {
    setLocOpen(false);
    await post(() => ({ body: `📍 Alamat: ${addr}`, ...(orderId ? { order_id: orderId } : {}) }), { body: `📍 Alamat: ${addr}` });
  };

  if (loading) return <div className="flex-1"><Spinner label="Memuat percakapan…" /></div>;
  if (error) return <div className="flex-1"><ErrorBox message={error} onRetry={() => load()} /></div>;

  let lastDay = '';
  return (
    <>
      <div className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4" onClick={() => setMenu(false)}>
        {msgs.length === 0 && <p className="mx-auto mt-10 max-w-xs rounded-2xl bg-panel p-4 text-center text-sm text-ivory-mute shadow-soft">Belum ada percakapan. Tulis pesan pertama Anda 👋</p>}
        {msgs.map((m) => {
          const mine = mode === 'admin' ? m.from_admin : !m.from_admin;
          const day = dayLabel(m.created_at);
          const showDay = day !== lastDay; lastDay = day;
          return (
            <div key={m.id}>
              {showDay && <div className="my-3 text-center"><span className="rounded-full bg-ivory/10 px-3 py-1 text-[11px] font-semibold text-ivory-soft">{day}</span></div>}
              <div className={cn('flex pop', mine ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[82%] overflow-hidden rounded-2xl text-sm shadow-sm', mine ? 'rounded-br-md bg-gradient-to-br from-gold to-gold-dark text-white' : 'rounded-bl-md bg-panel', m.pending && 'opacity-70')}>
                  {m.message_type === 'IMAGE' && m.image_url && <button className="block" onClick={() => setZoom(fileUrl(m.image_url))}><img src={fileUrl(m.image_url)} alt="Foto" loading="lazy" className="max-h-72 w-full object-cover" /></button>}
                  {m.message_type === 'LOCATION' && m.latitude != null && m.longitude != null && (
                    <div className="space-y-2 p-3"><div className="flex items-center gap-2 font-bold">📍 Lokasi</div>
                      <p className={cn('text-xs', mine ? 'text-white/90' : 'text-ivory-mute')}>{m.body || 'Lokasi dibagikan'}</p>
                      <a href={mapsUrl(m.latitude, m.longitude)} target="_blank" rel="noreferrer" className={cn('block rounded-full px-4 py-2 text-center text-xs font-bold', mine ? 'bg-night/70 text-gold-light' : 'bg-gold text-night')}>Lihat Lokasi</a></div>)}
                  {m.message_type !== 'LOCATION' && m.body && <p className="whitespace-pre-wrap break-words px-3 pb-1 pt-2">{m.body}</p>}
                  <div className={cn('flex items-center justify-end gap-1 px-3 pb-1.5 pt-0.5 text-[10px]', mine ? 'text-white/80' : 'text-ivory-mute')}>
                    {fmtTime(m.created_at)}{mine && <span className={m.is_read ? 'font-bold text-white' : ''}>{m.pending ? '…' : m.is_read ? '✓✓' : '✓'}</span>}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="relative border-t border-ivory/10 bg-panel/95 px-3 pt-2 backdrop-blur" style={{ paddingBottom: 'calc(var(--safe-b) + 8px)' }}>
        {menu && (
          <div className="pop absolute bottom-full left-3 mb-2 w-48 overflow-hidden rounded-2xl bg-panel shadow-soft">
            {[['🖼️', 'Galeri', () => galleryRef.current?.click()], ['📷', 'Kamera', () => cameraRef.current?.click()], ['📍', 'Lokasi', () => { setMenu(false); setLocOpen(true); }]].map(([i, l, fn]: any) => (
              <button key={l} className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold hover:bg-cream" onClick={fn}>{i} {l}</button>))}
          </div>)}
        <input ref={galleryRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { sendImage(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { sendImage(e.target.files?.[0]); e.target.value = ''; }} />
        <div className="flex items-end gap-2">
          <button aria-label="Lampiran" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cream text-xl font-bold transition active:scale-90" onClick={() => setMenu((v) => !v)}>＋</button>
          <textarea rows={1} value={text} placeholder="Tulis pesan…" maxLength={2000}
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-3xl border border-ivory/15 bg-panel px-4 py-3 text-sm outline-none focus:border-gold"
            onChange={(e) => { setText(e.target.value); emitTyping(); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 768px)').matches) { e.preventDefault(); sendText(); } }} />
          <button aria-label="Kirim" disabled={!text.trim() || sending} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold to-gold-dark text-white transition active:scale-90 disabled:opacity-40" onClick={sendText}>➤</button>
        </div>
      </div>
      {zoom && <Lightbox src={zoom} onClose={() => setZoom('')} />}
      {locOpen && <LocationModal onClose={() => setLocOpen(false)} onSend={sendLocation} onAddress={sendAddress} />}
    </>
  );
}

function LocationModal({ onClose, onSend, onAddress }: { onClose: () => void; onSend: (lat: number, lon: number, label: string) => void; onAddress: (a: string) => void }) {
  const [state, setState] = useState<'ask' | 'loading' | 'ready' | 'denied'>('ask');
  const [pos, setPos] = useState<{ lat: number; lon: number } | null>(null);
  const [label, setLabel] = useState('Lokasi Acara');
  const [addr, setAddr] = useState('');
  const request = () => {
    if (!navigator.geolocation) { setState('denied'); return; }
    setState('loading');
    navigator.geolocation.getCurrentPosition((p) => { setPos({ lat: p.coords.latitude, lon: p.coords.longitude }); setState('ready'); }, () => setState('denied'), { enableHighAccuracy: true, timeout: 12000 });
  };
  return (
    <Modal title="Kirim Lokasi" onClose={onClose}>
      {state === 'ask' && <div className="space-y-4 text-center"><p className="text-sm text-ivory-soft">Aplikasi akan meminta izin lokasi hanya untuk mengirim titik lokasi Anda ke chat. Anda juga bisa mengetik alamat secara manual.</p>
        <button className="btn btn-gold w-full" onClick={request}>📍 Gunakan lokasi saya</button><button className="btn btn-ghost w-full" onClick={() => setState('denied')}>Ketik alamat manual</button></div>}
      {state === 'loading' && <Spinner label="Mencari lokasi Anda…" />}
      {state === 'ready' && pos && <div className="space-y-4">
        <iframe title="Pratinjau lokasi" className="h-52 w-full rounded-2xl border-0" loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${pos.lon - 0.005},${pos.lat - 0.005},${pos.lon + 0.005},${pos.lat + 0.005}&layer=mapnik&marker=${pos.lat},${pos.lon}`} />
        <input className="input" value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} aria-label="Keterangan lokasi" />
        <button className="btn btn-gold w-full" onClick={() => onSend(pos.lat, pos.lon, label.trim() || 'Lokasi')}>Kirim Lokasi</button></div>}
      {state === 'denied' && <div className="space-y-4"><p className="rounded-2xl bg-gold/15 p-3 text-sm">Lokasi otomatis tidak tersedia. Ketik alamat lokasi secara manual.</p>
        <textarea className="input" rows={3} value={addr} onChange={(e) => setAddr(e.target.value)} placeholder="Alamat lengkap lokasi acara" />
        <button className="btn btn-gold w-full" disabled={addr.trim().length < 5} onClick={() => onAddress(addr.trim())}>Kirim Alamat</button></div>}
    </Modal>
  );
}