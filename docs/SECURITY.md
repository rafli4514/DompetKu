# DompetKu — Security Architecture & Threat Model

**Versi:** 1.0  
**Tanggal:** 25 November 2026  
**Dokumen Terkait:** [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) · [API_DESIGN.md](./API_DESIGN.md)

---

## 1. Prinsip Keamanan Utama

DompetKu menyimpan data sensitif finansial pribadi (saldo, riwayat transaksi, foto struk, informasi utang, dan chat ID Telegram). Seluruh desain mengikuti prinsip **Defense in Depth**:
1. **Zero Trust di Client:** Browser tidak pernah dipercaya untuk menghitung atau menulis langsung saldo akun (`accounts.balance`).
2. **Database-Enforced Isolation:** Isolasi antar user dijaga langsung oleh **PostgreSQL Row Level Security (RLS)**, bukan hanya filter `WHERE` di kode aplikasi.
3. **Least Privilege:** Kunci `SUPABASE_SERVICE_ROLE_KEY` hanya ada di server n8n (tidak pernah di browser atau kode client Next.js).

---

## 2. Autentikasi & Manajemen Sesi

- **Provider:** Supabase Auth (Email/Password + Google OAuth dengan alur PKCE di `/auth/callback`).
- **Session Refresh & Guard (`src/proxy.ts` + `src/lib/supabase/proxy.ts`):**
  - Merefresh JWT cookie secara otomatis pada setiap request.
  - Memblokir akses tanpa sesi ke seluruh route privat (`/dashboard`, `/accounts`, `/transactions`, `/calendar`, `/budgets`, `/planning`, `/debts`, `/recurring`, `/settings`, `/api/ai/*`, `/api/export/*`).
  - **Penting:** Setiap Server Component, Server Action, dan Route Handler tetap memanggil `supabase.auth.getUser()` (bukan hanya `getSession()`, karena `getUser()` memverifikasi tanda tangan token ke server Supabase Auth).
- **Open Redirect Prevention:** `/auth/callback` memvalidasi parameter `next` harus diawali `/` tunggal dan bukan `//` atau URL eksternal.
- **Production Fail-Closed:** Bypass "Mode Preview Lokal" saat env Supabase belum diisi **dilarang keras di production** (`process.env.NODE_ENV !== 'production'`). Jika env hilang di production, aplikasi menolak akses privat secara aman.

---

## 3. Matriks Row Level Security (RLS) PostgreSQL

Seluruh 14 tabel di `public.*` mengaktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`.

| Tabel | `SELECT` (User) | `INSERT` (User) | `UPDATE` (User) | `DELETE` (User) | Catatan Keamanan |
|---|---|---|---|---|---|
| `profiles` | `auth.uid() = id` | Trigger only | `auth.uid() = id` | Tidak diizinkan | Cegah perubahan `id` |
| `accounts` | `auth.uid() = user_id` | Via `rpc_create_account` | Nama/limit/day/arsip saja (bukan `balance`) | Tidak diizinkan (gunakan arsip) | `balance` hanya boleh berubah lewat RPC |
| `categories` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | Validasi `budget_group` |
| `transactions` | `auth.uid() = user_id` | **RPC only** | **RPC only** | **RPC only** | Mencegah desinkronisasi saldo |
| `budgets` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | Pastikan `category_id` milik user |
| `goals` | `auth.uid() = user_id` | `auth.uid() = user_id` | Judul/deadline/status | `auth.uid() = user_id` | `current_amount` via `rpc_contribute_goal` |
| `wishlist_items` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | Konversi/beli via RPC atomik |
| `investments` | `auth.uid() = user_id` | `auth.uid() = user_id` | Nama/notes | `auth.uid() = user_id` | `cost_basis` & `current_value` via RPC |
| `investment_logs` | `auth.uid() = user_id` | **RPC only** | Tidak diizinkan | Tidak diizinkan | Audit trail investasi |
| `debts` | `auth.uid() = user_id` | **RPC only** | Catatan/jatuh tempo | Jika belum ada cicilan | `remaining_amount` via `rpc_pay_debt` |
| `debt_payments` | `auth.uid() = user_id` | **RPC only** | Tidak diizinkan | Tidak diizinkan | Audit trail cicilan |
| `recurring_rules` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | Eksekusi via `rpc_execute_recurring_rule` |
| `telegram_links` | `auth.uid() = user_id` | **Service Role only** | Hanya `notify_*` | `auth.uid() = user_id` (unlink) | **Cegah pembajakan `telegram_chat_id`** |
| `telegram_link_codes` | `auth.uid() = user_id` | `auth.uid() = user_id` | **Service Role only** | `auth.uid() = user_id` | Kode 6 digit acak kriptografis, TTL 10m |
| `telegram_pending_drafts` | **Service Role only** | **Service Role only** | **Service Role only** | **Service Role only** | Dikelola penuh oleh WF-1 & WF-3 |
| `cron_delivery_logs` | **Service Role only** | **Service Role only** | **Service Role only** | **Service Role only** | Idempotensi cron n8n |
| `dashboard_layouts` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | `auth.uid() = user_id` | Validasi whitelist widget ID & ukuran di Server Action; `quickNote` teks polos maks 2.000 karakter |

### Aturan Keamanan `SECURITY DEFINER` RPC
- Setiap RPC wajib mendeklarasikan `SECURITY DEFINER SET search_path = public` (mencegah *search_path hijacking*).
- RPC client (`rpc_*`) selalu memverifikasi `IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;` dan memverifikasi bahwa semua `account_id`, `to_account_id`, `category_id`, `debt_id`, `goal_id`, dan `investment_id` yang dikirim milik `auth.uid()`.
- RPC internal (`internal_rpc_*`) di-`REVOKE ALL FROM PUBLIC, anon, authenticated` dan di-`GRANT EXECUTE TO service_role` saja.

---

## 4. Keamanan Supabase Storage (`receipts`)

- **Visibilitas Bucket:** `private` (akses publik nonaktif).
- **Kebijakan Folder:** `(storage.foldername(name))[1] = auth.uid()::text`.
- **Validasi File:**
  - Maksimal **5 MB**.
  - Hanya MIME `image/jpeg`, `image/png`, `image/webp` (periksa juga magic bytes di server sebelum upload jika perlu).
  - Nama file di-generate ulang dengan `crypto.randomUUID()` (tidak pernah menggunakan nama file asli dari user untuk mencegah path traversal).
- **Akses Tampilan:** Menggunakan `createSignedUrl(path, 300)` (kedaluwarsa 5 menit) baik untuk preview UI maupun saat dikirim ke n8n WF-2.
- **Pembersihan:** Menghapus transaksi atau membatalkan/kedaluwarsa draft Telegram otomatis menghapus objek gambar terkait di Storage.

---

## 5. Keamanan Integrasi n8n, Telegram & AI

| Risiko / Ancaman | Mitigasi |
|---|---|
| **Pihak luar menembak Webhook n8n** | WF-2 memverifikasi header `X-DompetKu-Secret` dengan perbandingan konstan (minimum 32 karakter acak); tolak `401` jika tidak cocok. |
| **Webhook Telegram Palsu** | Aktifkan `secret_token` saat `setWebhook` di Telegram API dan validasi header `X-Telegram-Bot-Api-Secret-Token` di n8n. |
| **Pembajakan Akun Telegram** | Linking memakai kode 6 karakter acak (`crypto.randomBytes`), sekali pakai (`used_at`), TTL 10 menit. Satu `telegram_chat_id` hanya bisa tertaut ke 1 akun DompetKu (`UNIQUE`). |
| **Prompt Injection di Struk / Teks AI** | Output Gemini Flash dipaksa memakai *Structured JSON Schema*, divalidasi ulang di n8n & Next.js (nominal integer > 0, `account_id` & `category_id` harus ada dalam daftar milik user), dan **tidak pernah langsung dieksekusi tanpa konfirmasi user** (kecuali user klik Simpan). |
| **Pembengkakan Biaya API AI (Abuse)** | Terapkan batas kuota per user (mis. 30 permintaan `/api/ai/*` per hari + batas spam Telegram) dan timeout ketat 12 detik. |
| **Double-Click / Retry Ganda** | Gunakan `idempotency_key` unik pada `transactions` (`tg_draft:<id>`, `recurring:<rule>:<date>`) dan `cron_delivery_logs`. |

---

## 6. Hardening Aplikasi Web & Data Export

- **CSV Formula Injection:** Di `/api/export/csv`, setiap sel string yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` diawali tanda kutip tunggal `'` sebelum di-quote.
- **Privacy Mode:** Masking nominal di UI (`Rp ••••••`) untuk mencegah *shoulder surfing* di tempat umum.
- **Manajemen Secret:**
  - `NEXT_PUBLIC_*` **hanya** untuk `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `NEXT_PUBLIC_SITE_URL`.
  - `N8N_AI_WEBHOOK_URL`, `N8N_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, dan `GEMINI_API_KEY` **tidak boleh** masuk git atau diberi prefix `NEXT_PUBLIC_`.
- **Logging Aman:** Jangan pernah mencetak token sesi, password, atau `X-DompetKu-Secret` ke `console.log` atau log eksekusi n8n.
