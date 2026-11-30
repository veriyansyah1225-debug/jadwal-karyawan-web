# Penempatan Karyawan Bulanan — Feature Branch

## Tujuan
Memisahkan penempatan kandang karyawan dari master karyawan agar perubahan pada satu bulan tidak mengubah bulan lain. Jadwal tidak dikunci.

## Implementasi awal
- Tabel `public.employee_monthly_positions` dengan unique employee/year/month.
- Menu Admin **Penempatan Bulanan**.
- Mengelola karyawan aktif dengan JOB KANDANG.
- Dropdown kandang A1–A12.
- Menyalin bulan sebelumnya hanya untuk karyawan yang belum memiliki draft/penempatan.
- Untuk bulan berjalan, draft dapat diisi dari kandang master saat ini; admin perlu memeriksa sebelum menyimpan.
- Perubahan disimpan melalui upsert per employee/year/month.

## Integrasi jadwal
Jadwal yang ditampilkan menggunakan penempatan bulanan berdasarkan bulan pada tanggal awal filter jadwal. Untuk JOB KANDANG, jika data penempatan bulan tersebut belum tersedia, nomor kandang ditampilkan kosong agar tidak menyajikan kandang master saat ini sebagai data historis yang pasti. JOB non-KANDANG tetap menggunakan master employee.

## Batasan tahap pertama
Jika rentang tanggal jadwal melintasi lebih dari satu bulan, kolom kandang tetap mengikuti bulan pada tanggal awal filter. Untuk penggunaan normal per bulan, pilih filter bulan yang sesuai. Penempatan per tanggal dan pemindahan tengah bulan tidak termasuk tahap ini.

## Keamanan
Migration mengaktifkan RLS. SELECT mengikuti profile role dan department scope yang ada, serta admin_users; insert/update/delete dibatasi admin aktif. Fungsi trigger `updated_at` menggunakan `search_path` eksplisit dan hak EXECUTE dicabut dari PUBLIC, anon, serta authenticated.

## Jangan diterapkan ke production
Migration hanya berada di feature branch. Supabase production tidak diubah. Migration reconciliation yang sedang berlangsung harus selesai dan migration ini direview sebelum penerapan.
