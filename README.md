# Update Status Aktivasi PIP - Kec. Bruno

Aplikasi web untuk membantu SD Negeri di Kecamatan Bruno melakukan update data status aktivasi PIP.

## Fitur

- 📊 **Dashboard Statistik** - Total siswa, sudah aktivasi, dalam proses, belum aktivasi
- 🏫 **Filter per Sekolah** - 28 sekolah tersedia dengan jumlah siswa masing-masing
- 🔍 **Pencarian** - Cari siswa berdasarkan nama atau NISN
- ✏️ **Edit Status** - Update status aktivasi per siswa
- 💾 **Auto-save** - Data tersimpan otomatis di browser (localStorage)
- 📤 **Export/Import JSON** - Backup dan transfer data antar pengguna
- 🖨️ **Print** - Cetak data per sekolah

## Cara Deploy ke Vercel

1. Push folder ini ke GitHub repository
2. Login ke [Vercel](https://vercel.com)
3. Klik "New Project" > Import dari GitHub
4. Pilih repository > Deploy

## Penggunaan

1. Pilih sekolah dari dropdown filter
2. Klik tombol "Edit" pada baris siswa
3. Pilih status dan isi catatan
4. Klik "Simpan"

## Data

Data awal berisi 407 siswa dari 28 sekolah di Kecamatan Bruno.
Untuk mengupdate data master, edit file `data/pip_bruno.json`.
