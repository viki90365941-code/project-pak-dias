export type Role = 'CUSTOMER' | 'SUPER_ADMIN';
export interface User { id: number; name: string; email: string; phone: string; role: Role }
export interface Pkg {
  id: number; name: string; category: string; price: number; description: string; capacity: number; size: string;
  decoration_detail: string; setup_estimate: string; is_popular: boolean; is_active: boolean;
  images: { id: number; url: string; caption: string }[]; cover: string | null; item_count: number;
  includes: string[]; excludes: string[]; features: { id: number; name: string; is_included: boolean }[];
}
export interface Order {
  id: number; code: string; user_id: number; package_id: number; package_name: string; customer_name: string; customer_email: string;
  phone: string; address: string; location: string; event_latitude: number | null; event_longitude: number | null;
  event_type: string; quantity: number; event_date: string; event_time: string; guest_count: number; notes: string;
  total_price: number; payment_amount?: number; order_status: string; order_status_label: string; payment_status: string; payment_status_label: string; created_at: string;
}
export interface Msg {
  id: number; customer_id: number; sender_id: number; order_id: number | null; from_admin: boolean; sender_name: string;
  message_type: 'TEXT' | 'IMAGE' | 'LOCATION'; body: string; image_url: string | null; latitude: number | null; longitude: number | null;
  is_read: boolean; created_at: string; pending?: boolean;
}
export interface News { id: number; title: string; slug: string; summary: string; content?: string; thumbnail: string | null; published_at: string }
export interface Notif { id: number; title: string; body: string; type: string; is_read: boolean; created_at: string }

export const ORDER_STATUS: Record<string, string> = {
  MENUNGGU_KONFIRMASI: 'Menunggu Konfirmasi', DIKONFIRMASI: 'Dikonfirmasi', MENUNGGU_PEMBAYARAN: 'Menunggu Pembayaran',
  PEMBAYARAN_DITERIMA: 'Pembayaran Diterima', PERSIAPAN: 'Persiapan', SEDANG_DIPASANG: 'Sedang Dipasang',
  ACARA_BERLANGSUNG: 'Acara Berlangsung', SELESAI: 'Selesai', DIBATALKAN: 'Dibatalkan',
};
export const PAYMENT_STATUS: Record<string, string> = {
  BELUM_BAYAR: 'Belum Bayar', MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi', DIBAYAR: 'Dibayar', DITOLAK: 'Ditolak',
};
