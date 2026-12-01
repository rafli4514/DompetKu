# DompetKu — System Design & Architecture

**Versi:** 1.1  
**Tanggal:** 25 November 2026  
**Status:** Draft untuk Persetujuan  
**PRD Terkait:** [PRD.md](./PRD.md)

---

## 1. Keputusan Arsitektur & Pendekatan

### Pendekatan yang Dipertimbangkan
1. **Opsi A (Dipilih) — Unified Supabase Schema + Atomic SQL RPC + Next.js 16 App Router + n8n Orchestration:**
   - Next.js 16 menangani UI, autentikasi SSR (`src/proxy.ts`), Server Actions CRUD, dan gateway webhook aman ke n8n.
   - Supabase menjadi *Single Source of Truth* (Auth, PostgreSQL dengan RLS penuh, Storage privat untuk foto struk, dan SQL RPC Function untuk seluruh mutasi saldo atomik).
   - **n8n** menjadi mesin otomasi eksternal & orkestrator AI terpusat: menerima chat/foto Telegram, menjalankan ekstraksi Gemini Flash Vision/LLM, memproses webhook AI dari web Next.js, serta menjalankan cron pengingat & rekap Telegram.
   - *Alasan dipilih:* Paling cepat diiterasi, operasional ringan/murah, pemisahan tanggung jawab jelas (web UI di Next.js, data & integritas di Supabase, AI & scheduled automation di n8n), dan mudah mengubah prompt/model AI di n8n tanpa redeploy aplikasi web.
2. **Opsi B (Ditolak) — Backend Microservice Terpisah + Queue Worker Sendiri:**
   - *Alasan ditolak:* Menambah kompleksitas deployment, duplikasi autentikasi, dan memperlambat rilis MVP tanpa manfaat signifikan pada skala pengguna awal.

---

## 2. Arsitektur Sistem Tingkat Tinggi

```mermaid
flowchart LR
  subgraph Client["Pengguna"]
    Web["Web Browser (Desktop & Mobile)"]
    Tele["Telegram App (Chat & Foto Struk)"]
  end

  subgraph NextApp["Next.js 16 App (Vercel)"]
    Proxy["src/proxy.ts (Session Refresh & Route Guard)"]
    Pages["App Router Pages (RSC + Client Components)"]
    Actions["Server Actions (CRUD + RPC Calls)"]
    ApiAI["Route Handlers (/api/ai/receipt, /api/ai/quick-add, /api/export/csv)"]
  end

  subgraph Supa["Supabase Platform"]
    Auth["Supabase Auth (Email + Google OAuth)"]
    DB["PostgreSQL + RLS + Atomic RPC Functions"]
    Storage["Supabase Storage (Private Bucket: receipts)"]
  end

  subgraph Auto["n8n Automation Engine"]
    WfTele["WF-1: Telegram Bot (Link, Teks, Foto Struk, Confirm)"]
    WfWebAI["WF-2: Webhook AI Parser (Dipanggil Next.js)"]
    WfCron["WF-3: Cron Pengingat H-3 & Recurring"]
    WfDigest["WF-4: Cron Rekap Mingguan & Bulanan"]
    Gemini["Gemini Flash Vision / LLM"]
  end

  Web --> Proxy --> Pages
  Pages --> Actions --> DB
  Pages --> ApiAI
  ApiAI -->|"Upload & Signed URL (5m)"| Storage
  ApiAI -->|"HTTPS + X-DompetKu-Secret"| WfWebAI
  Actions --> Auth
  Tele <-->|"Telegram Bot API"| WfTele
  WfTele --> Gemini
  WfWebAI --> Gemini
  WfTele -->|"Service Role RPC"| DB
  WfTele --> Storage
  WfCron -->|"Service Role Query & RPC"| DB
  WfCron -->|"Telegram Bot API"| Tele
  WfDigest -->|"Service Role Query"| DB
  WfDigest -->|"Telegram Bot API"| Tele
```

---

## 3. Desain Database (Supabase PostgreSQL)

### 3.1 Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : has
  AUTH_USERS ||--o| TELEGRAM_LINKS : links
  AUTH_USERS ||--o| DASHBOARD_LAYOUTS : customizes
  AUTH_USERS ||--o{ TELEGRAM_PENDING_DRAFTS : stages
  AUTH_USERS ||--o{ ACCOUNTS : owns
  AUTH_USERS ||--o{ CATEGORIES : owns
  AUTH_USERS ||--o{ TRANSACTIONS : records
  AUTH_USERS ||--o{ BUDGETS : sets
  AUTH_USERS ||--o{ GOALS : creates
  AUTH_USERS ||--o{ WISHLIST_ITEMS : plans
  AUTH_USERS ||--o{ INVESTMENTS : holds
  AUTH_USERS ||--o{ DEBTS : tracks
  AUTH_USERS ||--o{ RECURRING_RULES : schedules
  AUTH_USERS ||--o{ CRON_DELIVERY_LOGS : logs

  ACCOUNTS ||--o{ TRANSACTIONS : "account_id / to_account_id"
  CATEGORIES ||--o{ TRANSACTIONS : categorizes
  CATEGORIES ||--o{ BUDGETS : limits
  ACCOUNTS ||--o{ GOALS : "linked_account_id (optional)"
  DEBTS ||--o{ DEBT_PAYMENTS : has
  TRANSACTIONS ||--o| DEBT_PAYMENTS : "transaction_id (optional)"
  INVESTMENTS ||--o{ INVESTMENT_LOGS : records
  ACCOUNTS ||--o{ INVESTMENT_LOGS : "account_id (optional)"
```

### 3.2 Konvensi Mata Uang, Zona Waktu & Siklus Gajian
- **Mata Uang v1:** Khusus **`IDR`**, seluruh nominal disimpan dalam **`bigint`** (satuan Rupiah bulat, tanpa floating-point).
- **Zona Waktu:** Disimpan pada `profiles.timezone` (default `'Asia/Jakarta'`). Seluruh pengelompokan harian pada Kalender, Budget, dan Grafik memakai `occurred_at AT TIME ZONE profiles.timezone` agar transaksi pukul 00:00–06:59 WIB tidak bergeser ke hari sebelumnya di UTC.
- **Siklus Bulanan (`payday`):** Jika `payday = 25`, maka siklus bulan November adalah `25 Okt s/d 24 Nov` (dan dipetakan ke `budgets.period_month = '2026-11-01'`). Tanggal `billing_day`, `due_day`, dan `day_of_month` yang melebihi jumlah hari bulan tersebut (mis. `31` di Februari) di-clamp otomatis ke hari terakhir bulan itu (`28`/`29`).

### 3.3 Spesifikasi Tabel Inti

#### 1. `public.profiles`
- `id` (`uuid`, PK, FK → `auth.users.id` on delete cascade)
- `full_name` (`text`, default `''`)
- `currency` (`text`, default `'IDR'`)
- `timezone` (`text`, default `'Asia/Jakarta'`)
- `payday` (`smallint`, check `1..28`, default `1`)
- `emergency_fund_months` (`smallint`, check `1..24`, default `6`)
- `emergency_fund_manual_target` (`bigint`, nullable, check `> 0`)
- `target_needs_pct` (`smallint`, default `50`)
- `target_wants_pct` (`smallint`, default `30`)
- `target_savings_pct` (`smallint`, default `20`)
- Constraint: `CHECK (target_needs_pct + target_wants_pct + target_savings_pct = 100)`
- `created_at`, `updated_at` (`timestamptz`)

#### 2. `public.accounts` *(pengganti & perluasan `wallets`)*
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK → `auth.users.id` on delete cascade, indexed)
- `name` (`text`, not null — mis. `"BCA Utama"`, `"GoPay"`, `"CC Mandiri Visa"`)
- `type` (`text`, check in `('cash', 'bank', 'ewallet', 'savings', 'credit_card')`)
- `balance` (`bigint`, default `0`):
  - Non-CC (`cash/bank/ewallet/savings`): saldo dimiliki.
  - `credit_card`: nominal **tagihan berjalan** (`> 0` artinya ada tagihan; bisa `< 0` sementara jika ada refund/overpayment; utilisasi selalu dihitung dengan `GREATEST(balance, 0) / NULLIF(credit_limit, 0)`).
- `credit_limit` (`bigint`, nullable — wajib `> 0` jika `type = 'credit_card'`)
- `billing_day` (`smallint`, `1..31`, nullable)
- `due_day` (`smallint`, `1..31`, nullable)
- `is_emergency_fund` (`boolean`, default `false` — constraint: `CHECK (NOT (type = 'credit_card' AND is_emergency_fund))`)
- `is_archived` (`boolean`, default `false` — akun yang sudah punya transaksi diarsipkan, bukan dihapus keras)
- `sort_order` (`integer`, default `0` — urutan kustom drag-and-drop ala Notion)
- `created_at` (`timestamptz`)

#### 3. `public.categories`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK → `auth.users.id` on delete cascade)
- `name` (`text`, not null)
- `type` (`text`, check in `('income', 'expense')`)
- `budget_group` (`text`, nullable — untuk `expense` wajib in `('needs', 'wants', 'savings')`; untuk `income` bernilai `NULL`)
- `icon` (`text`, default `'tag'`)
- `is_default` (`boolean`, default `false`)
- Unique index: `(user_id, lower(name), type)`

#### 4. `public.transactions`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK → `auth.users.id` on delete cascade)
- `type` (`text`, check in `('income', 'expense', 'transfer')`)
- `account_id` (`uuid`, FK → `accounts.id` **on delete restrict**, not null)
- `to_account_id` (`uuid`, FK → `accounts.id` **on delete restrict**, nullable — wajib diisi & `<> account_id` jika `type = 'transfer'`)
- `category_id` (`uuid`, FK → `categories.id` **on delete set null**, nullable — `NULL` untuk `transfer`)
- `amount` (`bigint`, check `amount > 0` — total uang keluar/masuk aktual pada akun)
- `split_receivable_total` (`bigint`, default `0`, check `>= 0 AND split_receivable_total < amount`) — porsi teman pada Split Bill
- `is_debt_settlement` (`boolean`, default `false`) — menandai mutasi pencairan/pelunasan utang-piutang agar tidak menggelembungkan grafik pemasukan/pengeluaran bulanan
- `is_investment_flow` (`boolean`, default `false`) — menandai beli/jual investasi (dihitung pada porsi `savings` 50/30/20, bukan pengeluaran konsumtif / baseline dana darurat)
- `merchant` (`text`, default `''`)
- `note` (`text`, default `''`)
- `metadata` (`jsonb`, default `'{}'::jsonb` — menyimpan rincian `items` hasil ekstraksi struk AI bila ada)
- `receipt_path` (`text`, nullable — path di Supabase Storage bucket privat `receipts`)
- `source` (`text`, check in `('web', 'web_ai', 'telegram_text', 'telegram_receipt', 'recurring')`, default `'web'`)
- `idempotency_key` (`text`, nullable — unique index `(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL`)
- `occurred_at` (`timestamptz`, default `now()`)
- `created_at` (`timestamptz`, default `now()`)
- Index: `(user_id, occurred_at desc)`, `(user_id, type, occurred_at desc)`, `(user_id, category_id)`

> **Aturan Analitik Pengeluaran & Pemasukan:**
> - **Pengeluaran Pribadi Efektif** (untuk Budget, Top Spending Driver, rata-rata pengeluaran Dana Darurat, dan Needs/Wants 50/30/20) = `SUM(amount - split_receivable_total)` dengan syarat `type = 'expense' AND NOT is_debt_settlement AND NOT is_investment_flow`.
> - **Pemasukan Efektif** = `SUM(amount)` dengan syarat `type = 'income' AND NOT is_debt_settlement AND NOT is_investment_flow`.

#### 5. `public.budgets`
- `id` (`uuid`, PK), `user_id`, `category_id` (FK → `categories.id` on delete cascade), `period_month` (`date`, selalu tanggal 1), `limit_amount` (`bigint`, check `> 0`).
- Unique index: `(user_id, category_id, period_month)`.

#### 6. `public.goals` *(Goal Menabung)*
- `id`, `user_id`, `title`, `target_amount` (`bigint > 0`), `current_amount` (`bigint >= 0`), `deadline` (`date`, nullable), `linked_account_id` (FK → `accounts.id` on delete set null, nullable), `status` (`'active' | 'completed' | 'cancelled'`), `sort_order` (`integer`, default `0`), `created_at`.

#### 7. `public.wishlist_items`
- `id`, `user_id`, `title`, `estimated_price` (`bigint > 0`), `priority` (`'high' | 'medium' | 'low'`), `sort_order` (`integer`, default `0`), `product_url`, `notes`, `status` (`'planned' | 'converted_to_goal' | 'purchased'`), `goal_id` (FK → `goals.id` on delete set null, nullable), `transaction_id` (FK → `transactions.id` on delete set null, nullable), `created_at`.

#### 8. `public.investments` & `public.investment_logs`
- **`investments`**: `id`, `user_id`, `name`, `asset_type` (`'reksadana' | 'saham' | 'emas' | 'deposito' | 'sbn' | 'kripto' | 'lainnya'`), `cost_basis` (`bigint >= 0`), `current_value` (`bigint >= 0`), `sort_order` (`integer`, default `0`), `notes`, `updated_at`, `created_at`.
- **`investment_logs`**: `id`, `investment_id` (FK → `investments.id` on delete cascade), `user_id`, `action` (`'buy' | 'sell' | 'valuation_update'`), `amount` (`bigint > 0`), `account_id` (FK → `accounts.id` on delete set null, nullable), `transaction_id` (FK → `transactions.id` on delete set null, nullable), `occurred_at`, `note`.

#### 9. `public.debts` & `public.debt_payments`
- **`debts`**: `id`, `user_id`, `direction` (`'debt' | 'receivable'`), `counterparty`, `total_amount` (`bigint > 0`), `remaining_amount` (`bigint >= 0`), `start_date` (`date`, default `current_date`), `due_date` (`date`, nullable), `status` (`'open' | 'partial' | 'paid'`), `origin_transaction_id` (FK → `transactions.id` on delete set null, nullable), `note`, `created_at`.
- **`debt_payments`**: `id`, `debt_id` (FK → `debts.id` on delete cascade), `user_id`, `amount` (`bigint > 0`), `transaction_id` (FK → `transactions.id` on delete set null, nullable), `paid_at`, `note`.

#### 10. `public.recurring_rules`
- `id`, `user_id`, `title`, `type` (`'income' | 'expense' | 'transfer'`), `account_id`, `to_account_id` (nullable), `category_id` (nullable), `amount` (`bigint > 0`), `frequency` (`'daily' | 'weekly' | 'monthly' | 'yearly'`), `day_of_month` (`smallint 1..31`, nullable), `next_run_date` (`date`), `last_run_date` (`date`, nullable), `auto_create` (`boolean`, default `false`), `is_active` (`boolean`, default `true`), `created_at`.

#### 11. `public.telegram_links`, `public.telegram_link_codes`, `public.telegram_pending_drafts`, & `public.cron_delivery_logs`
- **`telegram_links`**: `user_id` (PK), `telegram_chat_id` (`bigint`, unique), `telegram_username`, `notify_reminders` (`bool`), `notify_weekly_digest` (`bool`), `notify_monthly_digest` (`bool`), `linked_at`. *(Jika `telegram_chat_id` sudah tertaut ke user lain, proses `/link` menolak dan meminta user lama unlink dulu).*
- **`telegram_link_codes`**: `code` (`text`, PK, 6 karakter), `user_id`, `expires_at` (`+10 menit`), `used_at` (nullable).
- **`telegram_pending_drafts`**: `id` (`uuid`, PK), `user_id`, `telegram_chat_id` (`bigint`), `telegram_message_id` (`bigint`), `draft_payload` (`jsonb`), `receipt_path` (`text`, nullable), `status` (`'pending' | 'confirmed' | 'cancelled' | 'expired'`), `expires_at` (`+24 jam`), `created_at`. *(Memecahkan batas 64-byte `callback_data` Telegram: tombol inline cukup mengirim `tx_ok:<draft_id>` / `tx_no:<draft_id>`).*
- **`cron_delivery_logs`**: `id` (`uuid`, PK), `user_id`, `job_type` (`'reminder_daily' | 'digest_weekly' | 'digest_monthly'`), `period_key` (`text`, mis. `'2026-11-25'`), `sent_at` (`timestamptz`). Unique index: `(user_id, job_type, period_key)` untuk menjamin idempotensi pengiriman cron n8n.

#### 12. `public.dashboard_layouts` *(Workspace Kustom Ala Notion)*
- `user_id` (`uuid`, PK, FK → `auth.users.id` on delete cascade)
- `layout` (`jsonb`, not null — menyimpan daftar widget `id`, `visible`, `size`, `order`, serta `quickNote` tervalidasi; detail skema di [CHARTS_AND_INTERACTIVITY.md](./CHARTS_AND_INTERACTIVITY.md))
- `updated_at` (`timestamptz`, default `now()`)

#### 13. Onboarding Trigger (`handle_new_user()`)
Saat user baru terdaftar di `auth.users`, trigger otomatis mengisi:
1. Baris `public.profiles` (dengan `full_name` & default preferensi).
2. 3 akun awal di `public.accounts`: `Dompet Utama` (`cash`), `Rekening Bank` (`bank`), `E-Wallet` (`ewallet`).
3. Kategori default Indonesia di `public.categories` (lengkap dengan `budget_group`: `Makan & Minum` → `needs`, `Transportasi` → `needs`, `Tagihan & Utilitas` → `needs`, `Kesehatan` → `needs`, `Belanja` → `wants`, `Hiburan` → `wants`, `Tabungan & Investasi` → `savings`, serta `Gaji`, `Freelance`, `Bisnis`, `Hadiah` → `income`).

---

## 4. Integritas Data: Atomic PostgreSQL RPC Functions

Seluruh RPC mutasi keuangan ditulis sebagai **`SECURITY DEFINER SET search_path = public`** dengan aturan ketat:
- RPC versi client (`rpc_*`) selalu menetapkan `v_user_id := auth.uid()` (tolak jika `NULL`) dan memverifikasi kepemilikan setiap FK (`account_id`, `to_account_id`, `category_id`, `debt_id`, `goal_id`) serta kecocokan `category.type = tx.type`.
- RPC versi internal n8n (`internal_rpc_*`) di-`REVOKE` dari `anon` & `authenticated`, hanya bisa dieksekusi oleh `service_role`, menerima `p_user_id` yang sebelumnya diverifikasi dari `telegram_links`.

### Daftar RPC Utama
1. **`rpc_record_transaction(...)`**:
   - Cek `idempotency_key` (jika sudah ada, kembalikan transaksi lama tanpa mutasi ganda).
   - Validasi transfer: `to_account_id IS NOT NULL`, `to_account_id <> account_id`, dan **sumber transfer tidak boleh `credit_card`** (pembayaran tagihan CC selalu dari akun non-CC ke `credit_card`).
   - Aturan mutasi `accounts.balance`:
     - Non-CC: `income` ⇒ `+amount`, `expense` ⇒ `-amount`.
     - `credit_card`: `expense` ⇒ `+amount` (tagihan naik), `income`/refund ⇒ `-amount`.
     - `transfer` (`A` non-CC → `B`): `A.balance -= amount`; jika `B` non-CC maka `B.balance += amount`, jika `B` adalah `credit_card` maka `B.balance -= amount` (tagihan CC berkurang).
2. **`rpc_update_transaction(tx_id, ...)`**:
   - Mengunci baris akun terkait (`FOR UPDATE`), membalik efek saldo transaksi lama, memperbarui kolom transaksi, lalu menerapkan efek saldo baru dalam 1 transaksi SQL.
3. **`rpc_delete_transaction(tx_id)`**:
   - Menolak hapus langsung jika transaksi terhubung ke `debt_payments` atau `debts` yang sudah memiliki cicilan aktif (harus batalkan pembayaran utang dulu agar buku utang tidak yatim).
   - Membalik mutasi saldo pada `account_id` (dan `to_account_id`), menghapus transaksi, lalu mengembalikan `receipt_path` agar Next.js menghapus file fisiknya di Storage.
4. **`rpc_record_split_bill(...)`**:
   - Insert 1 transaksi `expense` dengan `amount = total_paid` dan `split_receivable_total = SUM(friend_shares)`, mengurangi saldo akun pembayar sebesar `total_paid`, lalu otomatis membuat N entri `debts` (`direction = 'receivable'`, `origin_transaction_id = tx.id`).
5. **`rpc_create_debt(...)` & `rpc_pay_debt(debt_id, amount, account_id, create_tx)`**:
   - `rpc_create_debt`: buat catatan utang/piutang (opsional tautkan ke akun likuid sebagai transaksi `is_debt_settlement = true` jika uang kas langsung berpindah).
   - `rpc_pay_debt`: insert `debt_payments`, kurangi `remaining_amount`, update `status` (`partial` / `paid`), dan opsional catat mutasi kas dengan `is_debt_settlement = true`.
6. **`rpc_contribute_goal(goal_id, amount, source_account_id)`**:
   - Tambah `goals.current_amount` (otomatis `status = 'completed'` jika tercapai).
   - Jika goal punya `linked_account_id` yang berbeda dari `source_account_id`, jalankan `transfer` otomatis (`source → linked_account`) sehingga Net Worth tetap akurat; jika tanpa `linked_account_id` (virtual earmark), hanya memperbarui progres alokasi tanpa mengurangi Net Worth secara palsu.
7. **`rpc_record_investment_tx(investment_id, action, amount, account_id)`**:
   - `buy`: tambah `cost_basis` & `current_value` sebesar `amount`, opsional potong `account_id` (`is_investment_flow = true`).
   - `sell`: kurangi `current_value` sebesar `amount` dan kurangi `cost_basis` secara proporsional (*average cost*: `cost_basis = ROUND(cost_basis * (1 - amount / old_current_value))`), opsional tambah ke `account_id` (`is_investment_flow = true`).
   - `valuation_update`: perbarui `current_value` ke nilai pasar terbaru tanpa memindahkan kas.
8. **`rpc_convert_wishlist_to_goal(wishlist_id, deadline)`** & **`rpc_purchase_wishlist_item(wishlist_id, account_id, category_id, actual_amount)`**:
   - Konversi 1 klik ke `goals` atau pembelian langsung menjadi `transactions` (`expense`) secara atomik.
9. **`rpc_execute_recurring_rule(rule_id, run_date)`**:
   - Pakai `idempotency_key = 'recurring:' || rule_id || ':' || run_date`, jalankan transaksi, perbarui `last_run_date` dan hitung `next_run_date` berikutnya (dengan clamping akhir bulan).

---

## 5. Keamanan: RLS, Storage, Rate Limit & Webhook

1. **Row Level Security (RLS) Ketat:**
   - Aktif pada 100% tabel di `public`.
   - `profiles`: policy menggunakan `auth.uid() = id`.
   - `transactions` & `accounts.balance`: client hanya mendapat `SELECT` pada `transactions`, sedangkan `INSERT/UPDATE/DELETE` transaksi dan mutasi `accounts.balance` dilakukan eksklusif melalui RPC (`SECURITY DEFINER`) agar integritas saldo tidak bisa dibypass lewat JS client. Client tetap bisa membuat akun baru (`balance = 0` atau saldo awal via RPC `rpc_create_account`), mengubah nama/limit/arsip akun, serta CRUD kategori/budget/wishlist.
   - `telegram_links`: client hanya diizinkan `SELECT`, `UPDATE` pada 3 kolom `notify_*`, dan `DELETE` (unlink). Kolom `telegram_chat_id` hanya boleh ditulis oleh `service_role` lewat alur verifikasi `/link <KODE>`.
2. **Supabase Storage (`receipts` bucket):**
   - Bucket **private**, batas ukuran file maksimal **5 MB**, MIME diizinkan hanya `image/jpeg`, `image/png`, `image/webp`.
   - Path: `{user_id}/{yyyy-mm}/{uuid}.{ext}`. Policy Storage mewajibkan prefix folder sama dengan `auth.uid()::text`.
   - File struk yang draft-nya dibatalkan/kedaluwarsa atau transaksinya dihapus ikut dibersihkan dari Storage.
3. **Keamanan Webhook Next.js ↔ n8n & Anti-Abuse:**
   - `/api/ai/receipt` dan `/api/ai/quick-add` wajib memverifikasi `supabase.auth.getUser()` (`401` jika belum login) dan menerapkan batas kuota harian per user (mis. 30 permintaan AI/hari) untuk melindungi biaya Gemini API.
   - Untuk foto struk dari web, Next.js mengunggah gambar (dikompresi di client) ke Supabase Storage lalu mengirim **Signed URL berdurasi 5 menit** ke n8n (bukan base64 besar) agar aman dari batas request body 4,5 MB Vercel.
   - Header otentikasi seragam: `X-DompetKu-Secret` di semua request Next.js → n8n.
   - Webhook Telegram → n8n divalidasi dengan `X-Telegram-Bot-Api-Secret-Token`.

---

## 6. Struktur Route, Next.js 16 & Rencana Migrasi

### 6.1 Route & Next.js 16 (`proxy.ts` + `cacheComponents: true`)
```text
src/
├── proxy.ts                         # Refresh sesi + proteksi SEMUA route privat
├── app/
│   ├── page.tsx                     # Landing page banner Eclipse (publik)
│   ├── login/page.tsx               # Login (publik)
│   ├── daftar/page.tsx              # Registrasi (publik)
│   ├── auth/
│   │   ├── actions.ts               # Server Actions auth
│   │   └── callback/route.ts        # OAuth & email confirmation callback
│   ├── (app)/                       # Route group privat dengan navigasi Eclipse
│   │   ├── layout.tsx               # Shell aplikasi (<Suspense> sekitar pembacaan sesi!)
│   │   ├── dashboard/page.tsx       # Net Worth, Saldo Likuid, Top Spending, Health Score 50/30/20, Quick-Add
│   │   ├── accounts/page.tsx        # Multi-Akun (Tunai, Bank, Multi E-Wallet, Multi Kartu Kredit)
│   │   ├── transactions/page.tsx    # Buku Kas, Transfer, Split Bill, Filter, Export CSV, Scan Struk AI
│   │   ├── calendar/page.tsx        # Kalender Arus Kas Harian + Grafik Tren & Komposisi
│   │   ├── budgets/page.tsx         # Budget Bulanan per Kategori & Kategori Kustom
│   │   ├── planning/page.tsx        # Dana Darurat, Goal Menabung, Wishlist & Investasi
│   │   ├── debts/page.tsx           # Utang & Piutang + Riwayat Cicilan
│   │   ├── recurring/page.tsx       # Transaksi Berulang & Jadwal Tagihan
│   │   └── settings/page.tsx        # Profil, Payday, Zona Waktu, Tautkan Telegram (/link), Preferensi Notif
│   └── api/
│       ├── ai/receipt/route.ts      # Validasi file → Storage → Signed URL → n8n WF-2 → draft JSON
│       ├── ai/quick-add/route.ts    # Teks natural → n8n WF-2 → draft JSON
│       └── export/csv/route.ts      # Stream CSV (UTF-8 BOM + sanitasi formula injection `=,+,-,@`)
```

- **Proteksi `src/lib/supabase/proxy.ts`:** Melindungi seluruh prefix privat (`/dashboard`, `/accounts`, `/transactions`, `/calendar`, `/budgets`, `/planning`, `/debts`, `/recurring`, `/settings`, dan `/api/ai/*`, `/api/export/*`). Bypass Mode Preview lokal saat env Supabase kosong dibatasi ketat hanya ketika `process.env.NODE_ENV !== 'production'`.
- **Kompatibilitas `cacheComponents: true`:** Tidak ada panggilan `cookies()`, `getUser()`, atau `new Date()` di top-level `layout.tsx` atau `page.tsx` tanpa pembungkus `<Suspense>` agar `next build` selalu lulus.

### 6.2 Rencana Migrasi dari Kode Starter Saat Ini
- Mengganti `supabase/schema.sql` starter (`wallets` lama) dengan skema penuh DompetKu v1 (`accounts`, `categories`, `transactions`, dst. — atau menyediakan script migrasi `ALTER` bila tabel `wallets` lama sudah berisi data di Supabase).
- Menghapus `src/app/dashboard/page.tsx` lama saat memindahkan ke `src/app/(app)/dashboard/page.tsx` agar tidak terjadi bentrok route ganda.

---

## 7. Spesifikasi Workflow n8n (4 Workflow Terstruktur)

### WF-1: Telegram Bot — Link Akun, Quick-Add Teks, Foto Struk & Konfirmasi
- **Trigger:** Telegram Trigger (`message`, `photo`, `callback_query`).
- **Alur:**
  1. `/link <KODE>`: validasi `telegram_link_codes` (aktif & belum dipakai) + pastikan `telegram_chat_id` belum dipakai user lain → upsert `telegram_links` → balas sukses.
  2. Pesan teks / foto: resolve `user_id` dari `telegram_links`, ambil `accounts` & `categories` user.
  3. Foto diunggah ke Storage (`receipts/{user_id}/...`) lalu diproses **Gemini Flash Vision**; teks diproses **Gemini Flash** (Structured JSON Output).
  4. Simpan hasil ke `telegram_pending_drafts` (`status = 'pending'`) dan kirim ringkasan ke Telegram dengan tombol inline ber-payload pendek (`tx_ok:<draft_id>`, `tx_no:<draft_id>`).
  5. Callback `tx_ok:<draft_id>`: panggil `internal_rpc_record_transaction` dengan `idempotency_key = 'tg_draft:' || draft_id` → tandai draft `confirmed` → balas saldo terbaru.
  6. Callback `tx_no:<draft_id>`: tandai draft `cancelled` & hapus file `receipt_path` dari Storage bila ada.
  7. Callback `rec_ok:<rule_id>:<date>`: memanggil `internal_rpc_execute_recurring_rule` dari pesan pengingat tagihan berulang WF-3.

### WF-2: Webhook AI Parser untuk Web Next.js
- **Trigger:** `POST /webhook/dompetku-ai-parse` (verifikasi header `X-DompetKu-Secret`).
- **Input JSON:** `{ mode: "receipt" | "text", text?, receiptSignedUrl?, mimeType?, accounts[], categories[] }`.
- **Output JSON:** `{ type, amount, merchant, category_id, account_id, occurred_at, note, confidence, items[] }`.
- **Fallback:** Timeout > 12 detik mengembalikan respon ramah ke Next.js agar pengguna tetap bisa mengisi manual.

### WF-3: Cron Harian — Pengingat H-3, Recurring & Cleanup Draft
- **Trigger:** Setiap hari pukul `08:00 WIB` (`0 1 * * *` UTC).
- **Alur:**
  1. Cek kartu kredit (`due_day` jatuh H-3 / H-0, `balance > 0`), utang/piutang (`due_date` H-3 / H-0), dan `recurring_rules` jatuh hari ini (clamping tanggal akhir bulan + rollover pergantian bulan/tahun).
  2. Jika `recurring_rules.auto_create = true`, panggil `internal_rpc_execute_recurring_rule`; jika `false`, kirim tombol konfirmasi inline `rec_ok:<rule_id>:<date>`.
  3. Gabungkan menjadi maks 1 pesan Telegram per user dan catat ke `cron_delivery_logs` (idempoten).
  4. Bersihkan `telegram_pending_drafts` yang `expires_at < now()` beserta file struk yatim di Storage.

### WF-4: Cron Rekap Mingguan & Bulanan Telegram
- **Trigger:** Mingguan (Minggu `20:00 WIB`) & Bulanan (tanggal 1 `09:00 WIB`, memperhitungkan siklus `profiles.payday`).
- **Alur:** Hitung ringkasan periode (pemasukan efektif, pengeluaran efektif, top 3 kategori, progres dana darurat, rasio 50/30/20), catat ke `cron_delivery_logs`, lalu kirim ke Telegram.

---

## 8. Formula Skor Kesehatan Keuangan (0–100) & Export CSV

- **Skor Kesehatan Keuangan (4 Pilar × 25 poin):**
  1. **Tabungan & Investasi (25 poin):** Proporsional terhadap `profiles.target_savings_pct` (jika pemasukan 0, pilar bernilai 0 dengan catatan "Belum ada pemasukan tercatat").
  2. **Dana Darurat (25 poin):** `(Total akun is_emergency_fund) / Target Dana Darurat`, dengan target = `emergency_fund_manual_target` atau `emergency_fund_months × rata-rata pengeluaran efektif 3 siklus terakhir` (fallback: pengeluaran bulan berjalan untuk user baru).
  3. **Beban Utang & CC (25 poin):** Penuh jika total kewajiban cicilan/tagihan ≤ 30% pemasukan bulanan, menurun linier hingga 0 di ≥ 60%.
  4. **Kepatuhan Budget (25 poin):** Persentase kategori ber-budget yang masih ≤ 100% batasnya (jika user belum set budget, tampilkan status "Belum diatur" dan beri saran buat budget pertama).
- **Export CSV (`/api/export/csv`):** Mendukung filter `from`, `to`, `accountId`, `categoryId`, `type`; diawali UTF-8 BOM (`\uFEFF`) untuk kompatibilitas Excel; nilai sel yang diawali `=`, `+`, `-`, `@` di-prefix petik tunggal (`'`) untuk mencegah CSV formula injection.

---

## 9. Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# n8n Webhook Bridge (Server-Only, JANGAN pakai prefix NEXT_PUBLIC_)
N8N_AI_WEBHOOK_URL=https://your-n8n-instance/webhook/dompetku-ai-parse
N8N_WEBHOOK_SECRET=your-random-32-char-secret
```

*(Di sisi instance n8n, simpan `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`, dan `N8N_WEBHOOK_SECRET` sebagai n8n Credentials.)*

---

## 10. Catatan Keputusan Builder & Ruang Implementasi
- **Keputusan teknis yang diterapkan di dokumen ini:** IDR bilangan bulat (`bigint`), zona waktu default `Asia/Jakarta`, signed URL 5 menit untuk upload struk ke n8n, batas 30 request AI/hari/user, tabel `telegram_pending_drafts` + `cron_delivery_logs`, serta `SECURITY DEFINER` RPC dengan proteksi tulis langsung pada `transactions`/`accounts.balance`.
- **Diserahkan ke tahap implementasi:** Pilihan library chart monokrom Eclipse (rekomendasi `recharts`), detail tata letak navigasi responsif, dan file template JSON workflow n8n siap-import (`n8n/workflows/*.json`).
