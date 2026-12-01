# DompetKu — Katalog Grafik & Sistem Interaktivitas Ala Notion

**Versi:** 1.0  
**Tanggal:** 25 November 2026  
**Dokumen Terkait:** [PRD.md](./PRD.md) · [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) · [PAGES_AND_UI_MAP.md](./PAGES_AND_UI_MAP.md) · [DESIGN.md](../DESIGN.md)

---

## 1. Katalog Lengkap Grafik Interaktif (`recharts`)

Seluruh visualisasi data dibangun dengan **`recharts`** (berbasis SVG penuh agar mudah di-styling monokrom sesuai sistem **Eclipse**) dengan aturan ketat:
- **Palet 3 Warna + Pola SVG:** Tidak memakai grafik pelangi. Pembeda antar seri/kategori memakai kombinasi `#a1fea0` (Eclipse Green), `#000000` (Ink Black), `#ffffff` (Paper White ber-border hitam `1.5px`), serta `<pattern>` SVG monokrom (arsir diagonal, titik/dot, garis horizontal) sehingga tetap tajam dan ramah buta warna.
- **Tooltip Flat Eclipse:** Kotak `rounded-[25px]`, `border border-ink-black`, `bg-paper-white`, teks `Barlow Condensed` + `Space Mono`, nol drop shadow.
- **Privacy Mode Aware:** Saat Privacy Mode aktif, sumbu nilai & tooltip otomatis menyensor nominal (`Rp ••••••`) namun tetap menampilkan bentuk tren dan persentase (`%`).

### Tabel 8 Grafik Utama DompetKu

| # | Nama Grafik | Lokasi Halaman / Widget | Jenis Chart | Data & Sumbu | Interaksi Pengguna |
|---|---|---|---|---|---|
| 1 | **Arus Kas Harian / Bulanan** | `/calendar` & Widget Dashboard | Grouped Bar Chart | Sumbu X: Tanggal (`1..31`) atau Bulan (`6–12 bln`). Seri 1: Pemasukan (`#a1fea0` + stroke `#000`). Seri 2: Pengeluaran Efektif (`#000000`). | Hover tooltip nominal & selisih bersih; klik batang tanggal langsung memilih tanggal tersebut di Kalender; toggle `Harian / Mingguan / Bulanan`. |
| 2 | **Komposisi Pengeluaran per Kategori** | `/calendar`, `/dashboard` & Widget | Donut Chart + Legend Bar | Irisan Top 5 kategori pengeluaran efektif + `Lainnya` dengan pola SVG Eclipse berbeda tiap irisan. | Hover menyorot irisan aktif dengan fill `#a1fea0`; **klik irisan kategori** membuka `/transactions?categoryId=...` (drill-down instan). |
| 3 | **Tren Net Worth (Kekayaan Bersih)** | `/dashboard` & `/accounts` | Area / Line Chart (Stepped/Sharp) | Sumbu X: 6 atau 12 siklus bulan terakhir. Garis `#000000` (2px) dengan area arsiran/fill `#a1fea0` tipis. | Hover menampilkan rincian `Saldo Likuid + Investasi + Piutang - Utang/CC`; toggle rentang `3B / 6B / 1T`. |
| 4 | **Kalender Arus Kas (Calendar View)** | `/calendar` & Widget Mini | Interactive Calendar Matrix | Grid 7 kolom (`Sen..Min`) berisi ringkasan `+masuk`, `-keluar`, badge intensitas belanja (border hitam tipis → fill `#a1fea0` → inversi hitam), dan dot jatuh tempo CC/Utang/Recurring. | Klik tanggal menampilkan daftar transaksi & tagihan hari itu; tombol cepat `+ Catat di Tanggal Ini`. |
| 5 | **Budget vs Realisasi per Kategori** | `/budgets` & Widget Dashboard | Horizontal Bullet / Progress Bar | Per kategori ber-budget: bar realisasi vs garis batas `100%`. Status: Aman (`#a1fea0`), Waspada `80–99%` (arsir hitam-hijau), Over Budget `>=100%` (fill `#000` + border dashed). | Klik kategori langsung menuju daftar transaksi kategori tersebut pada bulan aktif. |
| 6 | **Distribusi 50 / 30 / 20 (Health Breakdown)** | `/dashboard` & `/budgets` | Stacked 100% Bar + Target Marker | Perbandingan aktual `Needs / Wants / Savings` vs target user (`profiles.target_*_pct`). | Hover melihat selisih rupiah antara aktual dan batas ideal; klik grup untuk lihat kategori penyusunnya. |
| 7 | **Alokasi & Profit Portofolio Investasi** | `/planning` (Tab Investasi) | Donut Alokasi Aset + Comparison Bar (`Modal` vs `Nilai Kini`) | Grup berdasarkan `asset_type` (`Reksa Dana`, `Saham`, `Emas`, `Deposito`, `SBN`, `Kripto`). | Hover menampilkan total modal, nilai kini, serta profit/loss (`+/- Rp` & `%`). |
| 8 | **Utilisasi Limit Kartu Kredit** | `/accounts` & Widget CC | Segmented Gauge / Horizontal Meter | Per kartu kredit: `GREATEST(balance, 0) / credit_limit`. Penanda zona aman (`<= 30%`) dan tanggal jatuh tempo. | Klik kartu membuka detail tagihan + tombol cepat `BAYAR TAGIHAN`. |

---

## 2. Sistem Interaktivitas Ala Notion (Drag, Resize & Custom Workspace)

Pengguna dapat menyesuaikan tampilan DompetKu seperti kanvas blok di **Notion** tanpa kehilangan kerapian sistem desain Eclipse.

### 2.1 Library & Fondasi Teknis
- **Drag-and-Drop Engine:** `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`.
  - Mendukung mouse, touch (mobile/tablet dengan hold/handle), dan **keyboard navigation** (aksesibel penuh via `KeyboardSensor` + pengumuman screen reader).
  - Animasi perpindahan halus tanpa bentrok dengan React 19 / Next.js 16.
- **Persistensi Cloud (Supabase):**
  - Layout dashboard disimpan di tabel **`public.dashboard_layouts`** (per user, sinkron otomatis antar laptop & HP).
  - Urutan manual item disimpan di kolom **`sort_order integer`** pada tabel `accounts`, `goals`, `wishlist_items`, dan `investments`.
  - Update dijalankan secara **Optimistic UI** (langsung berpindah di layar tanpa menunggu server) lalu disimpan via Server Action (`debounce` 400ms agar tidak membanjiri database saat user mengatur banyak blok).

### 2.2 Modular Drag-and-Drop Dashboard Canvas (`/dashboard`)
Di bagian atas `/dashboard`, tersedia tombol **`ATUR LAYOUT`** (toggle *Edit Mode*):
- **Saat Mode Normal:** Seluruh widget tampil bersih seperti terminal keuangan siap pakai.
- **Saat Mode `ATUR LAYOUT` Aktif:**
  1. Setiap widget menampilkan **Drag Handle (`⋮⋮`)** di sudut kiri atas (border berubah menjadi `border-dashed border-ink-black` agar jelas sedang dalam mode edit).
  2. **Drag & Reorder:** Tarik widget mana saja untuk menukar urutan di grid 12-kolom responsif (`grid-cols-1 md:grid-cols-6 lg:grid-cols-12`).
  3. **Resize Blok (Ukuran Kartu):** Tombol siklus ukuran pada tiap widget sesuai batasan minimalnya:
     - `sm` = 4 kolom (1/3 lebar desktop)
     - `md` = 6 kolom (1/2 lebar desktop)
     - `lg` = 8 kolom (2/3 lebar desktop)
     - `full` = 12 kolom (lebar penuh)
  4. **Show / Hide & Katalog Widget:** Klik **`+ TAMBAH WIDGET`** untuk membuka drawer katalog dan mencentang/menyembunyikan widget mana saja, atau klik **`✕`** pada widget untuk menyembunyikannya (tanpa menghapus data aslinya).
  5. **Reset ke Default:** 1 tombol **`RESET LAYOUT`** untuk mengembalikan susunan bawaan DompetKu.

#### Katalog 12 Widget Modular Dashboard
| Widget ID | Judul Widget | Ukuran Default | Ukuran Diizinkan | Deskripsi |
|---|---|---|---|---|
| `net_worth_kpi` | Ringkasan Net Worth & Saldo | `full` | `lg`, `full` | 4 angka kunci: Net Worth (spotlight `#a1fea0`), Likuid, Investasi, Kewajiban |
| `quick_add_ai` | Quick-Add AI & Scan Struk | `md` | `md`, `lg`, `full` | Input teks bahasa natural + tombol foto struk |
| `top_spending` | Top Spending Driver | `md` | `sm`, `md`, `lg` | 3 pos pengeluaran paling berpengaruh bulan ini + selisih MoM |
| `cashflow_chart` | Grafik Arus Kas | `lg` | `md`, `lg`, `full` | Bar chart pemasukan vs pengeluaran harian/bulanan |
| `category_donut` | Grafik Komposisi Kategori | `sm` | `sm`, `md` | Donut chart interaktif (klik untuk drill-down) |
| `health_score` | Skor Kesehatan & 50/30/20 | `md` | `md`, `lg` | Skor `0–100` + bar aktual vs target + tips aksi |
| `accounts_strip` | Kartu Multi-Akun & CC | `full` | `md`, `lg`, `full` | Saldo cepat Bank, E-Wallet, dan tagihan Kartu Kredit |
| `mini_calendar` | Kalender Mini & Jatuh Tempo | `md` | `sm`, `md`, `lg` | Kalender ringkas bulan berjalan + jadwal 7 hari ke depan |
| `emergency_fund` | Progres Dana Darurat | `sm` | `sm`, `md` | Status *"Aman X,X bulan"* + bar progres target |
| `goals_progress` | Goal Menabung Aktif | `md` | `sm`, `md`, `lg` | Progres 3 goal prioritas + tombol setor cepat |
| `debts_summary` | Utang & Piutang Terdekat | `sm` | `sm`, `md` | Total utang/piutang + item jatuh tempo terdekat |
| `recent_transactions` | Transaksi Terbaru | `lg` | `md`, `lg`, `full` | 5–8 transaksi terakhir + link ke buku kas penuh |
| `finance_notes` | Catatan Keuangan Cepat | `sm` | `sm`, `md`, `lg` | Blok catatan teks ala Notion (mis. rencana belanja/target bulan ini) tersimpan di Supabase |

### 2.3 Interaktivitas Ala Notion di Halaman Lain
1. **Wishlist Priority Board (`/planning` → Tab Wishlist):**
   - Tampilan **Kanban 3 Kolom** (`PRIORITAS TINGGI`, `PRIORITAS SEDANG`, `PRIORITAS RENDAH`) + toggle tampilan Tabel.
   - **Drag antar kolom** langsung memperbarui `wishlist_items.priority` dan `sort_order` secara optimistik di Supabase!
2. **Drag-to-Reorder Akun, Goal & Investasi:**
   - Di `/accounts`, pengguna bisa menyeret kartu E-Wallet / Bank / Kartu Kredit untuk menentukan urutan tampil (mis. GoPay & BCA di paling atas).
   - Di `/planning`, pengguna bisa menyeret kartu Goal Menabung sesuai urutan prioritas pencapaian.
3. **Inline Quick-Edit Ala Notion:**
   - Pada daftar transaksi & wishlist, klik langsung pada **Catatan**, **Kategori**, atau **Nominal Estimasi** untuk mengedit cepat tanpa perlu pindah halaman (tetap memanggil atomic RPC saat menyentuh nominal/akun transaksi).
4. **Command Palette (`Ctrl+K` / `Cmd+K`):**
   - Modal pencarian cepat bergaya Eclipse (`rounded-[25px]`, `border-2 border-ink-black`, tanpa shadow) yang bisa dibuka dari halaman mana pun untuk:
     - Lompat ke halaman (`/dashboard`, `/calendar`, `/accounts`, `/planning`, dll.)
     - Aksi instan (`Catat Transaksi`, `Transfer`, `Scan Struk AI`, `Quick-Add`, `Toggle Privacy Mode`, `Atur Layout Dashboard`)
     - Cari cepat nama akun, kategori, atau merchant terakhir.

---

## 3. Struktur JSON `dashboard_layouts` di Supabase

```json
{
  "version": 1,
  "widgets": [
    { "id": "net_worth_kpi", "visible": true, "size": "full", "order": 0 },
    { "id": "quick_add_ai", "visible": true, "size": "md", "order": 1 },
    { "id": "top_spending", "visible": true, "size": "md", "order": 2 },
    { "id": "cashflow_chart", "visible": true, "size": "lg", "order": 3 },
    { "id": "category_donut", "visible": true, "size": "sm", "order": 4 },
    { "id": "health_score", "visible": true, "size": "md", "order": 5 },
    { "id": "recent_transactions", "visible": true, "size": "md", "order": 6 },
    { "id": "accounts_strip", "visible": true, "size": "full", "order": 7 },
    { "id": "mini_calendar", "visible": false, "size": "md", "order": 8 },
    { "id": "emergency_fund", "visible": false, "size": "sm", "order": 9 },
    { "id": "goals_progress", "visible": false, "size": "md", "order": 10 },
    { "id": "debts_summary", "visible": false, "size": "sm", "order": 11 },
    { "id": "finance_notes", "visible": false, "size": "sm", "order": 12 }
  ],
  "quickNote": ""
}
```

### Validasi Server (Keamanan)
- Server Action `saveDashboardLayout` memvalidasi dengan schema ketat: hanya `id` widget yang ada di whitelist, `size` valid (`sm | md | lg | full`), maksimal 20 widget, dan panjang `quickNote` maksimal 2.000 karakter (teks polos, dirender aman tanpa `dangerouslySetInnerHTML`).
