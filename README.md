# Kubang Kata Studio

Web app untuk merancang dan memproduksi YouTube Shorts sinematik Kubang Kata.

## Fitur
- Login email/password melalui Supabase Auth.
- Membuat dan mengedit storyboard, teks layar, prompt Google Flow, dan arahan musik.
- LIVE OVERVIEW sebagai acuan urutan teks adegan.
- Koleksi Video: upload video sendiri ke Google Drive.
- Pencarian video vertikal Pexels dan impor otomatis hingga tiga video per pencarian.
- Pencocokan kata kunci teks/arah visual adegan dengan metadata Koleksi Video.
- Render MP4 di GitHub Actions menggunakan FFmpeg, hasil disimpan ke Google Drive.

## Menjalankan lokal
1. Salin `.env.example` menjadi `.env.local`.
2. Isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` menggunakan publishable/anon key. Jangan pernah menaruh service role key di frontend.
3. Jalankan `npm install`, lalu `npm run dev`.

## Cloudflare Pages
Build command: `npm run build`; output: `dist`.

Frontend variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Backend secrets yang sudah dipakai fitur Google Drive/render tetap diperlukan. Untuk pencarian dan impor video Pexels, tambahkan secret backend:
- `PEXELS_API_KEY` — API key dari https://www.pexels.com/api/

Jangan beri awalan `VITE_` pada PEXELS_API_KEY karena key hanya boleh digunakan server-side.

## Penyimpanan
- Metadata koleksi: tabel Supabase `public.video_library` (akses hanya melalui backend service role).
- File video koleksi: Google Drive `Kubang Kata Studio/Video Latar`.
- Hasil render: Google Drive `Kubang Kata Studio/Hasil MP4`.

## Catatan
Pencocokan otomatis tahap ini menggunakan kata kunci pada teks adegan dan metadata video (judul, deskripsi, kategori, tag), bukan model AI multimodal. Tambahkan deskripsi dan tag yang relevan saat upload agar pilihan semakin akurat. Video Pexels disimpan beserta URL sumber, nama kreator, dan keterangan lisensi. Pexels meminta tautan atribusi yang jelas dan menganjurkan kredit kreator jika memungkinkan.
