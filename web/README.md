# Oedien Sovista — Web App (customer + Super Admin)

React + TypeScript + Tailwind. Satu aplikasi, dua sisi: customer (`/`) dan Super Admin (`/admin`, hanya role SUPER_ADMIN).
Chat berjalan penuh di dalam aplikasi lewat Socket.IO (teks, foto terkompresi, lokasi, status online, "sedang mengetik", tanda dibaca).

## Logo
Taruh logo asli di `public/logo.png` (otomatis dipakai di splash/login, navbar, home, footer, tanpa diubah). Bila belum ada, tampil logo sementara.
Teks "Tentang Kami" dan jenis acara ada di `src/content.ts`. Info Kontak diatur lewat `.env` backend (`CONTACT_*`).

## Jalankan lokal
```bash
# 1) backend (lihat ../backend/README.md), port 3000
cd ../backend && npm install && npm run migrate && npm run seed:admin && npm start
# 2) web dev server dengan proxy ke backend
cd ../web && npm install && npm run dev      # http://localhost:5173
```
Login admin memakai `ADMIN_EMAIL` / `ADMIN_PASSWORD` dari `.env` backend, lalu otomatis masuk `/admin`.

## Produksi (satu server)
```bash
cd web && npm run build          # menghasilkan web/dist
cd ../backend && npm start       # backend otomatis menyajikan ../web/dist (atau set WEB_DIST)
```
Pasang di balik HTTPS. Set `PUBLIC_URL` backend ke URL publik.

## Membuat APK (Android Studio sudah terpasang)
Proyek Android sudah dibuat di folder `web/android` (izin internet, lokasi, dan kamera sudah dipasang). Anda tinggal mengisi alamat API, build, lalu buka di Android Studio.

**A. Siapkan backend yang bisa diakses HP**
- *Untuk APK publik:* backend harus online dengan **HTTPS** (VPS/Railway/Render, dll.), mis. `https://api.domainanda.com`. Isi `PUBLIC_URL` backend dengan alamat itu.
- *Untuk uji coba cepat:* HP dan laptop di Wi-Fi yang sama. Jalankan backend di laptop, cari IP laptop (mis. `192.168.1.10`), alamatnya `http://192.168.1.10:3000`. Izinkan port 3000 di firewall.

**B. Isi alamat API lalu siapkan proyek**
```bash
cd web
npm install
copy .env.example .env        # Mac/Linux: cp .env.example .env
# edit .env  ->  VITE_API_URL=https://api.domainanda.com
npm run apk:prepare           # build web + salin ke proyek Android
#   uji coba lewat Wi-Fi (http)? pakai:  npm run apk:local   (JANGAN untuk rilis publik)
```
Ulangi `npm run apk:prepare` setiap kali web atau `.env` berubah, sebelum build APK.

**C. Build di Android Studio**
1. `File → Open` → pilih folder `web/android`. Tunggu Gradle sync selesai (jika diminta update Gradle/AGP, pilih Update/OK).
2. **APK uji coba:** `Build → Build Bundle(s)/APK(s) → Build APK(s)`. Hasil: `android/app/build/outputs/apk/debug/app-debug.apk`. Kirim ke HP dan pasang (izinkan "install dari sumber tidak dikenal"), atau colok HP (USB debugging) lalu tekan tombol ▶ Run.
3. **APK rilis untuk dibagikan:** `Build → Generate Signed App Bundle / APK → APK → Create new…` untuk membuat keystore. **Simpan file keystore dan passwordnya di tempat aman dan cadangkan** — jika hilang, aplikasi tidak bisa diperbarui. Pilih varian `release`. Hasil: `android/app/release/app-release.apk`.
4. Rilis berikutnya: naikkan `versionCode` dan `versionName` di `android/app/build.gradle`, jalankan `npm run apk:prepare`, lalu build ulang dengan keystore yang sama.

**D. Membagikan lewat link publik**
Unggah `app-release.apk` ke GitHub Releases, Firebase App Distribution, atau server HTTPS Anda. Cantumkan versi dan checksum SHA-256 di halaman unduhan (`certutil -hashfile app-release.apk SHA256` di Windows, `shasum -a 256 app-release.apk` di Mac/Linux). Pengguna perlu mengizinkan "install dari sumber tidak dikenal".

**Cek setelah terpasang:** daftar/login · chat dua arah dengan admin (buka admin di laptop) · kirim foto dari galeri dan kamera · kirim lokasi (Android akan meminta izin; coba tolak, aplikasi harus menawarkan alamat manual).

Catatan: push FCM native (notifikasi saat aplikasi tertutup) butuh `@capacitor/push-notifications` + `google-services.json` dari Firebase; belum dipasang. Tanpa itu notifikasi tampil real-time saat aplikasi terbuka.

## Struktur
`src/pages` halaman customer · `src/admin` panel admin · `src/ChatThread.tsx` chat bersama · `src/api.ts` klien API · `src/live.tsx` Socket.IO, badge, toast.
