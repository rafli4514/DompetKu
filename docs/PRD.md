# DompetKu — Product Requirements Document (PRD)

**Versi:** 1.0  
**Tanggal:** 25 November 2026  
**Status:** Draft untuk Persetujuan  
**Stack Target:** Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Auth, PostgreSQL, Storage, RLS) · n8n · Telegram Bot  
**Referensi Visual:** [DESIGN.md](../DESIGN.md) (Eclipse — `#000000`, `#ffffff`, `#a1fea0`)

---

## 1. Visi Produk & Latar Belakang Masalah

### Masalah yang Diselesaikan
Pengguna umum di Indonesia sering mengalami 4 hambatan saat mencoba mengatur keuangan pribadi:
1. **Malas mencatat harian:** Membuka aplikasi web/spreadsheet setiap habis jajan terasa merepotkan, sehingga catatan bolong dalam hitungan hari.
2. **Saldo tersebar di banyak tempat:** Uang terpecah di tunai, rekening bank, beberapa e-wallet (GoPay, OVO, Dana, ShopeePay), dan beberapa kartu kredit — sulit melihat posisi kekayaan bersih (*net worth*) yang sebenarnya.
3. **Buta arah pengeluaran:** Pengguna tahu uang habis, tetapi tidak tahu kategori atau kebiasaan mana yang paling menguras arus kas, maupun bagaimana menyusun alokasi dana yang sehat (dana darurat, investasi, tabungan tujuan).
4. **Lupa kewajiban & tagihan:** Jatuh tempo kartu kredit, tagihan berulang (kos, internet, langganan), serta utang/piutang pribadi sering terlewat.

### Visi DompetKu
Menjadi **terminal keuangan pribadi online-first** yang super ringan, tajam, dan terotomasi: pengguna bisa mencatat dari web maupun langsung lewat chat/foto struk di **Telegram (via n8n + AI)**, memantau seluruh akun & kalender grafik dalam satu tempat, dan mendapatkan panduan konkret untuk membangun kesehatan finansial.

---

## 2. Target Pengguna & Persona

- **Persona Utama (Pengguna Umum / Pekerja Muda / Mahasiswa / Freelancer):**
  - Memiliki 1–2 rekening bank, 2–3 e-wallet aktif, dan 0–2 kartu kredit.
  - Membutuhkan pencatatan super cepat (≤ 10 detik via teks/foto struk di Telegram atau web).
  - Ingin memahami pengeluaran mana yang paling berpengaruh, mengatur dana darurat & investasi, menabung untuk wishlist/goal tertentu, serta mencatat utang/piutang tanpa ribet.

---

## 3. Goals, Non-Goals, dan Anti-Goals

### Goals (Target Sukses)
- **Catat tanpa friksi:** Input transaksi via web, teks bahasa natural (*Quick-Add*), atau foto struk (Web & Telegram) dengan konfirmasi 1 klik.
- **Akurasi multi-akun:** Pemisahan tegas antara **Pemasukan**, **Pengeluaran**, dan **Transfer** (top-up e-wallet / bayar kartu kredit) agar grafik tidak terdistorsi.
- **Kejelasan posisi finansial:** Menampilkan **Saldo Likuid**, **Total Investasi**, **Tagihan Kartu Kredit/Utang**, dan **Net Worth** secara realtime.
- **Edukasi berbasis data nyata:** Skor Kesehatan Keuangan + evaluasi rasio **50/30/20** dan kecukupan **Dana Darurat** langsung dari data pengguna sendiri.
- **Otomasi proaktif via n8n + Telegram:** Pengingat H-3 jatuh tempo dan rekap mingguan/bulanan otomatis.

### Non-Goals (Di Luar Cakupan v1)
- Tidak menarik mutasi otomatis langsung dari API bank/e-wallet Indonesia (Open Banking / screen scraping kredensial bank — berisiko keamanan & legal).
- Tidak memproses pembayaran/transfer uang sungguhan (DompetKu adalah pencatat & perencana, bukan payment gateway).
- Tidak menyediakan fitur akuntansi perusahaan (jurnal ganda / faktur pajak / payroll).
- Tidak membangun aplikasi native iOS/Android terpisah pada v1 (web responsif + Telegram Bot sudah mencakup kebutuhan mobile harian).

### Anti-Goals (Hal yang Harus Dihindari)
- **Saldo tidak konsisten:** Saldo akun tidak boleh selisih dari riwayat transaksi/transfer (mutasi wajib atomik di level database).
- **Kebocoran data antar pengguna:** Pengguna A tidak boleh pernah bisa mengakses transaksi, akun, atau foto struk milik pengguna B (wajib RLS penuh + signed URL privat).
- **UI penuh warna & berantakan:** Tidak melanggar disiplin visual **Eclipse** di `DESIGN.md` (hanya `#000000`, `#ffffff`, `#a1fea0`, radius `25px`/`100px`, permukaan flat).

---

## 4. Ruang Lingkup Fitur Lengkap

### Modul A — Autentikasi, Profil & Privasi
| ID | Fitur | Deskripsi |
|---|---|---|
| A-1 | Auth Supabase | Daftar & Masuk via Email/Password atau Google OAuth, sesi SSR via Next.js Proxy. |
| A-2 | Profil & Preferensi | Nama tampilan, mata uang v1 `IDR` (bilangan bulat Rupiah tanpa pecahan desimal), zona waktu default `Asia/Jakarta` (WIB), tanggal gajian (`1..28` untuk siklus laporan bulanan), dan target rasio 50/30/20 (total harus = 100%). |
| A-3 | Privacy Mode | Tombol 1 klik di header untuk menyembunyikan seluruh angka nominal (`Rp ••••••`) saat membuka DompetKu di tempat umum (tersimpan di `localStorage`). |
| A-4 | Tautkan Akun Telegram | Generate kode verifikasi 6 digit sekali pakai (kedaluwarsa 10 menit) di halaman Pengaturan → kirim `/link <KODE>` ke Bot Telegram DompetKu untuk menautkan akun secara aman. |

### Modul B — Manajemen Multi-Akun (Dompet, Bank, E-Wallet, Kartu Kredit)
| ID | Fitur | Deskripsi |
|---|---|---|
| B-1 | Multi-Akun Fleksibel | Tambah, edit, arsipkan akun bertipe: `cash` (Tunai), `bank` (Rekening Bank), `ewallet` (mis. GoPay, OVO, Dana — tanpa batas jumlah), `savings` (Tabungan), dan `credit_card` (Kartu Kredit — mendukung banyak kartu). |
| B-2 | Atribut Khusus Kartu Kredit | Untuk tipe `credit_card`: simpan `credit_limit` (limit kredit), `billing_day` (tanggal cetak tagihan 1–31), `due_day` (tanggal jatuh tempo 1–31), dan hitung otomatis **Tagihan Berjalan**, **Sisa Limit**, serta **Persentase Utilisasi**. |
| B-3 | Ringkasan Net Worth | Hitung otomatis: `Saldo Likuid (cash + bank + ewallet + savings)` + `Total Nilai Investasi` + `Total Piutang Aktif` − `Tagihan Kartu Kredit` − `Total Utang Aktif`. |

### Modul C — Transaksi, Transfer, Kategori & Split Bill
| ID | Fitur | Deskripsi |
|---|---|---|
| C-1 | 3 Jenis Transaksi | `income` (Pemasukan), `expense` (Pengeluaran), dan `transfer` (Pindah saldo antar akun: mis. Bank → E-Wallet atau Bank → Bayar Tagihan Kartu Kredit). Transfer tidak dihitung sebagai pemasukan/pengeluaran di grafik arus kas. |
| C-2 | Kategori Bawaan & Kustom | Kategori standar Indonesia (Makan & Minum, Transportasi, Tagihan, Belanja, Hiburan, Kesehatan, Investasi, Gaji, Freelance, dll.) + kemampuan membuat/mengedit kategori kustom beserta klasifikasi **Kebutuhan (`needs`)**, **Keinginan (`wants`)**, atau **Tabungan/Investasi (`savings`)** untuk kalkulasi 50/30/20. |
| C-3 | Split Bill → Auto Piutang | Saat mencatat pengeluaran, pengguna bisa mengaktifkan opsi **Patungan / Split Bill**: masukkan total yang dibayarkan dari akun (`amount`) dan rincian bagian teman (`split_receivable_total`). Saldo akun berkurang sebesar total bayar aktual, tetapi **grafik pengeluaran, budget, dana darurat, dan 50/30/20 hanya menghitung porsi pribadi (`amount - split_receivable_total`)**, sedangkan porsi teman otomatis dibuatkan entri di modul **Piutang**. Saat teman melunasi, pelunasan ditandai sebagai settlement piutang agar tidak menggelembungkan grafik pemasukan bulanan. |
| C-4 | Lampiran Struk | Setiap transaksi bisa menyimpan tautan foto struk di Supabase Storage privat (`receipts` bucket). |

### Modul D — Kalender Keuangan, Grafik & Analisis Pengeluaran
| ID | Fitur | Deskripsi |
|---|---|---|
| D-1 | Kalender Arus Kas Bulanan | Grid kalender 1 bulan penuh yang menampilkan ringkasan total masuk/keluar per tanggal, penanda jatuh tempo (CC, tagihan berulang, utang/piutang), dan panel detail transaksi saat tanggal diklik. |
| D-2 | Grafik Tren & Komposisi (8 Visualisasi) | Grafik interaktif monokrom Eclipse + pola arsir SVG (`recharts`): Arus Kas Harian/Bulanan, Komposisi Kategori (klik untuk drill-down), Tren Net Worth 6–12 bulan, Kalender Matrix, Budget vs Realisasi, Distribusi 50/30/20, Alokasi Investasi, dan Utilisasi Limit Kartu Kredit. Detail lengkap di [CHARTS_AND_INTERACTIVITY.md](./CHARTS_AND_INTERACTIVITY.md). |
| D-5 | Workspace Modular Ala Notion (Drag & Custom) | Dashboard berbasis blok widget yang bisa di-drag & drop untuk ubah urutan, resize (`sm`/`md`/`lg`/`full`), show/hide, tambah blok baru (termasuk blok Catatan Keuangan Cepat), reset layout, drag prioritas Wishlist (Kanban), reorder akun/goal, serta Command Palette `Ctrl+K` — semua susunan tersimpan otomatis di Supabase. |
| D-3 | Top Spending Driver (Pengeluaran Paling Berpengaruh) | Kartu analisis otomatis yang menyorot 3 kategori & transaksi terbesar bulan berjalan, persentase dampaknya terhadap total pengeluaran, serta perbandingan terhadap bulan sebelumnya (*month-over-month*). |
| D-4 | Budget Bulanan per Kategori | Tetapkan batas pengeluaran bulanan per kategori; tampilkan progres bar (`aman` < 80%, `waspada` 80–99%, `melewati batas` ≥ 100%). |

### Modul E — Dana Darurat, Goal Menabung, Wishlist & Investasi
| ID | Fitur | Deskripsi |
|---|---|---|
| E-1 | Dana Darurat (Emergency Fund) | Hitung target ideal otomatis berdasarkan `pengali (3x / 6x / 12x) × rata-rata pengeluaran bulanan` (atau target manual), kaitkan dengan satu/lebih akun tabungan/rekening dana darurat, dan tampilkan indikator *"Aman untuk X,X bulan hidup"*. |
| E-2 | Goal Menabung | Buat tujuan menabung (nama, target nominal, target tanggal, akun penyimpan opsional), lakukan setoran berkala (terhubung ke mutasi transaksi/transfer), dan tampilkan nominal nabung per bulan yang dibutuhkan agar tercapai tepat waktu. |
| E-3 | Wishlist | Daftar barang/keinginan dengan estimasi harga, prioritas (`high` / `medium` / `low`), tautan produk opsional, dan estimasi kesiapan beli berdasarkan sisa arus kas bulanan (tanpa mengganggu dana darurat). Bisa dikonversi 1 klik menjadi **Goal Menabung** atau ditandai **Sudah Dibeli** (langsung jadi transaksi). |
| E-4 | Dana Investasi | Catat portofolio investasi berdasarkan jenis instrumen (`reksadana`, `saham`, `emas`, `deposito`, `sbn`, `kripto`, `lainnya`), total modal disetor (`cost_basis`), nilai pasar terkini (`current_value`), profit/loss (nominal & %), serta riwayat setor/tarik (*top-up* / *redeem*). |

### Modul F — Utang, Piutang & Transaksi Berulang
| ID | Fitur | Deskripsi |
|---|---|---|
| F-1 | Manajemen Utang & Piutang | Catat entri bertipe `debt` (kita berutang) atau `receivable` (orang berutang ke kita) berisi nama pihak, total nominal, sisa nominal, tanggal mulai, tanggal jatuh tempo, status (`open`, `partial`, `paid`), dan catatan. |
| F-2 | Pembayaran Cicilan & Pelunasan | Dukung pembayaran bertahap (cicil sebagian) maupun lunas langsung. Setiap pembayaran mengurangi `remaining_amount` dan opsional langsung mencatat transaksi keluar/masuk pada akun yang dipilih. |
| F-3 | Transaksi Berulang (Recurring) | Jadwalkan pemasukan/pengeluaran tetap (harian, mingguan, bulanan, tahunan) seperti gaji, kos, listrik, internet, langganan. Ditampilkan di Kalender dan bisa di-generate otomatis oleh cron n8n atau dikonfirmasi 1 klik oleh pengguna. |

### Modul G — AI Smart Input, Kesehatan Keuangan & Otomasi n8n + Telegram
| ID | Fitur | Deskripsi |
|---|---|---|
| G-1 | Foto Struk AI (Web & Telegram) | Upload/foto struk belanja atau screenshot QRIS → kirim ke pipeline **n8n + Vision AI (Gemini Flash)** → ekstrak `merchant`, `amount`, `date`, `suggested_category`, `payment_method`, dan `items` → simpan foto ke Supabase Storage → tampilkan kartu konfirmasi sebelum masuk buku kas. |
| G-2 | Quick-Add Bahasa Natural (Web & Telegram) | Ketik kalimat bebas seperti *"makan siang bakso 32rb pakai gopay"* → AI parse menjadi transaksi terstruktur lengkap dengan pencocokan nama akun & kategori milik pengguna. |
| G-3 | Skor Kesehatan Keuangan & 50/30/20 | Kalkulasi skor `0–100` dari 4 pilar (masing-masing bobot 25 poin): (1) Rasio Tabungan & Investasi terhadap target user (default ≥ 20%), (2) Kecukupan Dana Darurat terhadap target bulan user (default ≥ 6 bulan berdasarkan rata-rata pengeluaran 3 siklus terakhir), (3) Rasio Cicilan/Utang ≤ 30% pemasukan, (4) Kepatuhan Budget bulanan. Lengkap dengan rincian aktual `Needs / Wants / Savings` vs target user dan 3 rekomendasi aksi paling berdampak. |
| G-4 | Pengingat & Rekap Telegram (n8n) | Workflow terjadwal di n8n mengirim pesan Telegram otomatis: pengingat **H-3 & H-0** jatuh tempo kartu kredit, tagihan berulang, utang/piutang, serta **Rekap Mingguan** (Minggu malam) dan **Rekap Bulanan** (tanggal 1). |
| G-5 | Export CSV | Ekspor riwayat transaksi terfilter (berdasarkan rentang tanggal, akun, atau kategori) ke file `.csv`. |

---

## 5. User Flows Utama

1. **Onboarding Cepat:** Daftar di `/daftar` → Database trigger otomatis buat `profiles`, 3 akun awal (`Dompet Utama`, `Rekening Bank`, `E-Wallet`), dan kategori default → Masuk `/dashboard` → Opsional tambahkan kartu kredit / e-wallet lain dan tautkan Telegram di `/settings`.
2. **Catat via Telegram (Foto Struk / Teks):** Pengguna kirim foto struk atau teks ke Bot Telegram → n8n verifikasi `telegram_chat_id` ke Supabase → Gemini Flash ekstrak nominal, merchant, kategori, akun → n8n simpan draft sementara & kirim tombol inline **`[✓ Simpan]` / `[✕ Batal]`** di Telegram → Saat dikonfirmasi, transaksi tersimpan atomik & saldo langsung terupdate realtime di web DompetKu *(edit lanjutan bila perlu dilakukan di web; opsi ubah kategori langsung di Telegram akan dikonfirmasi sebelum Fase 3)*.
3. **Evaluasi Akhir Bulan:** Pengguna buka `/calendar` untuk cek pola belanja per hari & grafik → Cek kartu *Top Spending Driver* dan *Skor Kesehatan Keuangan 50/30/20* → Sesuaikan budget bulan depan atau alokasikan surplus ke Dana Darurat / Investasi / Goal Menabung.

---

## 6. Strategi Rilis Bertahap (Phased Delivery)

Database schema lengkap dipasang **sejak Fase 1** agar tidak terjadi migrasi destruktif di tengah jalan, sedangkan UI & workflow dibangun bertahap:

- **Fase 1 — Core Tracking, Multi-Akun & Kalender/Grafik:**
  - Auth + Privacy Mode + Pengaturan Profil
  - Multi-Akun (termasuk Multi E-Wallet & Multi Kartu Kredit dengan limit/jatuh tempo) + Net Worth
  - Transaksi (`income`, `expense`, `transfer`) + Kategori Kustom + Budget Bulanan
  - Kalender Keuangan + Grafik Tren & Komposisi + Top Spending Driver
- **Fase 2 — Perencanaan Keuangan, Utang-Piutang & Recurring:**
  - Dana Darurat (kalkulator & progres)
  - Goal Menabung & Wishlist
  - Pelacakan Dana Investasi
  - Utang & Piutang (termasuk cicilan) + Split Bill → Auto Piutang
  - Transaksi Berulang (Recurring) + Export CSV
- **Fase 3 — AI Smart Input, Kesehatan Keuangan & Otomasi n8n + Telegram:**
  - Penautan Akun Telegram (`/link <KODE>`)
  - Pipeline n8n + Gemini Vision untuk Foto Struk (Web & Telegram) & Quick-Add Bahasa Natural
  - Workflow n8n Cron: Pengingat H-3 jatuh tempo & Rekap Mingguan/Bulanan Telegram
  - Dashboard Skor Kesehatan Keuangan & Analisis 50/30/20

---

## 7. Standar Desain UI (Eclipse)

Seluruh halaman mengikuti [DESIGN.md](../DESIGN.md) secara konsisten:
- **Palet Warna Ketat:** Hanya Ink Black (`#000000`), Paper White (`#ffffff`), dan Eclipse Green (`#a1fea0`).
- **Tipografi:** `Cormorant Garamond` (display headline ringan), `Barlow Condensed` (UI chrome, angka KPI, tombol, tabel), `Space Mono` (eyebrow & label teknis uppercase `tracking-[0.2em]`).
- **Geometri:** Radius hanya `25px` (kartu, tombol, input, badge) dan `100px` (pill CTA navigasi). Tanpa drop shadow pada kartu normal; glow hijau (`0 0 40px 10px rgba(161,254,160,0.5)`) hanya untuk elemen spotlight aktif.
- **Grafik & Visualisasi Data:** Memakai kontras Ink Black + Eclipse Green + pola arsir/garis (bukan pelangi warna) agar tetap selaras dengan estetika terminal monokrom cel-shaded.
