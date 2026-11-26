import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { api, getToken, setToken } from './api';
import type { User } from './types';

interface AuthCtx {
  user: User | null; loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (b: { name: string; email: string; phone: string; password: string }) => Promise<User>;
  logout: () => void; refresh: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setLoading(false); return; }
    try { setUser((await api<{ user: User }>('GET', '/me')).user); } catch { setUser(null); }
    setLoading(false);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('os:logout', out);
    return () => window.removeEventListener('os:logout', out);
  }, []);

  const finish = (r: { token: string; user: User }) => { setToken(r.token); setUser(r.user); return r.user; };
  const value: AuthCtx = {
    user, loading, refresh,
    login: async (email, password) => finish(await api('POST', '/auth/login', { email, password })),
    register: async (b) => finish(await api('POST', '/auth/register', b)),
    logout: () => { setToken(null); setUser(null); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
