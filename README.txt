MITCHA STORE — ORIGINAL REDESIGN
Konsep visual: Matcha Garden × Strawberry Cream.
Tidak menggunakan motif gingham atau susunan visual referensi. Warna, layout, dan copywriting dibuat ulang agar lebih punya identitas Mitcha Store.

Isi:
- index.html: homepage
- produk.html: katalog dan detail paket
- cart.html: keranjang dan checkout WhatsApp
- pesanan.html: riwayat order lokal pada perangkat
- style.css: desain responsif
- app.js: fungsi katalog, paket, cart, checkout, dan riwayat
- config.js: konfigurasi Supabase (pertahankan key publishable/anon yang sudah kamu pakai)
- assets/mascot.png: gunakan folder assets milik repository kamu

Pemasangan:
1. Ekstrak ZIP.
2. Pastikan folder assets dari repository lama ikut disertakan (khususnya mascot.png).
3. Upload/replace file website di repository GitHub.
4. Jangan mengganti config.js dengan key service_role. Gunakan publishable/anon key.
5. Tunggu GitHub Pages selesai deploy lalu refresh website.
Catatan:
- Produk dibaca dari tabel Supabase `products` dengan kolom yang digunakan oleh app.js.
- Riwayat pesanan tersimpan di localStorage browser, bukan sinkron antarperangkat.
- Pembayaran tetap dilakukan setelah admin mengonfirmasi stok dan harga.
