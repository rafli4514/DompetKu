# Panduan Deploy DompetKu ke Vercel

DompetKu dirancang **100% Vercel-native** tanpa perlu Docker maupun server n8n eksternal. Seluruh fitur — mulai dari autentikasi Clerk, database & realtime Supabase, OCR struk Gemini AI, Bot Telegram webhook, hingga jadwal pengingat Cron — berjalan langsung di Vercel.

## 1. Prasyarat Layanan

| Layanan | Kegunaan | Paket Gratis |
|---|---|---|
| **Vercel** | Hosting Next.js 16 + Cron Jobs (`vercel.json`) | Hobby Plan (mendukung 2 cron harian) |
| **Clerk** | Autentikasi (Google OAuth, Email/Password, OTP, Passkey) | Free Tier |
| **Supabase** | PostgreSQL + RLS + Atomic RPC + Realtime + Private Storage `receipts` | Free Tier |
| **Google AI Studio** | API Key Gemini untuk Quick-Add & OCR Foto Struk | Free Tier |
| **Telegram BotFather** | Token Bot Telegram (`@DompetKyuBot` atau bot milikmu) | Gratis |

## 2. Siapkan Database Supabase

1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor** lalu jalankan seluruh isi [supabase/schema.sql](../supabase/schema.sql).
   - Pastikan fungsi `rpc_update_debt` dan publikasi `supabase_realtime` ikut tereksekusi agar sinkronisasi realtime Web ↔ Telegram aktif.
3. Aktifkan integrasi **Clerk as Third-Party Auth Provider** di **Supabase → Authentication → Third-Party Auth**, lalu salin `Project URL`, `anon key`, dan `service_role key`.

## 3. Siapkan Environment Variables di Vercel

Import repository GitHub kamu di [Vercel Dashboard](https://vercel.com/new) dan tambahkan seluruh variabel berikut (referensi lengkap ada di [.env.example](../.env.example)):

```env
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# URL & Bot
NEXT_PUBLIC_SITE_URL=https://<domain-kamu>.vercel.app
NEXT_PUBLIC_TELEGRAM_BOT_USERNAME=DompetKyuBot

# Gemini AI (Server-Only)
GEMINI_API_KEY=AIza...

# Telegram Webhook & Vercel Cron (Server-Only)
TELEGRAM_BOT_TOKEN=123456789:ABC...
TELEGRAM_WEBHOOK_SECRET=<random-secret-minimal-32-karakter>
CRON_SECRET=<random-secret-minimal-32-karakter>
```

> **Catatan keamanan:** Jangan pernah menambahkan prefix `NEXT_PUBLIC_` pada `CLERK_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, atau `CRON_SECRET`.

## 4. Daftarkan Webhook Telegram & Domain Clerk

Setelah deploy pertama sukses dan domain produksi aktif:

1. **Daftarkan Webhook Telegram (1 kali saja):**
   Pastikan `NEXT_PUBLIC_SITE_URL`, `TELEGRAM_BOT_TOKEN`, dan `TELEGRAM_WEBHOOK_SECRET` sudah terisi di `.env.local`, lalu jalankan:
   ```bash
   npm run telegram:webhook
   ```
   Endpoint `/api/telegram/webhook` akan terverifikasi otomatis dengan header `X-Telegram-Bot-Api-Secret-Token`.
2. **Konfigurasi Clerk Production:**
   Tambahkan domain produksi Vercel kamu di **Clerk Dashboard → Domains** serta atur redirect URL ke `/dashboard`.
3. **Verifikasi Cron Jobs:**
   [vercel.json](../vercel.json) otomatis menjadwalkan 2 cron harian:
   - `0 1 * * *` (08:00 WIB) → `/api/cron/daily-reminders` (pengingat tagihan H-3 & jatuh tempo)
   - `0 13 * * *` (20:00 WIB) → `/api/cron/periodic-digest` (rekap mingguan/bulanan)

## 5. Self-Hosting Opsional (VPS / Docker)

Docker **tidak dibutuhkan** untuk Vercel. Jika suatu saat ingin self-hosting di VPS/Coolify/Cloud Run:
1. Tambahkan `output: "standalone"` di [next.config.ts](../next.config.ts).
2. Buat `Dockerfile` multi-stage Node 20+.
3. Jadwalkan pemanggilan `GET /api/cron/daily-reminders` dan `GET /api/cron/periodic-digest` dengan header `Authorization: Bearer <CRON_SECRET>` lewat cron OS/GitHub Actions.
