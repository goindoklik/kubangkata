# Kubang Kata Studio

Web app untuk merancang produksi YouTube Shorts sinematik Kubang Kata.

## Fitur MVP
- Masuk menggunakan magic link Supabase Auth.
- Membuat storyboard 20–25 detik dari satu kutipan.
- Hook, empat beat adegan, teks layar, prompt Google Flow, dan arahan musik.
- Edit tiap adegan dan simpan proyek ke Supabase.
- Salin prompt adegan atau unduh storyboard JSON.

## Menjalankan lokal
1. Salin `.env.example` menjadi `.env.local`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dari Supabase > Project Settings > API Keys (gunakan publishable/anon key, jangan service_role).
3. Jalankan `npm install`, lalu `npm run dev`.

## Deploy Cloudflare Pages
- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Tambahkan environment variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
- Tambahkan domain deploy ke Supabase Auth > URL Configuration (Site URL dan Redirect URLs).

## Catatan integrasi
MVP ini mengotomatisasi penyusunan storyboard dan prompt secara lokal. Google Flow dan ACE Music belum memiliki konektor API yang dikonfigurasi pada proyek ini, sehingga pembuatan aset video/audio masih dilakukan di layanan tersebut lalu dapat dimasukkan pada tahap produksi berikutnya. Jangan pernah menaruh service_role key di frontend.
