import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';
import { useAuth } from './auth';
import { useLive } from './live';
import { Logo, cn } from './ui';

const Ic = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const icons: Record<string, ReactNode> = {
  '/': <Ic><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v10h13V10" /></Ic>,
  '/paket': <Ic><path d="M12 3 3 19h18L12 3Z" /><path d="M12 3v16M8 19c0-5 2-9 4-16 2 7 4 11 4 16" /></Ic>,
  '/booking': <Ic><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Ic>,
  '/chat': <Ic><path d="M4 5h16v11H9l-5 4V5Z" /></Ic>,
  '/profil': <Ic><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></Ic>,
};

const items = [
  { to: '/', label: 'Home', end: true },
  { to: '/paket', label: 'Paket' },
  { to: '/booking', label: 'Booking' },
  { to: '/chat', label: 'Chat' },
  { to: '/profil', label: 'Profil' },
];
const desktopItems = [...items, { to: '/berita', label: 'Berita', end: false }, { to: '/tentang', label: 'Tentang', end: false }, { to: '/kontak', label: 'Kontak', end: false }];

export default function Layout() {
  const { user } = useAuth();
  const { unreadChat } = useLive();
  const loc = useLocation();
  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-40 border-b border-gold/20 bg-night/85 backdrop-blur" style={{ paddingTop: 'var(--safe-t)' }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-3">
            <Logo className="h-10" dark />
            <span className="font-serif text-xl font-bold text-ivory">Oedien <span className="text-gold-light">Sovista</span></span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {desktopItems.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cn('relative rounded-full px-4 py-2 text-sm font-semibold transition', isActive ? 'bg-gold text-night' : 'text-ivory hover:bg-ivory/10')}>
                {i.label}
                {i.to === '/chat' && unreadChat > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-rose px-1.5 text-[10px] text-white">{unreadChat}</span>}
              </NavLink>
            ))}
          </nav>
          {user ? <Link to="/profil" className="btn btn-ghost !py-2 !text-xs">{user.name.split(' ')[0]}</Link> : <Link to="/masuk" className="btn btn-dark !py-2 !text-xs">Masuk</Link>}
        </div>
      </header>

      <main key={loc.pathname} className="fade-in flex-1 pb-28 md:pb-0"><Outlet /></main>

      <footer className="hidden border-t border-gold/15 bg-night-soft py-10 text-ivory/80 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4">
          <Logo className="h-10" dark />
          <p className="text-sm">© {new Date().getFullYear()} Oedien Sovista · Sewa tenda pernikahan modern & profesional</p>
        </div>
      </footer>
      <footer className="px-4 pb-28 pt-6 text-center text-xs text-ivory-mute md:hidden"><Logo className="mx-auto mb-2 h-8" dark />© {new Date().getFullYear()} Oedien Sovista</footer>

      <nav className="fixed inset-x-3 bottom-3 z-40 md:hidden" style={{ paddingBottom: 'var(--safe-b)' }}>
        <div className="mx-auto flex max-w-md items-center justify-between rounded-full border border-gold/25 bg-night/90 p-2 shadow-soft backdrop-blur">
          {items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} aria-label={i.label}
              className={({ isActive }) => cn('relative flex items-center gap-2 rounded-full text-ivory transition', isActive ? 'border border-gold/40 bg-night-soft p-1 pr-4' : 'h-11 w-11 justify-center border border-gold/20')}>
              {({ isActive }) => (
                <>
                  <span className={cn('flex items-center justify-center rounded-full', isActive ? 'h-9 w-9 bg-gold text-night' : '')}>{icons[i.to]}</span>
                  {isActive && <span className="text-sm font-semibold">{i.label}</span>}
                  {i.to === '/chat' && unreadChat > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-rose px-1.5 text-[10px] text-white">{unreadChat}</span>}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}