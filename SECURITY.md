# Security Policy

Keamanan data keuangan pengguna adalah prioritas utama di DompetKu.

## Arsitektur Keamanan Singkat

- **Autentikasi:** Seluruh rute privat di `src/app/(app)/` dilindungi oleh Clerk (`auth.protect()`) melalui Next.js 16 `src/proxy.ts`.
- **Isolasi Data (RLS):** Setiap tabel di Supabase dilindungi Row Level Security (RLS) per pengguna, dengan mutasi saldo & cicilan dieksekusi lewat PostgreSQL `SECURITY DEFINER` RPC tervalidasi.
- **Storage Privat:** Lampiran foto struk disimpan di bucket privat `receipts` dan diakses hanya lewat signed URL berbatas waktu.
- **Webhook & Cron Verification:** Endpoint `/api/telegram/webhook` memverifikasi header `X-Telegram-Bot-Api-Secret-Token` (`TELEGRAM_WEBHOOK_SECRET`), sedangkan `/api/cron/*` memverifikasi `Authorization: Bearer <CRON_SECRET>`.
- **Security Headers:** Dikonfigurasi di `next.config.ts` (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, dan `Permissions-Policy: camera=(self)`).

Untuk threat model lengkap dan matriks RLS per tabel, lihat [docs/SECURITY.md](./docs/SECURITY.md).

## Melaporkan Kerentanan

Jika kamu menemukan celah keamanan, **jangan** membukanya di public GitHub Issues. Hubungi maintainer secara privat dengan menyertakan langkah reproduksi, dampak, dan (jika ada) saran perbaikan. Kami akan menanggapi laporan secepat mungkin.
