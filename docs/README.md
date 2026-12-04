# DompetKu — Indeks Dokumentasi Produk & Teknis

Seluruh dokumentasi produk, arsitektur, kontrak API, keamanan, standar web modern, panduan deploy Vercel, diagram UML, dan aset media DompetKu tersimpan rapi di folder `docs/` ini.

## Daftar Dokumen

| # | Dokumen | Fokus Utama |
|---|---|---|
| 1 | **[../README.md](../README.md)** | Gambaran umum, video demo, galeri screenshot Web & Mobile (Light/Dark), fitur utama, dan panduan mulai cepat |
| 2 | **[DEPLOYMENT_VERCEL.md](./DEPLOYMENT_VERCEL.md)** | Panduan lengkap deploy 100% Vercel-native (Clerk, Supabase, Gemini AI, Webhook Telegram, & Vercel Cron) |
| 3 | **[MODERN_WEB_STANDARDS.md](./MODERN_WEB_STANDARDS.md)** | Daftar implementasi standar web modern (native `<dialog>`, Dark Mode `light-dark()`, WCAG 2.2 AA, CSS Scroll-Driven Animations, PWA) |
| 4 | **[PRD.md](./PRD.md)** | Visi produk, masalah pengguna, goals/non-goals, daftar lengkap modul fitur, user flows, dan roadmap |
| 5 | **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)** | Arsitektur Next.js 16 + Clerk + Supabase + Telegram, ERD (14+ tabel), aturan akuntansi & analitik, serta RPC atomik |
| 6 | **[API_DESIGN.md](./API_DESIGN.md)** | Kontrak HTTP Route Handlers, katalog Server Actions, daftar PostgreSQL RPC, dan perintah Bot Telegram |
| 7 | **[SECURITY.md](./SECURITY.md)** | Threat model, matriks RLS per tabel, keamanan `SECURITY DEFINER` RPC, Storage privat, webhook secret, & hardening CSV |
| 8 | **[UML_AND_DIAGRAMS.md](./UML_AND_DIAGRAMS.md)** | Use Case, Domain Class Diagram, Activity Diagrams, Sequence Diagrams, dan State Diagrams (Mermaid) |
| 9 | **[PAGES_AND_UI_MAP.md](./PAGES_AND_UI_MAP.md)** | Sitemap lengkap halaman publik & privat, shell navigasi desktop/mobile, dan peta komponen UI |
| 10 | **[CHARTS_AND_INTERACTIVITY.md](./CHARTS_AND_INTERACTIVITY.md)** | Katalog grafik interaktif (`recharts`) dan workspace modular ala Notion (`@dnd-kit`, drag/resize widget, Kanban Wishlist, `Ctrl+K`) |
| 11 | **[N8N_WORKFLOWS.md](./N8N_WORKFLOWS.md)** | Blueprint opsional workflow n8n (`WF-1`–`WF-4`) bagi yang ingin memisahkan orkestrasi ke server n8n eksternal |
| 12 | **[../DESIGN.md](../DESIGN.md)** | Referensi sistem desain dan tipografi |

## Aset Media Dokumentasi

- **Video Demo:** [media/dompetku-demo.mp4](./media/dompetku-demo.mp4)
- **Screenshot Landing & Auth:** `docs/media/landing-hero-{dark,light}.png`, `docs/media/auth-desktop-{dark,light}.png`, `docs/media/auth-mobile-dark.png`
- **28 Screenshot Aplikasi (Web & Mobile · Dark & Light):** `public/images/showcase/`
