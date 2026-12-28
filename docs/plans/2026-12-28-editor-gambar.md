# Editor gambar di dalam artikel (v0.6.3)

**Permintaan pemilik (28 Desember 2026):** "sekarang di dalam artikel editor tambahkan editor gambar di dalam artikel, jadi jika di sebauh artikel ada kebutuhan penambahan gambar di dalam artikel nya sediakan itu". Pilihan pemilik: **Edit gambar di editor**, **Gambar tampil apa adanya**, dan **Seret, lepas, tempel**. Galeri tidak dipilih. Dikirim seperti v0.6.2: langsung ke `main` di GitHub (Vercel deploy sendiri). Tidak ada migrasi SQL.

**Tujuan:** gambar di isi artikel bisa ditambah dengan menyeret atau menempel file, tampil di editor seperti di situs, dan bisa dipotong, diputar, dibalik, diberi titik fokus, ukuran tampil, dan tautan, tanpa mengubah file di Cloudinary.

## Keputusan

| Hal | Keputusan | Alasan |
|---|---|---|
| Tempat suntingan | Disimpan per blok gambar di isi artikel (`attrs.edit`), bukan di tabel `media` | Satu gambar bisa dipakai di beberapa artikel dengan potongan berbeda; file asli di pustaka tetap utuh |
| Model suntingan | `rotate` (0, 90, 180, 270, searah jarum jam) lalu `flip` (cermin kiri-kanan); `crop` dan `focus` dalam bagian 0..1 dari gambar yang sudah diputar | Dua angka mencakup 8 arah gambar; potongan tetap benar apa pun ukuran yang dikirim Cloudinary |
| Pengiriman | Transformasi Cloudinary berantai: `a_90/a_hflip/c_crop,x_,y_,w_,h_/c_limit,w_N,f_auto,q_auto` | Gambar sudah terpotong dari CDN, `width`/`height` benar (CLS 0), srcset tidak melebihi lebar potongan |
| Ukuran tampil | Column (680 px), Wide (lebih lebar dari kolom; ke kiri bila ada kolom Related), Full (selebar layar, tinggi maks 85% layar, dipotong di titik fokus), Left dan Right (mengapung di samping teks mulai 721 px, maks 320 px) | Pilihan yang lazim di situs berita; di HP semua kembali selebar kolom |
| Tautan gambar | Alamat lengkap `https://…` atau alamat situs `/…`; tautan luar diberi `rel="noopener"` | Sama dengan aturan tautan di teks |
| Editor | Gambar tampil apa adanya (potongan, ukuran, mengapung) dengan bilah alat saat diklik: Edit image, Column/Wide/Full/Left/Right, Alt text, Link, Replace, hapus; keterangan diketik langsung di bawah gambar | Pemilik memilih "Gambar tampil apa adanya" |
| Dialog Edit image | Putar kiri/kanan, balik horizontal/vertikal, bentuk potongan (Free, Original, 16:9, 4:3, 3:2, 1:1, 4:5), kotak potong yang bisa diseret (juga dengan tombol panah; Shift + panah mengubah ukuran), titik fokus, Reset; ukuran hasil dalam piksel dan peringatan bila di bawah 1.200 px untuk Wide/Full | Kebutuhan sunting dasar tanpa aplikasi lain |
| Alt text | Tetap milik gambar (satu alt per gambar, disimpan ke pustaka Media); gambar tanpa alt diberi tombol merah "No alt text: add it before publishing" | Aturan terbit v0.3.0 tidak berubah |
| Seret, lepas, tempel | File gambar yang diseret ke teks atau ditempel (Cmd+V) langsung diunggah ke Cloudinary (beberapa sekaligus, berurutan, dengan persen) dan ditaruh setelah paragraf tempat dilepas; gagal unggah ditulis di atas editor | Pemilik memilih "Seret, lepas, tempel"; jalur unggah sama dengan pustaka Media (bertanda tangan, dibaca ulang dari Admin API) |
| Artikel lama | Blok gambar tanpa `size`, `link`, `edit` dibaca sebagai Column, tanpa tautan, tanpa suntingan | Tidak perlu migrasi data |

## Tugas (sudah dikerjakan)

1. Model murni `src/lib/doc/image.ts` (ukuran, suntingan, operasi putar/balik yang ikut memindahkan potongan dan fokus, rantai transformasi, ukuran hasil, potongan per rasio, seret kotak potong) dan tes `tests/unit/image-edit.test.ts`.
2. Skema, `sanitize.ts`, `CloudImage` (`edit`), `editedImageSources()` di `src/lib/media/url.ts`, `ArticleBody` dan CSS situs untuk lima ukuran; `body { overflow-x: clip }` supaya gambar Full tidak menimbulkan gulir samping.
3. Node view Tiptap `ImageView.tsx` (gambar apa adanya, bilah alat, dialog Alt text dan Link, Replace) dan dialog `ImageEditDialog.tsx`.
4. Seret, lepas, tempel di `BodyEditor.tsx` (placeholder unggah, progres, galat).
5. Cloudinary tiruan memahami rantai transformasi. Tes E2E baru di `tests/e2e/media.spec.ts`: seret dan tempel dua gambar, potong 1:1, putar, Wide, tautan, simpan, pratinjau.
