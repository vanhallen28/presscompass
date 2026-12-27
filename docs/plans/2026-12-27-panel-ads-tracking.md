# Panel Ads & tracking lengkap (v0.6.2)

**Permintaan pemilik (27 Desember 2026):** "sekarang di halaman admin tolong tambahkan panel iklan dan ads lengkap seperti yang saya kirimkan di gambar", dengan tangkapan layar panel **Iklan & Ads** di titikkembali.id/admin/iklan. Lalu: "langsung update perubahan nya di repo github dan push di versel, untuk bagian sqlnya biar saya yang pasangkan jika ada".

**Tujuan:** satu panel di Newsroom untuk semua pixel, tag, event konversi, verifikasi domain, persetujuan cookie, AdSense, dan banner sponsor, disusun seperti tangkapan layar (menu bagian di kiri, satu bagian di kanan, bilah simpan di bawah, tombol Laporan), semua teks berbahasa Inggris.

## Keputusan

| Hal | Keputusan | Alasan |
|---|---|---|
| Bentuk halaman | Satu form untuk semua bagian; menu bagian berupa tab (panah atas/bawah, Home, End); bagian yang terbuka disimpan di alamat (`#google`) | Satu Save menyimpan perubahan di beberapa bagian sekaligus; reload kembali ke bagian yang sama |
| Bilah simpan | "Saved 27 Dec · 15:49 · live on the site" (WIB), "You have changes that are not saved yet", atau pesan gagal; peringatan browser bila keluar dengan perubahan belum disimpan | Sama dengan tangkapan layar; Save tidak lagi redirect, jadi bagian tetap terbuka |
| Penyimpanan ID | Tiga kolom JSON baru di `ad_settings` (`tracking`, `verification`, `events`) dengan fungsi pemeriksa SQL per kolom; Meta Pixel tetap di kolomnya | Database menolak apa yang ditolak Newsroom, tanpa 20 kolom baru |
| Platform | Google Analytics 4, Tag Manager, Google Ads, Meta, TikTok, LinkedIn, X, Pinterest, Snapchat, Microsoft Clarity, Microsoft Advertising (UET), Reddit | Platform iklan dan analitik yang umum di Indonesia dan untuk pembaca berbahasa Inggris |
| Kode pasang | Kode dasar resmi tiap platform dengan ID yang sudah diperiksa pola ketat; pemilik boleh menempel seluruh kode pasang, ID diambil darinya | Tidak ada kode tempelan bebas untuk pixel; salah salin terdeteksi |
| Persetujuan | Semua pixel baru dimuat setelah Accept all (atau langsung bila persetujuan dimatikan); Clarity diberi `consentv2` granted; cookie semua platform dihapus saat persetujuan ditarik | Sama dengan aturan v0.5.0 (UU PDP, EEA) |
| Pindah halaman tanpa muat ulang | Meta, TikTok, LinkedIn, Pinterest, Snapchat, Reddit, Google Ads, GTM diberi tahu oleh `navigated()`; GA4 (enhanced measurement), UET (`enableAutoSpaTracking`) dan Clarity menghitung sendiri | Mencegah kunjungan terhitung dua kali |
| Event konversi | Lima aksi tetap: membuka artikel, membaca sampai akhir, mencari, membagikan, klik banner sponsor; nama event standar tiap platform bila ada, nama khusus bila tidak; label/ID konversi Google Ads, LinkedIn, X per aksi | Aksi yang memang ada di situs berita; tanpa data pembaca |
| Banner sponsor | Tabel `sponsor_banners` (gambar dari Media, gambar HP opsional, tautan, tempat, tanggal WIB, sakelar) dan `sponsor_stats` (tayangan dan klik per hari, WIB) | Penjualan langsung tanpa jaringan iklan |
| Banner dan slot | Banner live menggantikan slot di tempat yang sama; dua banner live di satu tempat: yang mulai terakhir | Kesepakatan langsung didahulukan |
| Banner dan persetujuan | Banner tampil tanpa menunggu persetujuan; dihitung lewat `/api/sponsor` tanpa cookie; tautan `rel="sponsored"` | Hanya gambar dan tautan pihak pertama; sesuai pedoman Google untuk tautan berbayar |
| Hitungan | Hanya di Vercel Production atau build produksi lokal (bukan Preview atau `next dev`, yang memakai database sama); bot tidak dihitung; berakhir 10 menit masih dihitung (halaman dicache) | Angka tidak tercemar uji coba |
| Jadwal banner | Cron 5 menit membandingkan daftar banner live dengan app_meta `sponsor_live` dan menyegarkan situs bila berubah | Halaman situs dicache berjam-jam |
| Laporan | Halaman Report: total, grafik per hari (komponen Chart situs), tabel per banner, tautan dasbor tiap platform yang terpasang | Angka pembaca dan pendapatan iklan ada di dasbor platform |
| "Khusus akun master" | Tidak dipakai | Newsroom hanya punya satu peran (owner) |
| Migrasi | `20261227000100_ads_tracking.sql`, aman dijalankan dua kali; situs dan panel tetap berjalan sebelum migrasi dipasang (panel memberi peringatan) | Pemilik memasang SQL sendiri, mungkin lewat SQL Editor |

## Tugas (sudah dikerjakan)

1. Migrasi: fungsi pemeriksa JSON, kolom baru, `sponsor_banners`, `sponsor_stats`, RLS, `sponsor_is_live()`, `site_ads()` baru, `sponsor_count()`, `sponsor_report()`, `media_usage()` dan `newsroom_media()` menghitung banner. Tes `tests/db/ads-tracking.test.ts`.
2. Modul: `src/modules/ads/tracking.ts`, `events.ts`, `banners.ts`, `schedule.ts`; `validate.ts`, `types.ts`, `queries.ts`, `actions.ts` diperluas. Tes `tests/unit/ads-tracking.test.ts`.
3. Newsroom: `AdsPanel`, `AdsSections`, `sections.ts`, `BannerForm`, halaman banner baru dan ubah, Report; menu Site menjadi **Ads & tracking**.
4. Situs: `pixels.ts`, `track.ts`, `TrackEvent`, `SponsorBanner`, `SponsorLink`, `/api/sponsor`, `AdRuntime`, `AdSlot`, artikel, cari, tombol bagikan, teks banner cookie, tag verifikasi.
5. Cron, `npm run check`, dokumentasi (setup langkah D dan H, update.md, CHANGELOG, README, spesifikasi, `CLAUDE.md`).
6. E2E `tests/e2e/ads.spec.ts`: panel baru, kesalahan ID, pixel dan event setelah persetujuan, banner sponsor tampil tanpa persetujuan, hitungan tayangan dan klik, laporan.

## Hasil

- Unit 192, database 67, E2E 72 lulus (30 dilewati sengaja). Build berhasil.
- Cek visual: panel di layar lebar dan HP (menu menjadi baris geser), form banner, Report.
