# DompetKu — Sitemap, Pages Inventory & UI Specification

**Versi:** 1.0  
**Tanggal:** 25 November 2026  
**Referensi Desain Wajib:** [DESIGN.md](../DESIGN.md) (Eclipse System)

---

## 1. Peta Situs (Sitemap)

```mermaid
flowchart TD
  Root["/ (Landing Banner Eclipse)"]
  Login["/login"]
  Daftar["/daftar"]

  subgraph AppShell["/(app) — Area Terproteksi (Sidebar Desktop + Bottom Nav Mobile)"]
    Dash["/dashboard (Ringkasan & Quick-Add)"]
    Acc["/accounts (Multi-Akun, E-Wallet & Kartu Kredit)"]
    Tx["/transactions (Buku Kas, Transfer, Split Bill, Struk AI)"]
    Cal["/calendar (Kalender Harian & Grafik Analisis)"]
    Bud["/budgets (Budget Bulanan & Kategori Kustom)"]
    Inv["/investments (Portofolio Investasi & Monitor Harga Live API)"]
    Plan["/planning (Dana Darurat, Goal & Wishlist Kanban)"]
    Debt["/debts (Utang, Piutang & Cicilan)"]
    Rec["/recurring (Tagihan & Pemasukan Berulang)"]
    Set["/settings (Profil, Payday, Tautkan Telegram)"]
  end

  Root --> Daftar
  Root --> Login
  Root --> Dash
  Login --> Dash
  Daftar --> Dash
```

---

## 2. Inventaris Halaman Lengkap

### 2.1 Halaman Publik
| Route | Akses | Rendering | Konten & Aksi Utama |
|---|---|---|---|
| `/` | Publik | Static | Full-viewport banner [hero-eclipse.jpg](../public/images/hero-eclipse.jpg) tanpa navbar atas + 3 tombol pill mengambang (`MULAI SEKARANG`, `MASUK`, `DASHBOARD →`). |
| `/login` | Publik (redirect ke `/dashboard` jika sudah login) | Partial Prerender (`<Suspense>`) | Layout split-screen Eclipse (panel kiri hitam ilustrasi + panel kanan form login email/password dengan autofill & `:user-invalid` + Google OAuth). |
| `/daftar` | Publik (redirect ke `/dashboard` jika sudah login) | Static | Layout split-screen Eclipse form registrasi 1 kolom nama, email, 1 kolom password (`new-password`) + Google OAuth. |

### 2.2 Shell Area Terproteksi (`src/app/(app)/layout.tsx` & `src/components/AppShell.tsx`)
- **Web / Desktop (`md+`, `>= 768px`):** Hanya memakai **Sidebar Kiri** tetap (`md:w-60 lg:w-64`, atau dapat diciutkan menjadi icon rail `md:w-20` yang tersimpan di `localStorage`) berisi logo `DOMPETKU`, 9 item menu dengan `aria-current="page"` (pil `#a1fea0` + border hitam), tombol **Command Palette (`Ctrl+K`)**, toggle **Tema Terang/Gelap**, **Privacy Mode** (`Rp ••••••`), status **Supabase / Telegram**, dan tombol **Keluar**. Tanpa top bar maupun bottom bar.
- **Mobile (`< md`, `< 768px`):** Tanpa sidebar dan tanpa top navbar — murni **Sticky Bottom Navigation** 5 tab (`Home`, `Kas`, `Kalender`, `Rencana`, dan `Lainnya` yang membuka modal bottom sheet `<dialog>` berisi halaman `Akun & CC`, `Budget`, `Utang & Piutang`, `Berulang`, `Pengaturan`, serta kontrol cepat Tema, Privacy Mode, & Pencarian), lengkap dengan dukungan `env(safe-area-inset-bottom)` dan `scroll-padding-bottom`.
- **Cache Components:** Pembacaan user/profil diletakkan di komponen dalam `<Suspense>` agar shell navigasi tetap merender instan.

### 2.3 Detail 9 Halaman Privat

#### 1. `/dashboard` — Pusat Kendali Modular Ala Notion (Drag & Custom)
- **Toolbar Kanvas:** Tombol **`ATUR LAYOUT`** (masuk mode drag-and-drop & resize `sm / md / lg / full`), **`+ TAMBAH WIDGET`**, **`RESET LAYOUT`**, dan shortcut **`Ctrl+K`**. Seluruh susunan widget tersimpan di Supabase (`dashboard_layouts`) — detail 13 widget modular ada di [CHARTS_AND_INTERACTIVITY.md](./CHARTS_AND_INTERACTIVITY.md).
- **Widget Bawaan Aktif:**
  - **KPI Strip (4 Kartu):** **Net Worth** *(Spotlight Card `#a1fea0` + glow hijau)*, **Saldo Likuid**, **Total Investasi**, dan **Total Kewajiban** (Tagihan CC + Utang Aktif).
  - **Widget Quick-Add AI & Scan Struk:** Input 1 baris bahasa natural (*"kopi 28rb gopay"*) + tombol **Foto Struk**.
  - **Kartu Top Spending Driver (Bulan Ini):** 3 kategori pengeluaran paling berpengaruh + persentase + selisih vs bulan lalu.
  - **Grafik Arus Kas & Donut Komposisi Kategori (`recharts`):** Interaktif (hover tooltip + klik kategori untuk drill-down ke `/transactions`).
  - **Kartu Skor Kesehatan Keuangan (0–100) & 50/30/20:** Bar perbandingan aktual vs target + 3 rekomendasi aksi konkret.
  - **Transaksi Terbaru, Kartu Multi-Akun, & Catatan Keuangan Cepat** *(widget opsional tambahan: Kalender Mini, Dana Darurat, Goal Menabung, Utang/Piutang)*.

#### 2. `/accounts` — Manajemen Multi-Akun & Kartu Kredit
- Tab/grup berdasarkan tipe: **Tunai & Bank**, **E-Wallet** (bebas tambah berapa pun: GoPay, OVO, Dana, ShopeePay, dll.), **Tabungan / Dana Darurat**, dan **Kartu Kredit** (bebas tambah banyak kartu).
- **Kartu Khusus Kartu Kredit:** Menampilkan **Tagihan Berjalan**, **Sisa Limit**, progress bar utilisasi (`border-ink-black` + fill `#a1fea0`/`#000000`), **Tanggal Cetak**, **Tanggal Jatuh Tempo**, dan tombol cepat **`BAYAR TAGIHAN`** (membuka form transfer dari rekening bank ke CC tersebut).
- Aksi: Tambah Akun, Edit Nama/Limit/Tanggal, Tandai sebagai Akun Dana Darurat, Arsipkan Akun.

#### 3. `/transactions` — Buku Kas, Transfer, Split Bill & Struk AI
- **Action Bar:** Tombol `CATAT TRANSAKSI`, `TRANSFER`, `SPLIT BILL`, `SCAN STRUK AI`, dan `EXPORT CSV`.
- **Filter Bar:** Pencarian merchant/catatan, rentang tanggal, tipe (`Semua / Masuk / Keluar / Transfer`), akun, dan kategori.
- **Drawer / Modal Form:**
  - Form Transaksi standar (`income` / `expense`) + opsi lampirkan foto struk.
  - Form Transfer (`akun sumber non-CC` → `akun tujuan termasuk CC`).
  - Form Split Bill (total bayar + daftar teman & nominal → preview otomatis *"Porsi Pribadi Anda: Rp ... · Masuk Piutang: Rp ..."*).
  - Panel Preview & Konfirmasi hasil Scan Struk AI (editable sebelum simpan).
- **Daftar Transaksi:** Dikelompokkan per tanggal, menampilkan badge sumber (`WEB`, `AI`, `TELEGRAM`, `RECURRING`), tombol lihat foto struk (via Signed URL), Edit (`rpc_update_transaction`), dan Hapus (`rpc_delete_transaction`).

#### 4. `/calendar` — Kalender Keuangan & Grafik Analisis
- **Kontrol Siklus:** Navigasi bulan/siklus gajian (`< Nov 2026 >`).
- **Grid Kalender Bulanan:** Setiap kotak tanggal menampilkan ringkasan `+masuk` / `-keluar` dan dot penanda jatuh tempo (CC / Utang / Recurring). Klik tanggal membuka panel transaksi & jadwal hari tersebut di sisi kanan/bawah.
- **Panel Grafik (Monokrom Eclipse):**
  - Grafik batang arus kas harian (Pemasukan `#a1fea0` ber-outline hitam vs Pengeluaran `#000000`).
  - Grafik komposisi pengeluaran per kategori + tren 6 bulan terakhir.

#### 5. `/budgets` — Budget Bulanan & Kategori Kustom
- **Ringkasan Total Budget:** Total terpakai vs total limit bulan aktif.
- **Grid Kartu Budget per Kategori:** Menampilkan kategori, grup (`NEEDS` / `WANTS` / `SAVINGS`), progres bar `25px` radius, sisa anggaran, dan status (`AMAN`, `WASPADA ≥ 80%`, `MELEWATI BATAS`).
- **Panel Manajemen Kategori Kustom:** Tambah, edit grup 50/30/20, dan hapus kategori buatan sendiri.

#### 6. `/planning` — Dana Darurat, Goal Menabung, Wishlist & Investasi
Dibagi menjadi 4 sub-tab bersih dalam 1 halaman terpadu:
- **Tab 1 — Dana Darurat:** Kalkulator target (`3x / 6x / 12x` rata-rata pengeluaran atau target manual), daftar akun yang ditandai `is_emergency_fund`, dan indikator *"Dana daruratmu cukup untuk X,X bulan"*.
- **Tab 2 — Goal Menabung:** Grid kartu target menabung + progres `%` + rekomendasi setor/bulan agar tepat deadline + tombol `SETOR DANA` (`rpc_contribute_goal`).
- **Tab 3 — Wishlist (Kanban Drag-and-Drop / Tabel):** Toggle tampilan **Kanban 3 Kolom** (`TINGGI` / `SEDANG` / `RENDAH`) yang bisa di-drag antar kolom untuk ubah prioritas & urutan (`sort_order`) ala Notion, indikator kesiapan beli berdasarkan surplus bulanan, tombol `JADIKAN GOAL`, dan tombol `SUDAH DIBELI`.
- **Tab 4 — Dana Investasi:** Ringkasan total modal (`cost_basis`), nilai kini (`current_value`), profit/loss (Rp & %), distribusi per jenis aset (`Reksa Dana`, `Saham`, `Emas`, `Deposito`, `SBN`, `Kripto`), serta tombol `BELI / TOP-UP`, `JUAL / CAIRKAN`, dan `UPDATE NILAI`.

#### 7. `/debts` — Utang & Piutang
- **KPI Strip:** Total Utang Aktif, Total Piutang Aktif, Posisi Bersih Utang/Piutang.
- **Tab Filter:** `SEMUA`, `UTANG SAYA`, `PIUTANG (ORANG BERUTANG)`, `LUNAS`.
- **Kartu Item Utang/Piutang:** Nama pihak, total vs sisa nominal, tanggal jatuh tempo (badge `H-3` / `TERLAMBAT`), penanda asal **Split Bill** bila ada, riwayat cicilan, dan tombol **`CATAT PEMBAYARAN / CICIL`** (`rpc_pay_debt`).

#### 8. `/recurring` — Transaksi Berulang & Jadwal Tagihan
- Daftar jadwal aktif & nonaktif (gaji, kos, internet, langganan, cicilan) dengan frekuensi, tanggal eksekusi berikutnya, dan toggle **`AUTO-CATAT`** (otomatis oleh cron n8n vs pengingat manual Telegram).
- Tombol **`CATAT SEKARANG`** untuk eksekusi 1 klik di web.

#### 9. `/settings` — Profil, Preferensi & Integrasi Telegram
- **Profil & Siklus:** Edit nama, zona waktu (`Asia/Jakarta`), tanggal gajian (`1..28`), dan target rasio `Needs / Wants / Savings` (validasi total = 100%).
- **Integrasi Telegram Bot (n8n):**
  - Status belum tertaut → tombol **`BUAT KODE TAUTKAN (6 DIGIT)`** + timer 10 menit + instruksi kirim `/link <KODE>` ke bot Telegram.
  - Status sudah tertaut → tampilkan `@username` Telegram, toggle preferensi (`Pengingat H-3`, `Rekap Mingguan`, `Rekap Bulanan`), dan tombol **`PUTUSKAN TAUTAN`**.

---

## 3. Aturan Kepatuhan Sistem Desain Eclipse (`DESIGN.md`)

| Elemen UI | Aturan Implementasi Tailwind CSS v4 |
|---|---|
| **Warna** | HANYA `bg-paper-white` (`#ffffff`), `bg-ink-black` (`#000000`), dan `bg-eclipse-green` (`#a1fea0`). Jangan pakai warna abu-abu/merah/biru tambahan; bedakan status dengan pola border (`solid` vs `dashed 2px`), inversi hitam-putih, dan ikon stroke tipis. |
| **Border Radius** | Selalu `rounded-[25px]` (kartu, tombol, input, badge, bar progres) atau `rounded-[100px]` (pill navigasi utama). Nol `rounded-md` / `rounded-lg`. |
| **Elevation** | Kartu biasa benar-benar flat (`border border-ink-black`, tanpa `shadow-*`). Hanya kartu spotlight aktif (seperti Net Worth) yang memakai `shadow-[0_0_40px_10px_rgba(161,254,160,0.5)]`. |
| **Empty & Loading State** | Setiap halaman menyediakan skeleton flat ber-border hitam `rounded-[25px]` dan empty state dengan pesan jelas + 1 tombol CTA `#a1fea0` untuk aksi pertama. |
| **Kontras Aksesibilitas** | Teks di atas `#a1fea0` **selalu** `#000000`. Jangan pernah menaruh teks `#a1fea0` di atas putih atau teks putih di atas `#a1fea0`. |
