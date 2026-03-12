# Panduan Deployment ke Railway

Proyek ini siap di-deploy langsung ke Railway.

## Langkah-langkah

1. **Upload ke GitHub / Daftar Akun Github**  
   Pastikan folder proyek ini (tanpa `node_modules`) sudah diunggah ke repository GitHub Anda sendiri.

2. **Buat Project di Railway (railway.app)**  
   - Login ke Railway.
   - Klik **New Project** -> **Deploy from GitHub repo**.
   - Pilih repository yang berisi proyek ini.
   - Railway akan otomatis mendeteksi Node.js (melalui `package.json`) dan memulai proses *build*.

3. **Atur Environment Variables (Sangat Penting)**  
   Di dashboard project Railway Anda:
   - Klik layanan server Anda.
   - Pergi ke tab **Variables**.
   - Tambahkan variabel berikut (klik *New Variable*):
     - `ADMIN_USER` = Tentukan username untuk login admin (misal: `master_admin`)
     - `ADMIN_PASS` = Tentukan password untuk login admin (misal: `rahasiaku123`)
     - `SESSION_SECRET` = Isi dengan text acak yang panjang (misal: `jdsf89dfy89sdhfs0df89usf`)

4. **Selesai dan Cek Domain**  
   - Buka tab **Settings** di Railway dan temukan bagian **Domains** atau **Public Networking**.
   - Generate sebuah domain (contoh: `my-proxy.up.railway.app`).
   - Selesai!

## Penggunaan

- **Halaman Login Admin**: Buka `https://my-proxy.up.railway.app/login`
- **URL Webhook (BagiBagi/Saweria)**: Masukkan `https://my-proxy.up.railway.app/webhook` ke dalam pengaturan platform donasi.
- **URL Polling (Roblox)**: Masukkan `https://my-proxy.up.railway.app/check-donations` pada Script yang ada di Roblox Studio Anda.
