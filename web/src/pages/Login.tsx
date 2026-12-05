import { useState, FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth';
import { Field, Logo } from '../ui';

export default function Login() {
  const { user, login, register } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [mode, setMode] = useState<'masuk' | 'daftar'>(sp.get('mode') === 'daftar' ? 'daftar' : 'masuk');
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const next = sp.get('next') || '/';
  if (user) return <Navigate to={user.role === 'SUPER_ADMIN' ? '/admin' : next} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const u = mode === 'masuk' ? await login(f.email, f.password) : await register(f);
      nav(u.role === 'SUPER_ADMIN' ? '/admin' : next, { replace: true });
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const set = (k: keyof typeof f) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-night bg-[radial-gradient(circle_at_top,rgba(201,162,39,.25),transparent_60%)] p-4">
      <form onSubmit={submit} className="card pop w-full max-w-md space-y-4 p-6">
        <div className="flex justify-center"><Logo className="h-14" /></div>
        <div className="grid grid-cols-2 rounded-full bg-cream p-1">
          {(['masuk', 'daftar'] as const).map((m) => <button type="button" key={m} onClick={() => { setMode(m); setErr(''); }} className={`rounded-full py-2 text-sm font-semibold capitalize transition ${mode === m ? 'bg-gold text-night' : ''}`}>{m}</button>)}
        </div>
        {mode === 'daftar' && <Field label="Nama lengkap"><input className="input" required value={f.name} onChange={set('name')} autoComplete="name" /></Field>}
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
        {mode === 'daftar' && <Field label="Nomor WhatsApp"><input className="input" type="tel" required value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>}
        <Field label="Password" hint={mode === 'daftar' ? 'Minimal 8 karakter' : undefined}><input className="input" type="password" required minLength={mode === 'daftar' ? 8 : 1} value={f.password} onChange={set('password')} autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'} /></Field>
        {err && <p className="rounded-2xl bg-rose/15 px-4 py-3 text-sm text-rose">{err}</p>}
        <button className="btn btn-gold w-full" disabled={busy}>{busy ? 'Memproses…' : mode === 'masuk' ? 'Masuk' : 'Buat Akun'}</button>
      </form>
    </div>
  );
}