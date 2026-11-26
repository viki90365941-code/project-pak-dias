import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import { useLive } from './live';
import { Logo, cn } from './ui';

const items = [
  { to: '/', label: 'Home', icon: '🏠', end: true },
  { to: '/paket', label: 'Paket', icon: '⛺' },
  { to: '/booking', label: 'Booking', icon: '📅' },
  { to: '/chat', label: 'Chat', icon: '💬' },
  { to: '/profil', label: 'Profil', icon: '👤' },
];

export default function Layout() {
  const { user } = useAuth();
  const { unreadChat } = useLive();
  const loc = useLocation();
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-cream/85 backdrop-blur" style={{ paddingTop: 'var(--safe-t)' }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/"><Logo className="h-10" /></Link>
          <nav className="hidden items-center gap-1 md:flex">
            {[...items, { to: '/berita', label: 'Berita', icon: '', end: false }, { to: '/tentang', label: 'Tentang', icon: '', end: false }, { to: '/kontak', label: 'Kontak', icon: '', end: false }].map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn('relative rounded-full px-4 py-2 text-sm font-semibold transition', isActive ? 'bg-ink text-cream' : 'hover:bg-ink/10')}>
                {i.label}
                {i.to === '/chat' && unreadChat > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-rose px-1.5 text-[10px] text-white">{unreadChat}</span>}
              </NavLink>
            ))}
          </nav>
          {user ? <Link to="/profil" className="btn btn-ghost !py-2 !text-xs">{user.name.split(' ')[0]}</Link> : <Link to="/masuk" className="btn btn-dark !py-2 !text-xs">Masuk</Link>}
        </div>
      </header>

      <main key={loc.pathname} className="fade-in flex-1 pb-24 md:pb-0"><Outlet /></main>

      <footer className="hidden bg-ink py-10 text-cream/80 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4">
          <Logo className="h-10" dark />
          <p className="text-sm">© {new Date().getFullYear()} Oedien Sovista · Sewa tenda pernikahan modern & profesional</p>
        </div>
      </footer>
      <footer className="px-4 pb-28 pt-6 text-center text-xs text-ink-mute md:hidden"><Logo className="mx-auto mb-2 h-8" />© {new Date().getFullYear()} Oedien Sovista</footer>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white/95 backdrop-blur md:hidden" style={{ paddingBottom: 'var(--safe-b)' }}>
        <div className="mx-auto grid max-w-md grid-cols-5">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn('relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition', isActive ? 'text-gold-dark' : 'text-ink-mute')}>
              <span className="text-xl leading-none">{i.icon}</span>{i.label}
              {i.to === '/chat' && unreadChat > 0 && <span className="absolute right-[28%] top-1 rounded-full bg-rose px-1.5 text-[10px] text-white">{unreadChat}</span>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
