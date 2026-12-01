# DompetKu

**DompetKu** adalah terminal pengelolaan keuangan pribadi **online-first** dengan kanvas modular ala Notion, visualisasi data monokrom **Eclipse**, pemindai foto struk AI, dan integrasi **Bot Telegram + n8n**.

> Versi lama berbasis Laravel + Inertia + Vue diarsipkan dengan aman di branch Git `archive/laravel`.

## Stack Teknologi

- **Framework:** Next.js 16.4 (App Router + `src/proxy.ts` + Cache Components)
- **Bahasa:** TypeScript
- **Styling & Desain:** Tailwind CSS v4 (mengikuti sistem desain [DESIGN.md](./DESIGN.md))
- **Visualisasi & Drag-and-Drop:** `recharts` + `@dnd-kit/*`
- **Database, Auth & Storage:** Supabase (`@supabase/ssr`, PostgreSQL + RLS penuh + Atomic `SECURITY DEFINER` RPC + Private Storage `receipts`)
- **Otomasi & AI:** n8n (`n8n/workflows/*.json`) + Gemini 2.5 Flash + Telegram Bot API

## Fitur Lengkap (Fase 1 – Fase 3)

- **Workspace Modular Ala Notion (`/dashboard`):** Drag-and-drop urutan 13 widget, resize kartu (`SM / MD / LG / FULL`), tambah/sembunyikan blok, blok *Catatan Keuangan Cepat*, **Privacy Mode** (`Rp ••••••`), & **Command Palette (`Ctrl+K`)**.
- **Multi-Akun & Banyak Kartu Kredit (`/accounts`):** Tunai, Bank, banyak E-Wallet (GoPay, OVO, DANA, dll.), Tabungan Dana Darurat, & banyak Kartu Kredit (limit, tanggal cetak, jatuh tempo, meter utilisasi + tombol 1-klik **Bayar Tagihan**), lengkap dengan drag-to-reorder.
- **Buku Kas, Transfer, Split Bill & Export CSV (`/transactions`):** Pemasukan, Pengeluaran, Transfer antar akun, **Split Bill → Auto Piutang**, lampiran foto struk, dan unduh CSV terproteksi formula-injection.
- **AI Quick-Add & Scan Foto Struk:** Ketik kalimat bebas (*"kopi kenangan 28rb pakai gopay"*) atau foto struk belanja/QRIS → konfirmasi 1 klik.
- **Kalender Keuangan & Grafik (`/calendar`):** Kalender arus kas bulanan + titik jatuh tempo CC/Utang/Recurring + grafik batang & donut drill-down.
- **Budget & Kategori 50/30/20 (`/budgets`):** Progres batas anggaran bulanan & kategori kustom.
- **Perencanaan Keuangan (`/planning`):** Kalkulator **Dana Darurat**, **Goal Menabung** drag-to-reorder, **Wishlist Kanban 3 Kolom** drag-and-drop, dan **Portofolio Investasi** + grafik performa.
- **Utang, Piutang & Jadwal Berulang (`/debts`, `/recurring`):** Cicilan bertahap, pelunasan, serta jadwal gaji/tagihan otomatis.
- **Integrasi Bot Telegram & n8n (`/settings`):** Kode tautan `/link` 6 digit sekali pakai + preferensi pengingat H-3 & rekap mingguan/bulanan.

## Dokumentasi Lengkap

Lihat [docs/README.md](./docs/README.md) untuk indeks lengkap PRD, System Design, API Design, Security & RLS Matrix, UML/Activity/Sequence Diagrams, Blueprint n8n, Peta Halaman, dan Katalog Grafik.

## Cara Menjalankan

1. **Instal dependensi:**
   ```bash
   npm install
   ```
2. **Setup Supabase:** Jalankan seluruh isi [supabase/schema.sql](./supabase/schema.sql) di **Supabase Dashboard → SQL Editor**.
3. **Konfigurasi Environment:**
   ```bash
   cp .env.example .env.local
   ```
   Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, serta (opsional untuk AI via n8n) `N8N_AI_WEBHOOK_URL` dan `N8N_WEBHOOK_SECRET` (lihat [n8n/README.md](./n8n/README.md)).
4. **Jalankan server dev:**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` *(Mode Preview Lokal otomatis aktif jika `.env.local` belum diisi)*.

## Penulis

- **Muhammad Rafli Aulia**
- **Teuku Aldie Aulia**
