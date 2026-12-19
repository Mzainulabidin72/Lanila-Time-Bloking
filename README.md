# Lanila Time Blocking (v0.1 core)
React + Vite + TypeScript + Tailwind 3 + Zustand (IndexedDB persistence via idb-keyval).

## Dashboard redesign
Versi saat ini menggunakan dashboard Ringkasan yang lebih padat dan premium:
- sapaan dinamis dan tanggal lokal Indonesia;
- lima KPI berdasarkan jadwal, tugas, dan sesi fokus nyata;
- linimasa harian dengan navigasi tanggal, status lewat/saat ini/mendatang, dan tautan ke Jadwal Saya;
- progres harian, tugas prioritas, aktivitas berikutnya, dan insight 7 hari;
- sidebar responsif tanpa menu integrasi ekosistem;
- status sinkronisasi cloud dengan indikator, detail error, dan retry manual.

## Sinkronisasi
Supabase bersifat optional. Pada login cloud pertama, data lokal dicadangkan lalu digabungkan dengan data server berdasarkan ID; data server tetap menjadi data utama untuk ID yang sudah ada. Perubahan ditulis ulang secara idempoten berdasarkan ID, sementara operasi yang gagal disimpan dalam antrean IndexedDB dan dikirim ulang saat online atau lewat tombol **Coba lagi**.
## Status - read first
This archive was generated in an environment WITHOUT network access: `npm install`, type check, tests and build were NOT run. No lockfile is included. Run `npm install` first and fix any type errors that appear.
## Commands
npm install, npm run dev, npm run typecheck, npm test, npm run build, npm run preview
## Implemented
Overview (metrics derived from state), Jadwal Saya (day view, validation, conflict warning without overwriting), Tugas, Mode Fokus (timestamp-based), dark mode, IndexedDB persistence, unit tests for validation/overlap/timer math, Supabase cloud mode (login, write-through sync of blocks/tasks/focus sessions) with migration supabase/migrations/001_tb_core.sql.
## Not yet implemented
Week/month/agenda views, drag/resize, recurrence, projects, routines, analytics, category CRUD, settings page, integration event layer, remaining tables, English localization, seed/demo data, favicon/app-icon set beyond a cropped logo mark.
## Env
Copy .env.example to .env and fill only the Supabase variables. Never put a service-role key in client code.

## Supabase (shared Lanila project)
Tables use the `tb_` prefix and reference `auth.users`; existing tables (profiles, categories, aset_*, lh_*, ...) are NOT touched.
1. Fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in `.env` (anon key only).
2. Run the `tb_` migrations in `supabase/migrations` in ascending version order, using the Supabase SQL Editor or the project's migration workflow. Do not run `001_core.sql` as a replacement for `001_tb_core.sql`.
3. Restart `npm run dev`. Sidebar shows "Cloud" and login is required; without env vars it stays in "Mode lokal".
user_id is set by the database (default auth.uid()) and enforced by RLS; the client never sends it.
Not wired yet: tb_categories (table exists, UI uses fixed categories), offline queue/retry, one-time import of old local data (cloud login replaces local data with remote data).
Verify RLS after applying: sign in as two users and confirm each sees only their own rows.

## Autentikasi (v0.2)
Routes: /login, /register, /forgot-password, /reset-password. Semua route privat dilindungi (redirect ke /login dan kembali ke tujuan semula). Sesi dikelola SDK Supabase (tidak ada token manual di localStorage). Logout membersihkan data aplikasi di memori dan IndexedDB.
Setup: di Supabase Dashboard > Authentication > URL Configuration, tambahkan `http://localhost:5173/reset-password` dan URL produksimu ke Redirect URLs. Jalankan migrasi 001 lalu 002 (`002_tb_task_due.sql`, hanya menambah kolom).
Checkbox "ingat saya" sengaja tidak ada: SDK Supabase menyimpan sesi persisten secara default.
## Akun bersama
Tabel `aset_*`, `lh_*`, `transactions`, dll. terlihat berada dalam satu project Supabase, sehingga `auth.users` dipakai bersama. Belum terverifikasi: apakah aplikasi Lanila lain memakai URL + anon key yang sama dan bagaimana `profiles` terhubung ke `auth.users`. Time Blocking sendiri berdiri mandiri (tidak ada halaman/tautan integrasi).

## Belum dikerjakan
Toast, jeda istirahat Pomodoro, kategori kustom, impor data lokal lama ke cloud, antrean offline, dropdown/profil di mobile selain menu akun, uji integrasi RLS otomatis.

## Tema (v0.3)
Satu sistem: `src/lib/theme.tsx` (ThemeProvider) + `src/lib/themeCore.ts` (logika murni, ada tes). Mode: Terang / Gelap / Sistem; kunci tunggal `lanila-theme` di localStorage (preferensi ringan). Skrip kecil di `index.html` memasang kelas `dark` sebelum React dimuat agar tidak berkedip. Mode Sistem mengikuti perubahan OS secara langsung. Warna memakai CSS variables (`--bg`, `--surface`, `--elevated`, `--text`, `--muted`, `--line`, `--accent`) di `src/index.css`, dipetakan ke Tailwind (`bg-surface`, `text-muted`, dst). Flag tema lama di store Zustand sudah dihapus.
Kontrol tema: sidebar/drawer, header mobile, halaman login/daftar/lupa sandi, dan Pengaturan.
## Rute auth
/login, /register, /forgot-password, /reset-password, /auth/callback (verifikasi email). Tambahkan `http://localhost:5173/auth/callback` dan `/reset-password` (serta URL produksi) ke Supabase > Authentication > URL Configuration > Redirect URLs.
Tidak dibuat: opsi "ingat sesi" (SDK menyimpan sesi persisten secara default), persetujuan syarat/privasi (halamannya belum ada), mode mock auth. Belum ada halaman Analitik/Proyek/Kalender bulan, jadi grafik dan kalender penuh belum diuji untuk tema.

## Jadwal Saya (v0.4)
Timeline harian dan grid mingguan (blok diposisikan menurut jam & durasi; blok tumpang tindih berdampingan; penanda waktu sekarang), ringkasan, filter (kategori/tugas/status/cari), dialog tambah/ubah (bottom sheet di mobile), dialog detail (selesai, ubah, duplikat, hapus dengan konfirmasi; tugas terkait tidak ikut terhapus), toast. Klik area kosong di grid untuk menambah blok pada jam itu.
Perhitungan (`src/lib/schedule.ts`): Total Terjadwal = gabungan durasi blok (tumpang tindih dihitung sekali); Waktu Kosong = (jam kerja x jumlah hari) - gabungan durasi dalam jam kerja; Konflik = jumlah pasangan blok yang bertabrakan. Ringkasan mengikuti filter. Jam kerja diatur di Pengaturan (disimpan lokal, bukan di Supabase). Rentang timeline otomatis melebar bila ada blok di luar jam kerja.
Persistensi: sama seperti sebelumnya (IndexedDB + Supabase bila dikonfigurasi). Jalankan `003_tb_block_details.sql` agar deskripsi, catatan, dan prioritas blok ikut tersimpan di cloud (hanya menambah kolom).
Batasan: tanggal memakai zona waktu browser (belum ada pengaturan zona waktu); status "dibatalkan" dan filter proyek belum ada (proyek belum dibuat); tidak ada drag/resize; klik-area-kosong hanya untuk mouse/sentuh (lewat keyboard gunakan tombol Tambah Blok).

## Tugas (v0.5)
Ringkasan (Aktif / Jatuh tempo hari ini / Terlambat / Selesai; dihitung dari SEMUA tugas, bukan daftar terfilter; tugas selesai tidak pernah dianggap terlambat), tambah cepat + dialog tambah/ubah, cari (judul/deskripsi/catatan), filter status/prioritas/tenggat, urutan, pengelompokan (prioritas/tenggat), pesan kosong sesuai filter, detail tugas dengan blok terkait, duplikat, hapus dengan konfirmasi.
Jadwalkan: dialog tanggal/mulai/durasi (default = estimasi), deteksi bentrok (harus disetujui eksplisit), membuat blok dengan `taskId`. Satu tugas boleh punya banyak blok. Menjadwalkan atau menyelesaikan blok TIDAK menyelesaikan tugas. Id blok dibuat sekali per dialog dan `addBlock` idempoten, jadi percobaan ulang tidak menggandakan blok. Status "terjadwal" diturunkan dari blok yang ada (tidak disimpan di tugas).
Kebijakan hapus tugas: blok terkait DIPERTAHANKAN dan hanya dilepas dari tugas (di DB: FK `on delete set null`). Hapus blok tidak menghapus tugas.
Skema: jalankan `004_tb_task_details.sql` (hanya menambah kolom description dan notes). Tugas lama tetap utuh; status `inbox` lama ditampilkan sebagai "Belum selesai".
Batasan: belum ada proyek/tag (jadi tidak ada filter proyek); urutan "terbaru" memakai waktu dibuat (tugas lama tanpa waktu dianggap paling lama).

## Mode Fokus (v0.6)
Engine: `src/lib/focusTimer.ts` (fungsi murni + tes) dan `src/lib/useFocusEngine.ts` (dipasang SEKALI di Shell, jadi sesi selesai di halaman mana pun). Sisa waktu SELALU dihitung dari cap waktu (`endsAt`) atau sisa tersimpan saat dijeda; tab tidak aktif tidak menambah waktu. Sesi aktif disimpan (IndexedDB) dan pulih setelah refresh; sesi yang sudah lewat saat aplikasi ditutup diselesaikan dengan waktu akhir sesuai rencana. Penyelesaian idempoten (id sesi unik; upsert ke Supabase berdasarkan id).
Aturan: Selesai = penuh. Akhiri Sesi = tercatat "Terputus" dengan durasi nyata; di bawah 60 detik TIDAK dicatat. Reset membuang sesi tanpa mencatat. Ganti mode saat berjalan meminta konfirmasi (sesi lama diakhiri sebagai terputus). Tugas tidak pernah otomatis selesai; ada tombol eksplisit + konfirmasi di ringkasan.
Statistik (dari riwayat nyata): Fokus Hari Ini = durasi nyata sesi fokus (selesai + terputus >=1 mnt, tanpa istirahat); Sesi Selesai = sesi fokus penuh; Target Harian dapat diatur; Streak = hari berturut-turut dengan >=1 sesi fokus selesai (hari ini atau kemarin sebagai ujung).
Notifikasi/suara: opsional, izin notifikasi HANYA diminta saat toggle diklik. Suara dibuka lewat klik pengguna (aturan autoplay); bila izin ditolak, pemberitahuan tetap muncul di dalam aplikasi. Pintasan: Spasi jeda/lanjut (tidak aktif saat mengetik atau dialog terbuka).
Skema: jalankan `005_tb_focus_sessions.sql` (hanya menambah kolom). Sesi lama tetap utuh (dianggap fokus selesai). `project_id` belum ada karena belum ada tabel proyek. Sesi lokal format lama dimigrasikan otomatis; sesi yang sedang berjalan di versi lama tidak dipulihkan.
Sidebar: bagian "Ekosistem Lanila" kini bisa dilipat dan sidebar bisa digulir agar kontrol bawah tidak terpotong.
Batasan: waktu bergantung pada jam sistem perangkat; belum ada integrasi Habits; notifikasi tidak muncul bila browser benar-benar ditutup.

## v0.7
Halaman Integrasi Lanila (`/integrasi`), pemeriksaan ekosistem, registri produk, dan bagian "Ekosistem Lanila" di sidebar dihapus. `/integrasi` kini diarahkan ke Ringkasan lewat rute catch-all. Migrasi dan tabel database TIDAK dihapus.

## Proyek, Rutinitas, Analitik (v0.8)
Sidebar: Ringkasan, Jadwal Saya, Tugas, Proyek, Mode Fokus, Rutinitas, Analitik; Pengaturan di bagian terpisah di bawah garis pemisah. Menu Integrasi/ekosistem tidak dikembalikan.
Proyek: buat, ubah, arsipkan/aktifkan kembali (tidak ada hapus, jadi tugas dan blok tidak pernah yatim). Tugas dan blok dihubungkan lewat field "Proyek" (blok juga mewarisi proyek dari tugasnya). Progres = tugas selesai / total tugas proyek (tanpa tugas = "belum ada tugas", bukan 0%). Status: Diarsipkan > Selesai (semua tugas selesai) > Terlambat (lewat tenggat) > Aktif. "Terjadwal" = total durasi blok proyek; "Fokus aktual" = sesi fokus yang dipilih untuk tugas proyek. Filter proyek tersedia di Tugas dan Jadwal Saya.
Rutinitas: template berisi blok waktu + hari berlaku (informasi, bukan pembatas). Terapkan ke tanggal: pratinjau bentrok DULU; blok bentrok tidak dicentang secara default dan harus dicentang eksplisit; jadwal lama tidak pernah ditimpa/dihapus. Id blok dibuat sekali per dialog sehingga ulang-klik tidak menggandakan. Menghapus rutinitas tidak menghapus blok yang sudah diterapkan.
Analitik (tanpa library grafik): filter 7 hari/30 hari/bulan ini/kustom (maks 366 hari). Terencana = jumlah durasi blok; Selesai (terjadwal) = durasi blok yang ditandai selesai (BUKAN waktu terukur); Fokus Aktual = durasi nyata sesi fokus; Tugas Selesai = tugas dengan tenggat dalam rentang (tugas belum menyimpan tanggal selesai); distribusi per kategori/proyek memakai durasi blok. Tanpa data: pesan kosong, tidak ada angka karangan. Grafik harian punya tabel data sebagai alternatif aksesibel.
Skema: jalankan `006_tb_projects_routines.sql` (tabel tb_projects dan tb_routines + kolom project_id nullable di tb_tasks/tb_time_blocks, RLS, FK komposit satu pemilik). Blok rutinitas disimpan sebagai jsonb di tb_routines. Hanya menambah struktur.
Catatan: ikon `chart-no-axes-combined` memerlukan lucide-react versi terbaru; bila import gagal, naikkan versi lucide-react di package.json.

## Mode Fokus v1.3
Halaman Fokus memakai timer deadline yang tetap akurat saat tab tidak aktif dan dipulihkan dari IndexedDB setelah refresh. Workspace menampilkan statistik dan tren dari sesi tersimpan, filter riwayat, pilihan tugas/proyek/tujuan, urutan Pomodoro, pengaturan auto-start, suara/notifikasi opsional, serta pintasan Spasi dan R. Animasi GSAP menghormati `prefers-reduced-motion` dan dibersihkan saat halaman dilepas. Sesi yang selesai tetap disinkronkan secara idempoten berdasarkan ID dan diantrekan lokal bila cloud sedang offline.

Untuk error struktur database, jangan menonaktifkan RLS atau mengabaikan pesan. Jalankan migrasi `001_tb_core.sql` sampai `011_tb_focus_session_schema_repair.sql` secara berurutan pada proyek Supabase. Khususnya, `006_tb_projects_routines.sql` membuat tabel proyek/rutinitas dan relasi pemilik, `008_tb_focus_project.sql` menambahkan relasi proyek pada sesi, dan migrasi 011 menambahkan kolom/constraint sesi yang diperlukan secara idempoten tanpa menghapus baris. Migration tidak dijalankan otomatis oleh aplikasi; terapkan melalui Supabase SQL Editor atau workflow migrasi proyek, lalu gunakan **Coba lagi**.

## Tugas v2 (v0.9)
Toolbar ringkas: cari, status, prioritas, tombol Filter (lanjutan: tenggat, proyek, rentang tenggat dari-sampai, pengelompokan daftar), urutan, dan pilihan tampilan Daftar/Papan. Filter aktif tampil sebagai chip yang bisa dihapus + Reset Filter; semua filter bekerja bersama (AND). Kartu statistik berikon dan bisa diklik untuk memfilter; hanya kartu yang benar-benar dipilih yang diberi cincin (tidak ada sorotan permanen). Klik kartu yang sama lagi untuk membatalkan.
Tampilan Papan memakai data yang sama dengan Daftar (kolom Belum Dimulai / Sedang Dikerjakan / Selesai): seret-dan-lepas (HTML5) + menu "Pindahkan" yang bisa diakses keyboard. Saat berpindah ke Papan, filter status "Aktif" otomatis menjadi "Semua status" agar kolom Selesai terlihat (dikembalikan saat kembali ke Daftar bila belum diubah manual). Pilihan tampilan disimpan di localStorage (`lanila-tasks-view`, preferensi ringan).
Aksi cepat per tugas (menu titik tiga): Ubah, Ubah prioritas/tenggat/proyek, Mulai dikerjakan / Kembalikan ke Belum dimulai, Duplikat, Hapus (konfirmasi). Tambah cepat menolak judul kosong dan mengabaikan kiriman ganda identik dalam 2 detik.
Hubungan dengan Jadwal: baris/kartu menampilkan "Terjadwal · tanggal jam (+n)" dan tautan ke Jadwal Saya pada tanggal itu (`/jadwal?tanggal=YYYY-MM-DD`). Dialog Jadwalkan menolak blok identik (tugas+tanggal+waktu sama). Menyelesaikan tugas TIDAK mengubah atau menghapus blok terkait; riwayat jadwal tetap utuh. Hubungan dengan Proyek: pilih proyek di form/aksi cepat, filter proyek, chip proyek (tautan ke /proyek); bila belum ada proyek tersedia tautan "Buat proyek".
Skema: jalankan `007_tb_task_start_date.sql` (hanya menambah kolom start_date + constraint start<=tenggat; data lama utuh). Label status "Belum selesai" diganti "Belum dimulai" di seluruh aplikasi.

## Proyek v2 (v1.0)
Halaman Proyek menampilkan statistik total, aktif, selesai, dan progres tugas seluruh proyek. Filter status, pencarian, serta urutan terbaru/terlama/progres/tenggat dapat digunakan bersamaan. Kartu proyek menampilkan progres tugas nyata, prioritas, tanggal mulai, tenggat, sisa hari, dan aksi detail/ubah/arsip/hapus. Halaman detail menampilkan tugas yang terhubung, linimasa blok waktu, progres, dan ringkasan fokus/terjadwal.
Aturan progres: tugas selesai / seluruh tugas proyek; tanpa tugas progres tidak tersedia pada kartu dan dihitung 0% pada statistik agregat. Status tampilan: Diarsipkan > Selesai (semua tugas selesai dan setidaknya satu tugas) > Terlambat > Aktif; filter "Aktif" mencakup yang terlambat.
Mode Fokus: tombol Fokus di proyek membuka `/fokus?tugas=<id>` (tugas terpilih; kamu tetap menekan Mulai). Sesi fokus kini menyimpan `projectId` saat dimulai (riwayat tidak berpindah proyek bila tugas dipindah). Sesi lama tanpa projectId dihitung lewat proyek tugasnya.
Hapus proyek: tugas, blok, dan sesi TIDAK dihapus, hanya dilepas (lokal dan FK `on delete set null`); dialog menawarkan "Arsipkan saja". Nama proyek duplikat ditolak.
Skema: jalankan migrasi `006_tb_projects_routines.sql`, `007_tb_task_start_date.sql`, `008_tb_focus_project.sql`, `009_tb_routines_v2.sql`, dan `010_tb_project_details.sql` sesuai urutan (semua bersifat aditif; data proyek/tugas/blok lama tidak dihapus). Migrasi 006 membuat `tb_projects`/`tb_routines`, menambahkan `project_id` pada tugas/blok, serta RLS dan foreign key komposit satu pemilik. Migrasi 008 menambahkan relasi proyek pada sesi fokus; 010 menambahkan metadata proyek `start_date`, `priority`, dan `icon`.
Pemeriksaan read-only pada proyek Supabase yang dikonfigurasi menemukan `tb_projects` dan `tb_routines` belum ada serta kolom `project_id` belum ada pada `tb_tasks`, `tb_time_blocks`, dan `tb_focus_sessions`. Aplikasi tidak dapat membaca proyek hingga migrasi yang tertunda di atas diterapkan; jangan mengganti tabel atau menonaktifkan RLS.

## Rutinitas v2 (v1.1)
Header dengan statistik yang dihitung dari rutinitas dan blok tersimpan; bila belum ada rutinitas tampil empty state + 3 langkah cara kerja; bila ada: pencarian, filter Semua/Aktif/Dijeda/Diarsipkan, kategori, pengurutan, kartu responsif, dan kalender mingguan yang mengikuti hari/rentang tanggal serta menampilkan jadwal tumpang tindih berdampingan. Kartu: nama, deskripsi, kategori, status, hari berulang, waktu/durasi, kaitan proyek/tugas, jadwal berikutnya, terakhir diterapkan; aksi: Terapkan, Detail, Ubah, Duplikat, Jeda/Aktifkan, Arsipkan/Pulihkan, Hapus.
Form: info dasar (nama, deskripsi, kategori, warna), jadwal (hari berulang, berlaku mulai/sampai, aktif), aktivitas (nama, mulai, selesai ATAU durasi, kategori blok, deskripsi, proyek/tugas, urutkan naik/turun, hapus, urutkan waktu). Waktu tumpang tindih antar aktivitas hanya diberi peringatan (boleh disimpan). Rutinitas dijeda atau diarsipkan tidak bisa diterapkan.
Terapkan: pilih satu atau banyak tanggal (maks 31; tombol cepat "Minggu ini" / "7 hari ke depan" mengikuti hari berlaku), pratinjau per tanggal. Tiap aktivitas ditandai Bentrok (tidak dicentang, harus dicentang eksplisit), Sudah diterapkan (tidak dicentang), atau Tidak ada bentrok. Duplikat dideteksi lewat sumber (`routineId` + `routineBlockId` di blok) atau judul+waktu identik pada tanggal yang sama. Id blok stabil per (tanggal, aktivitas) sehingga klik ulang tidak menggandakan. Jadwal lama tidak pernah ditimpa/dihapus. Peringatan hari/rentang tanggal tidak memblokir.
Detail: timeline vertikal berurutan + total durasi, proyek terkait, aksi Terapkan/Ubah. Hapus rutinitas tidak menghapus blok yang sudah diterapkan (hanya dilepas dari rutinitas).
Skema: jalankan `009_tb_routines_v2.sql` dan `012_tb_routines_archive.sql` (aditif; migrasi terbaru menambahkan status arsip default false). Rutinitas lama tetap utuh. Aktivitas disimpan di kolom jsonb `blocks`, termasuk tautan proyek/tugas; tautan yang sudah tidak tersedia dilewati saat diterapkan. Tabel rutin tetap memakai kebijakan RLS `auth.uid()` yang dibuat oleh migrasi 006.

## Autentikasi & Supabase (v1.2)
Konfigurasi: salin `.env.example` ke `.env.local` (sudah di-ignore git lewat `.env.*`). Hanya kunci PUBLIK anon yang boleh dipakai di frontend. Klien (`src/lib/supabase.ts`) menolak kunci `service_role`/`sb_secret_` (klien tidak dibuat) dan menampilkan peringatan di halaman masuk/daftar bila kunci tampak rusak (tanpa klaim `role`, `exp` <= `iat`, kedaluwarsa, bukan JWT). Pemeriksaan ini tidak menghubungi server dan tidak bisa memverifikasi tanda tangan; satu-satunya bukti kunci berfungsi adalah login yang berhasil. Tanpa variabel env aplikasi tetap berjalan di mode lokal (berbeda dari saran awal yang melempar error).
Alur: /login, /register (wajib centang Syarat & Ketentuan; waktu persetujuan disimpan di metadata akun `terms_accepted_at`), /forgot-password, /reset-password, /auth/callback, /syarat-ketentuan (draf templat, perlu ditinjau ahli hukum). Opsi "ingat saya" tidak ada: SDK menyimpan sesi persisten secara default.
Sidebar: menu akun (avatar inisial, nama, email) dengan Profil Saya, Pengaturan Akun, Keluar. Profil: nama disimpan di metadata auth (`full_name`). Tabel `profiles` yang sudah ada TIDAK diubah atau dibuat ulang karena kolomnya belum diaudit; jalankan `supabase/audit_and_rls.sql` (hanya SELECT) untuk melihat kolom profiles, status RLS, dan semua kebijakan, lalu putuskan apakah perlu trigger sinkronisasi profil.
Data lokal lama: pada login cloud pertama di perangkat ini, isi penyimpanan lokal DICADANGKAN (IndexedDB `lanila-local-backup`, union berdasarkan id) sebelum data server ditampilkan. Pengaturan > Data lokal: "Impor ke akun saya" (urutan induk dulu, tautan yatim dibuang, id sama diperbarui bukan digandakan) dan "Hapus cadangan lokal" (manual). Logout membersihkan data di layar tetapi tidak menghapus apa pun di database.
Isolasi data: semua tabel `tb_*` memakai RLS dengan `auth.uid()` dan `user_id` diisi database. Tabel lain di project bersama (aset_*, lh_*, transactions, dll.) belum diaudit di sini; periksa lewat `audit_and_rls.sql`.
