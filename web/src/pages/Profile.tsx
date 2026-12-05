import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLive } from '../live';
import { Empty, Field, Spinner, useFetch } from '../ui';
import { fmtDate, fmtTime } from '../util';
import type { Notif } from '../types';

export default function Profile() {
  const { user, logout, refresh } = useAuth();
  const { toast, refreshNotif, notifUnread } = useLive();
  const nav = useNavigate();
  const notifs = useFetch<{ notifications: Notif[]; unread: number }>('/notifications');
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (notifUnread > 0) notifs.reload(); /* eslint-disable-next-line */ }, [notifUnread]);

  if (!user) return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <Empty title="Masuk untuk melanjutkan" hint="Login untuk melihat pesanan, chat dengan admin, dan notifikasi." action={<div className="mt-3 flex gap-2"><Link to="/masuk" className="btn btn-gold">Masuk</Link><Link to="/masuk?mode=daftar" className="btn btn-ghost">Daftar</Link></div>} />
      <MenuLinks />
    </div>
  );
  const save = async () => {
    setBusy(true);
    try { await api('PUT', '/me', { name, phone }); await refresh(); toast('Profil diperbarui.'); } catch (e: any) { toast(e.message, 'err'); } finally { setBusy(false); }
  };
  const readAll = async () => { await api('POST', '/notifications/read'); notifs.reload(); refreshNotif(); };
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="card flex items-center gap-4 p-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gold text-xl font-bold text-night">{user.name[0]}</div>
        <div className="min-w-0"><p className="truncate text-lg font-bold">{user.name}</p><p className="truncate text-sm text-ivory-mute">{user.email}</p></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/pesanan" className="card p-5 font-semibold hover:ring-2 hover:ring-gold">📋 Pesanan Saya</Link>
        <Link to="/chat" className="card p-5 font-semibold hover:ring-2 hover:ring-gold">💬 Chat dengan Admin</Link>
      </div>
      <MenuLinks />
      <div className="card space-y-4 p-5">
        <h2 className="text-lg font-bold">Data Akun</h2>
        <Field label="Nama"><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Nomor WhatsApp"><input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <button className="btn btn-dark" disabled={busy} onClick={save}>Simpan</button>
      </div>
      <div className="card p-5">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Notifikasi</h2>{notifUnread > 0 && <button className="text-sm font-semibold text-gold-light" onClick={readAll}>Tandai dibaca</button>}</div>
        {notifs.loading ? <Spinner /> : !notifs.data?.notifications.length ? <Empty title="Belum ada notifikasi" /> :
          <ul className="divide-y divide-ivory/10">{notifs.data.notifications.map((n) => (
            <li key={n.id} className="flex gap-3 py-3">{!n.is_read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rose" />}
              <div><p className="text-sm font-semibold">{n.title}</p><p className="text-sm text-ivory-soft">{n.body}</p><p className="mt-0.5 text-xs text-ivory-mute">{fmtDate(n.created_at)} · {fmtTime(n.created_at)}</p></div></li>))}</ul>}
      </div>
      <button className="btn btn-ghost w-full" onClick={() => { logout(); nav('/'); }}>Keluar</button>
    </div>
  );
}

function MenuLinks() {
  return (
    <div className="mt-4 grid grid-cols-3 gap-3 text-center text-sm font-semibold">
      {[['/berita', '📰 Berita'], ['/tentang', 'ℹ️ Tentang'], ['/kontak', '☎️ Kontak']].map(([to, l]) => <Link key={to} to={to} className="card p-4 hover:ring-2 hover:ring-gold">{l}</Link>)}
    </div>
  );
}