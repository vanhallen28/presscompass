# Memasang versi baru PressCompass

Versi baru datang dengan salah satu dari dua cara:

- **Langsung di GitHub** (sejak v0.6.2): Claude mengirim commit ke `main`, Vercel men-deploy sendiri. Anda hanya memasang migrasi database bila ada (bagian 2) dan memperbarui folder di komputer (bagian 0).
- **Sebagai zip** `presscompass-vX.Y.Z.zip`: ikuti bagian 1 sampai 3.

Langkah tambahan khusus satu versi ditulis di pesan pengirimannya dan di `CHANGELOG.md`.

## 0. Versi yang sudah ada di GitHub: perbarui folder komputer

```bash
cd "$HOME/Documents/Virgiawan/website done/presscompass"
git pull origin main
npm ci
```

Jangan lagi menimpa GitHub dengan zip lama (`git push --force` dari folder versi sebelumnya akan menghapus commit yang sudah dikirim).

## 1. Ganti folder dengan versi baru

Folder lama disimpan sebagai `presscompass-lama` (beserta `.env`-nya), lalu `.env` disalin ke folder baru.

```bash
cd "$HOME/Documents/Virgiawan/website done"
rm -rf presscompass-lama
mv presscompass presscompass-lama
unzip -q "$(ls -t ~/Downloads/presscompass*.zip | head -1)"
cp presscompass-lama/.env presscompass/.env
cd presscompass
nvm use
npm ci
```

## 2. Terapkan migrasi database (bila versi itu membawanya)

`db:push` hanya menerapkan migrasi yang belum ada di proyek Supabase dan menanyakan konfirmasi dulu. Bila tidak ada yang baru, ia menulis `Remote database is up to date`.

```bash
npm run db:link -- --project-ref KODE_PROYEK
npm run db:push
```

`db:link` cukup sekali per folder baru (kode proyek ada di URL dashboard Supabase, 20 huruf). Jalankan `db:push` **sebelum** push ke GitHub, supaya situs live tidak berjalan dengan kode baru di atas skema lama.

**Tanpa terminal:** buka file migrasi baru di `supabase/migrations/` (namanya disebut di pesan pengiriman), salin seluruh isinya, lalu di Supabase buka **SQL Editor, New query**, tempel, **Run**. Hasil yang benar: `Success. No rows returned`. Migrasi sejak v0.6.2 aman dijalankan dua kali, jadi `npm run db:push` sesudahnya tidak bermasalah.

## 3. Kirim ke GitHub (Vercel deploy otomatis)

Pesan pengiriman memuat perintah siap tempel dengan nomor versinya. Bentuk umumnya (ganti `vX.Y.Z`):

```bash
git commit --amend --no-edit --reset-author
git tag -f -a vX.Y.Z -m "PressCompass vX.Y.Z"
git push origin main
git push origin vX.Y.Z
```

- `--reset-author` menjadikan commit terakhir milik Anda, karena Vercel hanya men-deploy commit yang penulisnya anggota tim Vercel Anda. Tag dibuat ulang supaya menunjuk commit hasil amend.
- Bila `git push origin main` ditolak (`rejected`, `fetch first` atau `non-fast-forward`), GitHub masih memegang commit yang Anda ubah di versi sebelumnya. Kiriman zip selalu berisi riwayat lengkap, jadi aman menimpanya: `git push --force origin main`.
- Cek versi terpasang: `git describe --tags`.

## Bila ada masalah

| Gejala | Jalan keluar |
|---|---|
| `db:push`: `Cannot find project ref. Have you run supabase link?` | jalankan `npm run db:link -- --project-ref KODE_PROYEK` dulu |
| Keychain Mac menanyakan password "Supabase CLI" | isi password login Mac, pilih **Always Allow** |
| Halaman Newsroom menulis "This page could not load" setelah update | migrasi belum diterapkan: jalankan `npm run db:push`, lalu muat ulang |
| Unggah gambar menulis "Cloudinary is not connected yet" | isi kredensial Cloudinary di `.env` dan Vercel (`docs/ops/setup.md`, langkah E) |
| Deploy Vercel diblokir karena penulis commit | jalankan langkah 3 lagi (amend dengan `--reset-author`, lalu push) |
