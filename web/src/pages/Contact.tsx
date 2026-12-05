import { Link } from 'react-router-dom';
import { Spinner, useFetch } from '../ui';

export default function Contact() {
  const { data, loading } = useFetch<{ whatsapp: string; email: string; address: string; hours: string; instagram: string }>('/contact');
  const rows = data ? ([['💬', 'WhatsApp', data.whatsapp], ['✉️', 'Email', data.email], ['📍', 'Alamat', data.address], ['🕘', 'Jam operasional', data.hours], ['📸', 'Instagram', data.instagram]] as [string, string, string][]).filter((r) => r[2]) : [];
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-8">
      <h1 className="text-3xl font-bold">Kontak</h1>
      <Link to="/chat" className="btn btn-gold w-full">💬 Chat dengan Admin</Link>
      <p className="text-sm text-ivory-mute">Untuk pertanyaan dan pemesanan, chat langsung dengan admin di dalam aplikasi. Informasi di bawah ini hanya sebagai referensi.</p>
      {loading ? <Spinner /> : <div className="card divide-y divide-ivory/10">{rows.length ? rows.map(([i, k, v]) => <div key={k} className="flex gap-4 p-4"><span className="text-xl">{i}</span><div><p className="label !mb-0">{k}</p><p className="font-semibold">{v}</p></div></div>) : <p className="p-5 text-sm text-ivory-mute">Informasi kontak belum diatur.</p>}</div>}
    </div>
  );
}