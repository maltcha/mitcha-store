# Mitcha Store — redesign starter

## Isi folder
- `index.html`: homepage, cara order, metode pembayaran, sosial media
- `produk.html`: katalog dari Supabase, pencarian, filter, pilihan paket
- `cart.html`: keranjang, form pemesan, checkout WhatsApp
- `pesanan.html`: riwayat order lokal pada perangkat pelanggan
- `config.js`: konfigurasi Supabase
- `style.css`, `app.js`: stylesheet dan fungsi bersama
- `assets/`: tempat file maskot

## Cara pasang
1. Upload seluruh isi folder ini ke repository Cloudflare Pages/GitHub.
2. Salin folder `assets` lama ke folder ini, terutama `assets/mascot.png`.
3. Pastikan `config.js` berisi URL dan publishable key project Supabase yang benar.
4. Pastikan tabel `products` dapat dibaca oleh publishable key melalui RLS policy yang sesuai.
5. Deploy ulang.

## Struktur data yang dipakai
Tabel `products` dibaca dengan kolom:
`id, name, category, description, note, packages, active`
`packages` diharapkan berupa array JSON. Tiap paket memakai `plan` atau `name`, dan `price`.

Keranjang menggunakan localStorage `mitcha_cart`, dengan properti:
`id, product, category, plan, package, price, qty`.

## Catatan penting
- Checkout membuka WhatsApp admin `628881780693`.
- Status riwayat pesanan pada `pesanan.html` hanya disimpan di localStorage perangkat pelanggan. Ini bukan status order real-time dari admin.
- Bagian metode pembayaran hanya menampilkan QRIS, DANA, dan transfer bank sebagai jenis metode; nomor rekening/akun tidak ditampilkan karena detailnya harus diberikan admin.
- Pastikan Supabase Row Level Security (RLS) aktif dan jangan pernah menaruh `service_role` key di frontend.
