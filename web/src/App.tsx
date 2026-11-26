import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ReactNode } from 'react';
import { useAuth } from './auth';
import Layout from './Layout';
import { Spinner } from './ui';
import Home from './pages/Home';
import About from './pages/About';
import Packages from './pages/Packages';
import PackageDetail from './pages/PackageDetail';
import Booking from './pages/Booking';
import BookingSuccess from './pages/BookingSuccess';
import { Orders, OrderDetail } from './pages/Orders';
import Chat from './pages/Chat';
import Contact from './pages/Contact';
import { NewsList, NewsDetail } from './pages/News';
import Login from './pages/Login';
import Profile from './pages/Profile';
import AdminLayout from './admin/AdminLayout';
import { Dashboard, AdminPackages, AdminNews } from './admin/AdminPages1';
import { AdminOrders, AdminCustomers, AdminPayments, AdminMessages } from './admin/AdminPages2';

function RequireCustomer({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to={`/masuk?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (user.role === 'SUPER_ADMIN') return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/masuk" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="paket" element={<AdminPackages />} />
        <Route path="pesanan" element={<AdminOrders />} />
        <Route path="customer" element={<AdminCustomers />} />
        <Route path="pesan" element={<AdminMessages />} />
        <Route path="pembayaran" element={<AdminPayments />} />
        <Route path="berita" element={<AdminNews />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="tentang" element={<About />} />
        <Route path="paket" element={<Packages />} />
        <Route path="paket/:id" element={<PackageDetail />} />
        <Route path="booking" element={<Booking />} />
        <Route path="booking/sukses/:id" element={<RequireCustomer><BookingSuccess /></RequireCustomer>} />
        <Route path="pesanan" element={<RequireCustomer><Orders /></RequireCustomer>} />
        <Route path="pesanan/:id" element={<RequireCustomer><OrderDetail /></RequireCustomer>} />
        <Route path="chat" element={<Chat />} />
        <Route path="kontak" element={<Contact />} />
        <Route path="berita" element={<NewsList />} />
        <Route path="berita/:slug" element={<NewsDetail />} />
        <Route path="profil" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
