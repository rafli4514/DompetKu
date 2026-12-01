# DompetKu — Indeks Dokumentasi Produk & Teknis

Seluruh konteks produk, arsitektur, kontrak API, keamanan, diagram UML, otomasi n8n, dan spesifikasi halaman DompetKu tersimpan rapi di folder `docs/` ini sebagai acuan tunggal sebelum dan selama implementasi.

## Daftar Dokumen (Urutan Baca yang Disarankan)

| # | Dokumen | Fokus Utama |
|---|---|---|
| 1 | **[PRD.md](./PRD.md)** | Visi produk, masalah pengguna, goals/non-goals, daftar lengkap 7 modul fitur, user flows, dan roadmap 3 fase |
| 2 | **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)** | Arsitektur Next.js 16 + Supabase + n8n + Telegram, ERD lengkap (14+ tabel), aturan akuntansi & analitik, RPC atomik, dan rencana migrasi |
| 3 | **[API_DESIGN.md](./API_DESIGN.md)** | Kontrak HTTP Route Handlers, katalog Server Actions, daftar lengkap PostgreSQL RPC, Webhook n8n, dan perintah Telegram Bot |
| 4 | **[SECURITY.md](./SECURITY.md)** | Threat model, matriks RLS per tabel, keamanan `SECURITY DEFINER` RPC, Storage privat, webhook secret, anti prompt-injection AI, & hardening CSV |
| 5 | **[UML_AND_DIAGRAMS.md](./UML_AND_DIAGRAMS.md)** | Use Case, Domain Class Diagram, Activity Diagrams, Sequence Diagrams, dan State Diagrams (Mermaid) |
| 6 | **[N8N_WORKFLOWS.md](./N8N_WORKFLOWS.md)** | Blueprint node-per-node 4 workflow n8n (`WF-1`–`WF-4`), system prompt & JSON Schema Gemini Flash, dan template pesan Telegram |
| 7 | **[PAGES_AND_UI_MAP.md](./PAGES_AND_UI_MAP.md)** | Sitemap lengkap, detail 3 halaman publik + 9 halaman privat, shell navigasi desktop/mobile, dan kepatuhan desain Eclipse |
| 8 | **[CHARTS_AND_INTERACTIVITY.md](./CHARTS_AND_INTERACTIVITY.md)** | Katalog 8 grafik interaktif (`recharts` + pola SVG Eclipse) dan sistem workspace modular ala Notion (`@dnd-kit`, drag/resize widget, Kanban Wishlist, `Ctrl+K`) |
| 9 | **[../DESIGN.md](../DESIGN.md)** | Referensi sistem desain visual **Eclipse** (palet ketat `#000000`/`#ffffff`/`#a1fea0`, tipografi, spacing, radius `25px`/`100px`) |

## Ringkasan Fase Implementasi
- **Fase 1 (Core Tracking & Kalender):** Schema DB penuh + RPC + RLS, Multi-Akun (E-Wallet & Kartu Kredit), Transaksi/Transfer, Kategori Kustom, Budget Bulanan, Kalender + Grafik + Top Spending Driver, Privacy Mode.
- **Fase 2 (Perencanaan & Kewajiban):** Dana Darurat, Goal Menabung, Wishlist, Dana Investasi, Utang/Piutang + Cicilan, Split Bill → Piutang, Recurring Bills, Export CSV.
- **Fase 3 (AI & Otomasi n8n + Telegram):** Penautan Telegram `/link`, Foto Struk AI & Quick-Add (Web + Telegram via n8n + Gemini Flash), Cron Pengingat H-3 & Rekap Mingguan/Bulanan, Skor Kesehatan Keuangan 50/30/20.
