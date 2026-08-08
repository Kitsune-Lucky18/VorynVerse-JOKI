# BF Joki (Netlify + Firebase Realtime Database + Groq)

Website jasa joki Blox Fruits (Roblox) — signup/login/logout via Firebase Authentication
(email/password + Google), data (users & orders) di Firebase Realtime Database, backend
jalan sebagai Netlify Functions (Express), pembayaran via Midtrans Snap, dan chat widget AI
pakai Groq.

## Arsitektur singkat

- **Frontend** (`public/`) — HTML/CSS/JS polos, dihosting langsung sebagai static site oleh Netlify.
- **Backend** (`server/` + `netlify/functions/api.js`) — satu Netlify Function yang membungkus
  Express app. Semua request ke `/api/*` diarahkan ke situ (lihat `netlify.toml`).
- **Auth** — Firebase Authentication (email/password + Google Sign-In) dari sisi client. Backend
  memverifikasi ID token lewat Firebase Admin SDK di tiap request yang butuh login.
- **Database** — Realtime Database, 3 path: `users/{uid}` (profil: username, whatsapp, role),
  `usernames/{usernameLower}` (mapping username → email & uid, karena Firebase Auth login-nya
  pakai email), dan `orders/{order_id}`.
- **Pembayaran** — Midtrans Snap.
- **Chat AI** — widget di semua halaman manggil `/api/chat`, backend proxy ke Groq
  (`llama-3.3-70b-versatile`). API key Groq **tidak pernah** dikirim ke browser.

### Kenapa username dibatasi huruf/angka/underscore saja?

Username dipakai langsung sebagai *key* node di Realtime Database (`usernames/{key}`), dan RTDB
melarang key berisi karakter `. # $ [ ] /` atau spasi. Makanya validasi di backend & frontend
membatasi username ke `^[a-zA-Z0-9_]{3,20}$`.

### Soal query di Realtime Database

RTDB tidak bisa filter (`equalTo`) dan sort (`orderBy` field lain) sekaligus dalam satu query
seperti Firestore. Jadi:
- `GET /api/orders` (punya user) → filter `user_id` pakai index, lalu sort by `created_at` manual
  di kode (jumlah order per user biasanya kecil, jadi ini tidak masalah performa).
- `GET /api/orders/all` (admin) → ambil semua order urut `created_at` ascending, lalu `.reverse()`.

## Setup Firebase (wajib sebelum deploy)

1. Buat/pakai project di https://console.firebase.google.com
2. **Authentication → Sign-in method** → aktifkan **Email/Password** dan **Google**. Untuk Google,
   isi "Project support email"-nya.
3. **Authentication → Settings → Authorized domains** → tambahin domain Netlify kamu nanti
   (misal `nama-site.netlify.app`) setelah situsnya online, supaya popup Google gak error
   `auth/unauthorized-domain`.
4. **Realtime Database** (BUKAN Firestore) → Create Database → pilih lokasi (permanen, gak bisa
   diganti) → pilih **"Start in locked mode"**. Setelah dibuat, buka tab **Rules**, hapus isinya,
   ganti dengan isi file `database.rules.json` di project ini (deny semua akses langsung dari
   client — semua akses WAJIB lewat backend pakai Admin SDK yang otomatis bypass rules ini), lalu
   **Publish**.
5. Catat **Database URL**-nya (muncul di atas tabel data, formatnya
   `https://nama-project-default-rtdb.region.firebasedatabase.app`) — ini nanti diisi ke
   `FIREBASE_DATABASE_URL`.
6. **Tambah Web App**: Project Settings (ikon gerigi) → General → scroll ke "Your apps" →
   klik ikon `</>` → daftarkan app → copy config yang muncul (apiKey, authDomain, projectId, dst).
   Config ini **aman dipublish di frontend**, tempel ke `public/js/firebase-init.js`
   (ganti semua nilai `"GANTI_..."`).
7. **Service Account** (buat backend): Project Settings → Service accounts → **Generate new
   private key** → download file JSON. Dari file itu, ambil 3 nilai berikut dan isi ke
   Environment Variables Netlify (JANGAN commit ke git / taruh di `.env.example`):
   - `FIREBASE_PROJECT_ID` = `project_id`
   - `FIREBASE_CLIENT_EMAIL` = `client_email`
   - `FIREBASE_PRIVATE_KEY` = `private_key` (termasuk `-----BEGIN PRIVATE KEY-----...`,
     Netlify akan menyimpan `\n` sebagai teks literal — kode di `firebaseAdmin.js` sudah
     otomatis convert balik jadi newline asli)

## Deploy ke Netlify

1. Push project ini ke GitHub (repo baru, kosong).
2. Login ke https://app.netlify.com pakai akun GitHub → **Add new site → Import an existing project**
   → pilih repo ini. Netlify otomatis baca `netlify.toml` (publish dir `public`, functions dir
   `netlify/functions`).
3. Di **Site settings → Environment variables**, isi semua variabel dari `.env.example` dengan
   nilai asli kamu (Firebase service account + database URL, Midtrans, Discord webhook opsional,
   Groq API key).
4. Deploy. Setelah selesai, kamu dapat URL `https://nama-site.netlify.app`.
5. Balik lagi ke Firebase Console → Authentication → Settings → Authorized domains → tambahin
   domain Netlify kamu (langkah 3 di atas).
6. **Update callback Midtrans**: di dashboard Midtrans (Settings → Configuration → Payment
   Notification URL), isi `https://nama-site.netlify.app/api/payment/callback`.
7. Daftar akun pertama dengan username yang sama persis dengan `ADMIN_USERNAME` supaya
   otomatis jadi admin.

## ⚠️ Soal API key yang pernah ditempel di chat

Kalau kamu sempat menempel API key (Groq, dll) langsung di percakapan mana pun (termasuk ke
saya/Claude), anggap key itu **sudah bocor** — segera generate key baru di dashboard penyedianya
dan pakai yang baru. Prinsip yang sama berlaku untuk kredensial rahasia apa pun (service account
Firebase, server key Midtrans, dll): isi cuma di Environment Variables platform hosting, jangan
pernah ditulis di kode atau di chat.

## Catatan keamanan lain

1. **Password Roblox disimpan plain text** di Realtime Database (field `orders/*/roblox_password`),
   sesuai kebutuhan bisnis joki (booster butuh login ke akun pembeli). Pertimbangkan enkripsi
   kolom ini sebelum benar-benar dipakai produksi, dan batasi siapa saja yang punya akses admin.
2. `database.rules.json` men-deny semua akses langsung dari client — semua baca/tulis WAJIB lewat
   backend (Admin SDK). Jangan tambahkan Firebase SDK Realtime Database di kode frontend kecuali
   rules-nya ikut disesuaikan.
3. `server/routes/payment.js` punya komentar `TODO: verifikasi signature` di endpoint callback
   Midtrans — sebelum produksi, tambahkan verifikasi signature key dari Midtrans.
4. Endpoint `GET /api/auth/resolve-username/:username` mengembalikan email pemilik username
   (dibutuhkan supaya user bisa login pakai username, bukan email). Ini trade-off yang disengaja;
   kalau mau lebih ketat, ganti alur login jadi pakai email langsung.

## Struktur

```
bf-joki/
├── netlify.toml
├── database.rules.json
├── package.json
├── .env.example
├── netlify/functions/api.js       <- entrypoint serverless
├── server/
│   ├── firebaseAdmin.js
│   ├── middleware/auth.js
│   ├── utils/discord.js
│   └── routes/{auth,orders,payment,chat}.js
└── public/
    ├── index.html / login.html / dashboard.html / order.html / orders.html / admin.html
    ├── css/style.css
    └── js/{firebase-init,auth,calculator,order,orders,admin,chat}.js
```
