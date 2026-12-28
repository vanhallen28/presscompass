# Riwayat versi

## v0.6.3 · 29 Desember 2026 · Editor gambar di dalam artikel

Gambar di isi artikel kini bisa ditambah, ditata, dan disunting langsung di editor. File asli di Media (Cloudinary) tidak pernah diubah: potongan dan putaran berlaku untuk artikel itu saja.

- **Seret, lepas, tempel:** seret satu atau beberapa file gambar ke teks, atau tempel dengan Cmd+V. Gambar diunggah ke Cloudinary (dengan persen) dan ditaruh setelah paragraf tempat dilepas. File yang gagal (format atau ukuran salah, Cloudinary belum tersambung) disebut di atas editor. Tombol **Image** di bilah alat tetap ada untuk memilih dari Media.
- **Gambar tampil apa adanya:** di editor, gambar terlihat seperti di situs (potongan, ukuran, mengapung di samping teks). Klik gambar untuk bilah alat:
  - **Edit image:** putar kiri/kanan, balik horizontal/vertikal, potong (Free, Original, 16:9, 4:3, 3:2, 1:1, 4:5; kotak potong bisa diseret atau digeser dengan tombol panah), dan **titik fokus** (bagian yang tetap terlihat saat gambar Full dipotong layar). Ukuran hasil ditulis dalam piksel, dengan peringatan bila terlalu kecil untuk Wide atau Full.
  - **Column, Wide, Full, Left, Right:** selebar kolom teks; lebih lebar dari kolom; selebar layar; atau mengapung di kiri/kanan teks (di HP semua kembali selebar kolom).
  - **Alt text** (beserta kredit; tersimpan di Media, satu per gambar), **Link** (alamat `https://…` atau alamat situs seperti `/business`), **Replace**, dan hapus.
  - Keterangan diketik langsung di bawah gambar. Gambar tanpa alt text diberi tombol merah **No alt text: add it before publishing**.
- Di situs, gambar dikirim Cloudinary sudah terpotong dan diputar, dengan `srcset` dan ukuran yang benar (tidak ada loncatan tata letak). Artikel lama tidak berubah: gambarnya dibaca sebagai Column.
- **Tidak ada migrasi SQL** dan tidak ada langkah tambahan.
- Tes: 198 unit, 67 database, 73 E2E.

## v0.6.2 · 27 Desember 2026 · Panel Ads & tracking lengkap

Halaman **Ads** di Newsroom menjadi **Ads & tracking**, disusun seperti panel iklan Titik Kembali: menu bagian di kiri, satu bagian di kanan, dan bilah **Save** di bawah yang menulis kapan terakhir disimpan dan apakah sudah tampil di situs.

- **Status:** sakelar utama **Turn on ads and tracking on the site** untuk semua pixel, AdSense, dan banner sponsor (mematikannya tidak menghapus pengaturan), plus ringkasan **What runs on the site**.
- **Pixel dan tag baru** (semua dimuat hanya setelah pembaca memilih Accept all):
  - **Google:** Google Analytics 4, Google Tag Manager, Google Ads tag (dengan Consent Mode v2);
  - **Meta: Facebook & Instagram** (Meta Pixel), **TikTok Pixel**;
  - **Other platforms:** LinkedIn Insight Tag, X Pixel, Pinterest Tag, Snap Pixel, Microsoft Clarity, Microsoft Advertising (UET), Reddit Pixel.
  - ID boleh ditempel bersama kode pasangnya; ID diambil dan diperiksa otomatis. Kunjungan halaman terhitung juga saat pembaca pindah halaman tanpa muat ulang.
- **Conversion events:** membuka artikel, membaca sampai akhir, mencari, membagikan, dan mengeklik banner sponsor dikirim ke semua pixel yang terpasang, dengan nama event standar tiap platform (ditampilkan sebagai **Sent as**), plus label konversi Google Ads, ID konversi LinkedIn, dan ID event X per aksi. Tidak ada data pembaca yang ikut.
- **Domain verification:** kolom untuk Google Search Console, Bing, Meta, Pinterest, Yandex, plus tag lain.
- **Cookie consent** dan **Google AdSense** (publisher ID, Auto ads, label, 8 slot, ads.txt) pindah ke bagiannya masing-masing. Teks banner cookie kini menyebut analitik juga; menarik persetujuan menghapus cookie semua platform baru.
- **Sponsor banners:** banner yang Anda jual langsung, dengan gambar dari Media (Cloudinary), gambar khusus HP (opsional), tautan sponsor (`rel="sponsored"`), tempat di situs, dan tanggal mulai/selesai (WIB). Banner yang live menggantikan slot iklan di tempat yang sama, tampil tanpa menunggu persetujuan cookie, dan tayangan serta kliknya dihitung tanpa cookie. Mulai dan berakhirnya sampai di situs dalam 5 menit (cron).
- **Report** (tombol kanan atas): tayangan, klik, CTR per hari dan per banner untuk 7, 30, atau 90 hari, dan tautan ke dasbor tiap platform yang terpasang.
- Gambar yang dipakai banner terhitung **Used in** di Media dan tidak bisa dihapus. `npm run check` memeriksa migrasi baru.
- Panduan `docs/ops/setup.md` langkah D ditulis ulang (proyek Vercel pertama, langkah demi langkah) dan langkah H mengikuti panel baru. `docs/ops/update.md`: pembaruan yang dikirim langsung ke GitHub.
- **Langkah tambahan:** pasang migrasi `supabase/migrations/20261227000100_ads_tracking.sql` (lewat `npm run db:push`, atau tempel di Supabase SQL Editor). Sebelum migrasi terpasang, situs tetap berjalan dan panel menampilkan peringatan.
- Tes: 192 unit, 67 database, 72 E2E.

## v0.6.1 · 14 November 2026 · Vercel Pro

Proyek Vercel kini Pro, jadi tiga hal yang tertahan batas Hobby dijalankan:

- **Iklan boleh dinyalakan.** Peringatan "Vercel Hobby is for non-commercial use only" di halaman Ads diganti catatan bahwa iklan diizinkan di Pro. Sakelarnya tetap Anda yang menyalakan (setup langkah H), sebaiknya setelah AdSense menyetujui situs.
- **Jadwal terbit setiap 5 menit lewat Vercel Cron** (sebelumnya sekali sehari, dengan Supabase Cron sebagai pengganti). Supabase Cron boleh dimatikan (setup langkah F).
- **Redirect sungguhan lewat CDN Vercel** (bulk redirects): redirect otomatis dan manual disalin ke Vercel, sehingga alamat lama dijawab 308 dengan header `Location` di setiap kunjungan, bukan lewat halaman. Butuh token Vercel (setup langkah J); tanpa itu redirect tetap berjalan seperti v0.6.0. Status salinan tampil di Newsroom, **SEO, Redirects**.
- **Langkah tambahan:** `npm run db:push` (migrasi baru `20261119000100_cdn_redirects.sql`), lalu setup langkah J.
- Tes: 179 unit, 58 database, 71 E2E.

## v0.6.0 · 14 November 2026 · Editor ala WordPress dan skor SEO (Rencana 6)

- **Editor artikel bergaya WordPress:**
  - bilah atas yang selalu terlihat: status, keadaan simpan, skor SEO dan keterbacaan, History, Preview, **Save draft**, dan tombol utama (Send for review, Publish, Update);
  - panel samping dengan dua tab, **Article** dan **SEO**, dan kartu yang bisa dilipat (yang berisi kesalahan terbuka sendiri);
  - tombol **+** untuk menambah blok dengan kotak cari, dan perintah **/** di baris kosong (ketik `/sub`, Enter untuk subjudul);
  - daftar masalah terbit kini di atas halaman, dengan tautan langsung ke kolomnya.
- **Tab SEO** (seperti Yoast), dinilai menurut pedoman Google Search Central:
  - focus keyphrase dan keyphrase terkait; peringatan bila artikel lain memakai keyphrase atau judul SEO yang sama;
  - pratinjau Google desktop dan HP (judul dipotong menurut lebar piksel seperti Google), judul SEO dan meta description dengan bar panjang;
  - **SEO analysis** (keyphrase di judul, meta, alamat, standfirst, 100 kata pertama, kepadatan, subjudul; panjang teks; urutan H2/H3; 3 sampai 5 tautan internal; sumber; teks tautan; gambar utama minimal 1200 px untuk Google Discover; alt text) dan **Readability** (Flesch, kalimat panjang, paragraf panjang, subjudul, kalimat pasif, kata transisi, awal kalimat berulang, plus writing check: klise, tanda seru, angka tanpa sumber);
  - skor 0 sampai 100 (Good, OK, Needs work) yang juga tampil di daftar **Articles**; saran tautan internal dengan tombol Copy link; kartu sosial; Advanced: noindex per artikel, canonical, gambar sosial pilihan.
- **SEO situs:** judul berpola, meta description, canonical, `max-image-preview:large`, Open Graph dan kartu X di semua halaman; JSON-LD `NewsArticle`/`Article`/`OpinionNewsArticle`, `BreadcrumbList`, `WebSite` + `NewsMediaOrganization`, `ProfilePage`; **gambar sosial otomatis** per artikel (`/og/{id}`: judul Newsreader di samping gambar utama); logo organisasi `/brand/logo.png`.
- **Berkas untuk mesin pencari:** `/sitemap.xml` (index), `/sitemaps/articles-YYYY-MM.xml`, `sections.xml`, `authors.xml`, `tags.xml`, `pages.xml` (dengan gambar), **Google News sitemap** `/news-sitemap.xml` (48 jam terakhir), RSS `/feed.xml` dan `/{rubrik}/feed.xml`, `robots.txt`.
- **Newsroom, grup SEO baru:**
  - **SEO settings:** sakelar **Let search engines index the site** (mati bawaan; situs tetap `noindex` sampai Anda menyalakannya), pola judul, judul beranda, deskripsi situs, nama publikasi Google News, profil sosial, halaman standar redaksi dan koreksi, aturan robots.txt tambahan;
  - **Redirects:** alihkan alamat lama ke halaman baru (permanen) atau tandai hilang;
  - **404 log:** alamat yang dicari pembaca tetapi tidak ada, dengan tombol **Create redirect**.
- **Langkah tambahan:** `npm run db:push` (migrasi baru `20261118000100_seo.sql`) sebelum `git push`. Indexing otomatis ke Google dan IndexNow datang di v0.7.0.
- Tes: 175 unit, 56 database, 71 E2E.

## v0.5.2 · 13 November 2026 · Konten lengkap dan pemeriksa setup

- **18 artikel awal** (sebelumnya 10), tiga di setiap rubrik, masing-masing dengan ilustrasi sendiri. Baru: mudik Lebaran 2026, HUT ke-81 RI, cara memilih presiden (dengan Chart hasil 2024), Timor-Leste anggota ke-11 ASEAN, Laut Natuna Utara, Whoosh dan utangnya, populasi komodo, inflasi 2020–2025 (dengan Chart).
- **`npm run content:starter` lebih aman:**
  - memeriksa `.env`, Supabase, dan kunci Cloudinary **sebelum menulis apa pun**, lalu mengunggah gambar dulu, jadi kesalahan kunci tidak lagi meninggalkan rubrik tanpa artikel;
  - `-- --email alamat@anda` mengisi email kontak dan menerbitkan halaman About, Contact, Privacy policy (halaman yang sudah Anda ubah di Newsroom tidak disentuh);
  - menyegarkan situs yang sedang berjalan (`npm run dev`) bila `CRON_SECRET` dan `NEXT_PUBLIC_SITE_URL` ada di `.env`, lalu melaporkan jumlah artikel dan halaman yang tampil.
- **`npm run check`** (baru): memeriksa isi `.env`, koneksi Supabase dan migrasi, kunci Cloudinary, pengguna Newsroom, serta artikel dan halaman yang sudah terbit, dan menyebut cara memperbaiki yang belum benar. Tidak mengubah apa pun.
- **Perbaikan:** logo di footer tidak terlihat dalam mode gelap; peringatan "Encountered a script tag" di halaman 404 saat `npm run dev`.
- Tidak ada migrasi baru. Tes: 147 unit, 48 database, 64 E2E.

## v0.5.1 · 13 November 2026 · Perbaikan `npm run dev`

- **Galat "A "use cache" function is awaiting a promise created outside it" di beranda** (`npm run dev`): muncul bila satu permintaan ke Supabase tidak dijawab lebih dari 10 detik (koneksi tersendat). Bacaan situs kini menunggu paling lama 3 detik, lalu mencoba sekali lagi (5,5 detik); bila Supabase tetap diam, pesannya jelas: "Supabase did not answer within 8.5 seconds".
- **Galat "Encountered a script tag while rendering React component"**: akibat galat di atas (React menggambar ulang halaman di browser). Skrip awal persetujuan cookie juga dipindah ke `<head>` layout utama, supaya tidak muncul saat berpindah dari Newsroom ke situs.
- Tidak ada migrasi baru. Tes: 131 unit, 48 database, 64 E2E.

## v0.5.0 · 13 November 2026 · Iklan dan halaman statis (Rencana 5)

- **Ads** (menu baru Site, Ads di Newsroom), satu tempat untuk semua kode iklan dan pelacakan:
  - **Google AdSense:** ID penerbit (`ca-pub-`, `pub-`, atau baris ads.txt juga diterima), Auto ads, dan unit Display, In-article, In-feed, Multiplex di slot;
  - **Google Ad Manager (GPT):** path unit dan ukuran per slot;
  - **Meta Pixel:** PageView di setiap halaman;
  - **kode jaringan lain** (Adsterra, Media.net, PropellerAds, Google Tag Manager, dan sejenisnya) untuk `<head>`, akhir `<body>`, dan slot;
  - **tag verifikasi** `<meta>` jaringan iklan, dan **`/ads.txt`** dengan baris AdSense otomatis.
- **8 slot iklan tetap:** bawah header, beranda, daftar cerita, dua di dalam artikel (setelah paragraf pilihan), akhir artikel, kolom samping artikel, atas footer. Tinggi per slot untuk HP dan layar lebar, jadi halaman tidak bergeser saat iklan dimuat; 0 menyembunyikan slot.
- **Banner persetujuan cookie** dengan dua pilihan setara (Accept all, Necessary only) dan **Cookie settings** di footer. Sebelum pembaca setuju tidak ada kode Google, Meta, atau jaringan lain yang dimuat; Google Consent Mode v2 terpasang.
- **Sakelar utama mati bawaan.** Vercel Hobby hanya untuk penggunaan non-komersial: pindah ke Vercel Pro sebelum menyalakan iklan. Selama mati, tag verifikasi AdSense dan `ads.txt` tetap aktif supaya situs bisa diajukan ke AdSense dulu.
- **Pages** (menu baru): halaman statis seperti About, Contact, Privacy policy dengan editor blok yang sama dengan artikel, Draft/Published, alamat `/{alamat}`, dan tautan otomatis di footer.
- **Konten awal:** `npm run content:starter` kini juga menambahkan draf About, Contact, dan Privacy policy (lengkapi email kontak dan periksa teksnya sebelum terbit).
- **Langkah tambahan:** jalankan `npm run db:push` (migrasi baru `20261117000100_ads_pages.sql`) sebelum `git push`, lalu `npm run content:starter` untuk draf halaman. Panduan AdSense dan iklan: `docs/ops/setup.md` langkah H.
- Tes: 128 unit, 48 database, 64 E2E (iklan diuji dengan skrip Google dan Meta tiruan, tanpa jaringan).

## v0.4.1 · 13 November 2026 · Konten awal

- **Paket konten awal** di `content/starter`: 10 artikel penjelas berbahasa Inggris (beras, nikel, DPR/DPD/MPR, gunung api, Nusantara, BRICS, kebakaran gambut, ekonomi 2025, penduduk per provinsi, zona waktu) dengan sumber bertanggal, Key figures, dan 3 Chart, plus 10 ilustrasi 1800 × 1200 buatan sendiri.
- **`npm run content:starter`** mengunggah ilustrasi ke Cloudinary, mengisi Media (alt text, keterangan, kredit), membuat rubrik News, Politics, Business, World, Science, Data bila belum ada, penulis PressCompass Desk, tag, lalu artikel terbit (atau `-- --draft`). Aman dijalankan ulang; `-- --dry-run` hanya memeriksa berkas.
- **Kredit gambar:** kredit yang diawali label seperti `Illustration:` atau `Graphic:` tampil apa adanya; kredit lain tetap "Photo: …". Petunjuknya ada di halaman gambar di Media.
- **Perbaikan:** tabel data tersembunyi milik Chart tidak lagi melebarkan halaman artikel di HP.
- **Langkah tambahan:** jalankan `npm run content:starter` sebelum `git push` (tidak ada migrasi baru).
- Tes: 118 unit (termasuk pemeriksaan setiap artikel awal terhadap aturan editor), 43 database, 62 E2E.

## v0.4.0 · 13 November 2026 · Situs publik (Rencana 4)

- **Situs publik** dengan tata letak yang dikunci di preview: baris tanggal (WIB), masthead, navigasi rubrik dengan garis merah untuk rubrik aktif, pita **Latest** (artikel 24 jam terakhir), menu rubrik dan kotak cari dari tombol menu (tanpa JavaScript), footer navy.
- **Beranda** otomatis: artikel terbaru sebagai lead dengan 4 **Top stories**, satu baris untuk setiap rubrik di navigasi (tanpa mengulang artikel), dan **Opinion**. Sebelum ada artikel, beranda menampilkan kalimat sambutan.
- **Halaman artikel** `/{rubrik}/{slug}`: kicker rubrik dan jenis, judul, standfirst, byline dengan foto penulis, tanggal dan "Updated", waktu baca, tombol salin tautan (dan bagikan di HP), gambar utama dengan keterangan, isi, sumber, tag, rail **Related** (pilihan editor dulu, lalu otomatis), dan **More from** rubrik.
- **Rubrik, penulis, tag:** daftar artikel 24 per halaman dengan halaman berikutnya (`/business/page/2`). Halaman penulis memuat foto, jabatan, bio, dan tautan. Penulis dan tag tanpa artikel terbit tidak punya halaman.
- **Cari** `/search`: pencarian teks penuh di judul, standfirst, dan isi. **404** dengan kotak cari dan artikel terbaru.
- **Mode gelap:** mengikuti perangkat, dengan sakelar Auto, Light, Dark di footer yang diingat browser tanpa kedip saat halaman dibuka.
- **Blok Chart** di editor (tombol grafik di toolbar): grafik batang atau garis dari tabel yang ditempel dari spreadsheet, digambar SVG oleh situs, dengan tabel tersembunyi untuk pembaca layar.
- **Pratinjau Newsroom** kini memakai komponen yang sama dengan halaman situs.
- **Cache:** halaman situs disimpan dan diperbarui sendiri sesaat setelah Publish, Update, perubahan rubrik/tag/penulis, atau detail gambar di Newsroom.
- **Terbit terjadwal otomatis:** `GET /api/cron/run` dengan `CRON_SECRET`. Vercel Cron sekali sehari (sekitar 06.00 WIB); Supabase Cron setiap 5 menit dipasang sekali dari panduan (`docs/ops/setup.md`, langkah F).
- **Langkah tambahan:** isi `CRON_SECRET` di Vercel (buat dengan `openssl rand -hex 32`), lalu pasang Supabase Cron (langkah F).
- **Migrasi baru** `20261116000100_public_site.sql` (fungsi baca situs): jalankan `npm run db:push` sebelum push ke GitHub, karena build Vercel kini membaca Supabase.
- Tes: 90 unit, 43 database, 61 E2E.

## v0.3.0 · 13 November 2026 · Media Cloudinary (Rencana 3)

- **Media** (menu baru): pustaka gambar di Cloudinary. Unggah beberapa gambar sekaligus langsung dari browser ke Cloudinary dengan tanda tangan dari server (berkas tidak lewat Vercel). JPEG, PNG, WebP, AVIF, GIF sampai 10 MB; lebar dikecilkan ke maksimal 2560 px saat masuk, folder `presscompass/images`.
- **Halaman gambar:** Alt text, keterangan bawaan, kredit, ukuran, ID Cloudinary, daftar **Used in** (gambar utama, isi artikel, foto penulis), dan hapus bila tidak dipakai (data dan file di Cloudinary ikut terhapus). Gambar yang masih dipakai tidak bisa dihapus.
- **Pemilih gambar** di editor: cari di pustaka atau unggah langsung, lalu isi alt text dan kredit (tersimpan pada gambar) serta keterangan (per pemakaian).
- **Gambar utama** di panel editor dengan keterangannya sendiri, dan **blok Image** di toolbar isi artikel. Pratinjau menampilkan semuanya dengan keterangan dan "Photo: kredit".
- **Aturan terbit baru:** artikel butuh gambar utama, dan gambar utama serta setiap gambar di isi harus punya alt text. Berlaku juga untuk Publish massal.
- **Foto penulis** dipilih dari pustaka media di halaman Authors.
- **Pengiriman gambar:** `srcset` Cloudinary `f_auto,q_auto` (AVIF atau WebP), lebar 320 sampai 1920, potongan 16:9, 3:2, dan 1:1 dengan `g_auto`. Kuota optimasi gambar Vercel tidak terpakai.
- **Dashboard:** baris **Media** menulis apakah Cloudinary sudah tersambung. Tanpa kredensial Cloudinary situs tetap berjalan; hanya unggah yang dimatikan dengan penjelasan.
- **Langkah tambahan:** buat akun Cloudinary Free dan isi `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` di `.env` dan di Vercel (`docs/ops/setup.md`, langkah E).
- **Migrasi baru** `20261115000100_media.sql` (fungsi pemakaian gambar dan daftar pustaka): jalankan `npm run db:push` sebelum push ke GitHub.
- Tes: 74 unit, 35 database, 43 E2E. E2E memakai Cloudinary tiruan yang memeriksa tanda tangan unggah dan hapus seperti Cloudinary asli.

## v0.2.0 · 13 November 2026 · Newsroom inti (Rencana 2)

- **Articles:** daftar dengan tab status dan jumlahnya, cari (judul, alamat, penulis), filter rubrik dan penulis, 25 baris per halaman, dan aksi massal (Publish, Unpublish, Archive, Delete) yang menyebut artikel mana yang belum siap terbit dan kenapa.
- **Editor artikel:** judul, standfirst, isi dengan editor blok (H2, H3, tebal, miring, tautan, daftar, kutipan, pemisah, tabel, Pull quote, Key figures, Editor's note, video YouTube yang baru dimuat setelah diklik, kartu Read more), rubrik, jenis, label, breaking, penulis berurutan, tag, artikel terkait, dan sumber.
- **Alur status:** Draft → In review → Published atau Scheduled (tanggal dan jam WIB) → Archived, dengan satu tombol utama per status. Unpublish, Archive, dan Delete meminta konfirmasi. Artikel terbit tidak bisa dihapus sebelum dibatalkan terbitnya.
- **Aturan terbit:** judul, alamat, rubrik, minimal satu penulis, standfirst, dan isi minimal 150 kata. Yang kurang ditulis di kolomnya. Aturan gambar utama menyusul bersama pustaka media (v0.3.0).
- **Autosave** setiap 10 detik untuk Draft dan In review; artikel terbit disimpan lewat tombol Update (dengan sakelar Major update). Ctrl/Cmd+S menyimpan. Simpan dari jendela lama ditolak dengan pesan "This article changed in another window".
- **Riwayat versi:** 50 versi terakhir per artikel, bisa dilihat dan dipulihkan (keadaan sekarang disimpan dulu sebagai "Before restore").
- **Pratinjau** artikel dalam tata letak artikel situs, termasuk versi lama dari riwayat.
- **Sections, Tags, Authors:** buat, ubah, hapus (diblokir bila masih dipakai), urutan navigasi rubrik, tautan profil penulis.
- **Redirect otomatis 308** bila alamat artikel terbit berubah (slug atau rubrik), atau slug rubrik, tag, dan penulis berubah. Rantai redirect dipendekkan.
- **Dashboard:** Published today, In review, Scheduled (dan jadwal berikutnya), Drafts, artikel terbaru, status sistem.
- **Migrasi baru** `20261114000100_newsroom_core.sql`: jalankan `npm run db:push` sebelum push ke GitHub.
- Tes: 59 unit, 32 database, 35 E2E. E2E kini memakai Supabase tiruan yang menjalankan SQL sungguhan di PostgreSQL lokal, jadi RLS dan fungsi database ikut teruji.
- Perbaikan: peringatan `turbopack.root` di `npm run dev` hilang.

## v0.1.1 · 13 November 2026 · Satu proyek Supabase

- Permintaan pemilik: cukup **satu** proyek Supabase (`presscompass`) untuk produksi, deploy Preview Vercel, dan komputer Anda.
- Pengaman lingkungan diganti pengaman proyek: aplikasi menolak berjalan bila kunci Supabase bukan milik proyek PressCompass (misalnya kunci point.lat) atau migrasi belum diterapkan.
- Migrasi baru `20261113000200_single_project.sql` (hanya mengganti penanda di `app_meta`).
- Dashboard menulis "Deployment: Production" atau "Preview or local".
- Panduan pemasangan disederhanakan untuk satu proyek.

## v0.1.0 · 13 November 2026 · Fondasi (Rencana 1)

- Proyek Next.js 16.4.6 dengan npm dan Node 26, tanpa Docker.
- Token desain, font Newsreader dan IBM Plex (di-host sendiri), logo utama (simbol + logotype satu baris), ikon, dan tombol dari design system. Tema terang dan gelap mengikuti perangkat.
- Skema Supabase v1: rubrik, tag, penulis, media, artikel (dengan penulis, tag, terkait, dan riwayat versi), halaman, tata letak, redirect, staf, dan penanda lingkungan. Row Level Security di semua tabel: pembaca hanya melihat konten terbit, hanya staf yang menulis.
- Newsroom: halaman masuk di `/newsroom/login`, dashboard pemeriksaan fondasi, dan keluar. Hanya akun di tabel `staff` yang bisa masuk.
- Penjaga lingkungan: deploy Preview yang tersambung ke Supabase produksi (atau sebaliknya) menolak berjalan.
- Halaman depan sementara "Launching soon", tidak diindeks mesin pencari sampai peluncuran.
- CI GitHub Actions: type check, lint, 19 tes unit, 15 tes database dan RLS, build, dan 20 tes E2E (dengan axe dan Supabase tiruan), semuanya tanpa Docker.
