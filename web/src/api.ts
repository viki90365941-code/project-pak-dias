const TOKEN_KEY = 'os_token';
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));
// Kosongkan jika web disajikan dari server yang sama. Untuk APK/Capacitor isi VITE_API_URL=https://api.domainanda.com
export const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res: Response;
  try { res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: payload }); }
  catch { throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) { setToken(null); window.dispatchEvent(new Event('os:logout')); }
    throw new ApiError(res.status, data.error || 'Terjadi kesalahan. Silakan coba lagi.');
  }
  return data as T;
}
export const fileUrl = (u: string | null | undefined) => (u && u.startsWith('/') ? API_BASE + u : u || '');
