# AlumniTrace 🎓

Sistem Informasi & Pelacakan Alumni berbasis Supabase.

## Struktur Folder

```
alumnitrace/
├── index.html       ← halaman utama
├── css/
│   └── style.css    ← semua styling
├── js/
│   └── app.js       ← logika aplikasi & koneksi Supabase
└── README.md
```

## Cara Menjalankan di VS Code

### Opsi 1 — Live Server (paling mudah)
1. Install ekstensi **Live Server** di VS Code
2. Klik kanan `index.html` → **Open with Live Server**
3. Browser otomatis terbuka di `http://127.0.0.1:5500`

### Opsi 2 — http-server (via terminal)
```bash
npx http-server . -p 5500
```
Buka browser ke `http://localhost:5500`

> ⚠️ **Jangan buka `index.html` langsung** (double-click / `file://`).
> File JS menggunakan ES module (`import`), yang membutuhkan server HTTP.

## Konfigurasi Supabase

Edit bagian ini di `js/app.js`:
```js
const SB_URL  = "https://xxxx.supabase.co";   // URL project kamu
const SB_KEY  = "eyJ...";                       // anon/public key
const TABLE   = "alumni";                       // nama tabel
```

## Tips Supabase

- Kalau **registrasi berhasil tapi tidak bisa login** → matikan "Confirm email" di  
  Supabase Dashboard → Authentication → Providers → Email
- Pastikan tabel `alumni` sudah dibuat dengan kolom yang sesuai
