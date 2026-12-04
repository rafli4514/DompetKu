# Architecture

DompetKu adalah aplikasi full-stack **Next.js 16 (App Router)** yang dirancang untuk berjalan serverless di **Vercel**, dengan **Clerk** untuk autentikasi, **Supabase** sebagai database PostgreSQL + Realtime + Storage privat, serta **Gemini AI** dan **Telegram Bot API** untuk pencatatan otomatis.

## High-Level System

```mermaid
flowchart LR
  User["Web / Mobile PWA"] -->|Clerk Session| Next["Next.js 16 App Router (Vercel)"]
  TG["Telegram (@DompetKyuBot)"] -->|Webhook Secret| Next
  Cron["Vercel Cron (vercel.json)"] -->|CRON_SECRET| Next

  Next -->|Third-Party JWT + RLS| DB["Supabase PostgreSQL"]
  Next -->|Atomic RPC| DB
  Next -->|Private Bucket| Storage["Supabase Storage (receipts)"]
  DB -->|Realtime WebSocket| User
  Next -->|Quick-Add & OCR| Gemini["Google Gemini API"]
```

## Prinsip Desain Utama

1. **Atomic Database Writes (RPC):** Mutasi yang menyentuh saldo akun atau cicilan utang selalu dieksekusi melalui fungsi PostgreSQL `SECURITY DEFINER` (mis. `rpc_record_transaction`, `rpc_update_debt`) agar saldo tidak pernah meleset akibat race condition.
2. **Row Level Security (RLS) Penuh:** Setiap tabel memfilter data berdasarkan identitas user Clerk yang terverifikasi lewat integrasi Clerk ↔ Supabase.
3. **Sinkronisasi Realtime Web ↔ Telegram:** Perubahan dari Bot Telegram (service role) maupun tab browser lain langsung dipancarkan oleh publikasi `supabase_realtime` ke `WorkspaceProvider` di sisi klien.
4. **Standar Web Modern:** Seluruh modal memakai native `<dialog>` top-layer (`showModal()`, `closedby="any"`), animasi scroll memakai CSS Scroll-Driven Animations, dan dark mode mengikuti `color-scheme` + `light-dark()`.

## Struktur Proyek

```text
src/
├── app/
│   ├── page.tsx                  # Landing page (Parallax Hero, Bento, Carousel, FAQ)
│   ├── layout.tsx                # Root layout, ClerkProvider (ID), fonts, anti-FOUC
│   ├── globals.css               # Token tema Emerald/Fresh/Eclipse, scroll animations, dialog CSS
│   ├── sign-in/ & sign-up/       # Halaman auth Clerk custom borderless
│   ├── (app)/                    # 10 halaman privat terlindungi auth.protect()
│   │   ├── actions.ts            # Server Actions tervalidasi
│   │   ├── dashboard/            # Kanvas modular 13 widget (@dnd-kit)
│   │   ├── accounts/             # Multi-dompet, e-wallet & kartu kredit
│   │   ├── transactions/         # Buku kas, transfer, split bill, struk & CSV
│   │   ├── budgets/              # Anggaran bulanan 50/30/20
│   │   ├── calendar/             # Kalender arus kas & jatuh tempo
│   │   ├── investments/          # Portofolio saham IDX/US, emas & kripto live
│   │   ├── planning/             # Dana darurat, goal menabung & kanban wishlist
│   │   ├── debts/                # Utang, piutang & cicilan
│   │   ├── recurring/            # Jadwal pemasukan & tagihan rutin
│   │   └── settings/             # Profil, tema, rasio 50/30/20 & tautan Telegram
│   └── api/
│       ├── ai/quick-add/         # Parser kalimat bebas Gemini AI
│       ├── ai/receipt/           # OCR foto struk Gemini AI + arsip Storage
│       ├── telegram/webhook/     # Bot Telegram native Vercel
│       ├── cron/                 # daily-reminders & periodic-digest
│       ├── investments/prices/   # Fetcher harga pasar live
│       └── export/csv/           # Ekspor CSV aman formula-injection
├── components/                   # Komponen UI, FormModal (<dialog>), CameraCaptureModal, Charts
├── lib/                          # Analitik, parser AI, format Rupiah, Clerk appearance, Telegram
├── types/                        # Definisi tipe domain keuangan
└── proxy.ts                      # Clerk middleware route matcher (Next.js 16)
```

## Referensi Lebih Lanjut

- [docs/SYSTEM_DESIGN.md](./docs/SYSTEM_DESIGN.md) — ERD lengkap (14+ tabel) & aturan akuntansi
- [docs/API_DESIGN.md](./docs/API_DESIGN.md) — Kontrak endpoint HTTP, Server Actions, & RPC
- [docs/MODERN_WEB_STANDARDS.md](./docs/MODERN_WEB_STANDARDS.md) — Rincian implementasi standar web modern & WCAG 2.2 AA
- [docs/DEPLOYMENT_VERCEL.md](./docs/DEPLOYMENT_VERCEL.md) — Panduan deploy produksi ke Vercel
