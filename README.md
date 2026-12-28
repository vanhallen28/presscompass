# PressCompass

Media berita berbahasa Inggris tentang Indonesia di presscompass.site, lengkap dengan CMS sendiri (Newsroom) di `/newsroom`.

- **Stack:** Next.js 16 (App Router) di Vercel Pro (sejak 14 November 2026; sebelumnya Hobby), Supabase Free (database dan login), Cloudinary Free (gambar).
- **Tanpa Docker.** Semua perintah memakai npm dan Node 26.
- **Sinkron ke Supabase** hanya lewat kunci bawaan proyek Supabase: Project URL, publishable key, dan secret key.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm ci` | memasang dependensi persis sesuai `package-lock.json` |
| `npm run dev` | menjalankan situs di http://localhost:3000 dengan proyek Supabase dari `.env` (data yang sama dengan situs live) |
| `npm run db:login` | masuk ke Supabase CLI (sekali per komputer, membuka browser) |
| `npm run db:link -- --project-ref KODE` | menautkan folder ini ke proyek Supabase (meminta password database) |
| `npm run db:push` | menerapkan migrasi baru ke proyek Supabase yang ditautkan |
| `npm run staff:grant -- email@anda.com` | memberi akses Newsroom ke pengguna Supabase |
| `npm run check` | memeriksa `.env`, Supabase, Cloudinary, dan konten yang sudah terbit; menyebut cara memperbaikinya |
| `npm run content:starter -- --email alamat@anda` | memasang 18 artikel awal beserta ilustrasinya (Cloudinary) dan menerbitkan About, Contact, Privacy policy; aman dijalankan ulang |

Langkah pemasangan lengkap: `docs/ops/setup.md`. Memasang versi baru: `docs/ops/update.md`. Riwayat versi: `CHANGELOG.md`.

## Situs publik (v0.4.0)

- **Beranda** otomatis: lead dan Top stories, satu baris per rubrik di navigasi, Opinion.
- **Artikel** `/{rubrik}/{slug}` dengan byline, gambar utama, isi (termasuk Chart), sumber, tag, Related, dan More from; **rubrik**, **penulis** `/author/{slug}`, **tag** `/tag/{slug}` (24 artikel per halaman, `/page/2` dan seterusnya), **cari** `/search`, dan halaman 404.
- Header dengan tanggal (WIB), menu, navigasi rubrik, pita Latest (24 jam terakhir); footer navy dengan sakelar tema Auto, Light, Dark.
- Halaman disimpan di cache dan diperbarui sendiri setelah perubahan di Newsroom. Artikel terjadwal terbit lewat `/api/cron/run` (Vercel Cron setiap 5 menit: `docs/ops/setup.md` langkah F).
- Situs masih `noindex` sampai Anda menyalakan **Let search engines index the site** di Newsroom, SEO settings (v0.6.0).

## Iklan dan halaman (v0.5.0, panel lengkap v0.6.2)

- **Ads & tracking** di Newsroom, satu panel dengan menu bagian: Status (sakelar utama), Google (Analytics 4, Tag Manager, Google Ads), Meta, TikTok, platform lain (LinkedIn, X, Pinterest, Snapchat, Clarity, Microsoft Advertising, Reddit), kode khusus, event konversi, verifikasi domain, persetujuan cookie, Google AdSense (Auto ads, 8 slot, Ad Manager, kode jaringan lain, `ads.txt`), dan banner sponsor dengan laporan tayangan dan klik. Semua kode pihak ketiga baru dimuat setelah pembaca menyetujui cookie. Sakelar utama mati bawaan. Panduan: `docs/ops/setup.md` langkah H.
- **Pages** di Newsroom: halaman statis (About, Contact, Privacy policy) di `/{alamat}` dan di footer.

## Editor dan SEO (v0.6.0)

- **Editor artikel ala WordPress:** bilah atas dengan tombol terbit, tab **Article** dan **SEO**, kartu yang bisa dilipat, tombol **+** dan perintah **/** untuk menambah blok.
- **Tab SEO:** focus keyphrase, pratinjau Google dan kartu sosial, judul SEO dan meta description, skor SEO dan keterbacaan menurut pedoman Google (juga tampil di daftar Articles), saran tautan internal, noindex dan canonical per artikel.
- **Situs:** metadata lengkap, JSON-LD, gambar sosial otomatis, `/sitemap.xml`, `/news-sitemap.xml`, `/feed.xml`, `robots.txt`.
- **Newsroom, SEO:** SEO settings (termasuk sakelar indexing), Redirects, 404 log. Panduan: `docs/ops/setup.md` langkah I.

## Konten awal (v0.4.1)

- Delapan belas artikel penjelas berbahasa Inggris dengan sumber dan ilustrasi buatan sendiri, tiga per rubrik (News, Politics, Business, World, Science, Data), lima di antaranya dengan Chart.
- Dipasang dengan `npm run content:starter` (atau `-- --draft` untuk diperiksa dulu). Setelah itu menjadi artikel biasa di Newsroom. Rincian: `content/starter/README.md`.

## Newsroom (v0.4.0)

- **Articles:** daftar dengan tab status, cari, filter, aksi massal; editor blok dengan autosave, jadwal (WIB), riwayat versi, dan pratinjau yang sama persis dengan halaman situs. Gambar utama, blok gambar, dan blok Chart (tempel tabel dari spreadsheet).
- **Gambar di isi artikel (v0.6.3):** seret atau tempel file gambar ke teks untuk mengunggah ke Cloudinary; klik gambar untuk memotong, memutar, membalik, memberi titik fokus, memilih ukuran (Column, Wide, Full, Left, Right), alt text, dan tautan. File asli di Media tidak berubah.
- **Media:** pustaka gambar di Cloudinary (unggah, alt text, kredit, dipakai di mana, hapus). Artikel hanya bisa terbit bila gambar utama dan semua gambarnya punya alt text.
- **Sections, Tags, Authors:** dibuat dan diubah di Newsroom, termasuk foto penulis; alamat lama otomatis dialihkan (308) bila alamat yang sudah terbit berubah.
- **Dashboard:** jumlah artikel per status, artikel terbaru, dan status database serta Cloudinary.

## Tes

CI GitHub menjalankan semua tes di setiap push. Anda tidak perlu menjalankannya di komputer; centang hijau di GitHub adalah buktinya.
