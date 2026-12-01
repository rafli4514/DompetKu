# DompetKu — API, Server Actions & RPC Contract Design

**Versi:** 1.0  
**Tanggal:** 25 November 2026  
**Dokumen Terkait:** [PRD.md](./PRD.md) · [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) · [SECURITY.md](./SECURITY.md)

---

## 1. Pola Komunikasi Data DompetKu

DompetKu memakai 4 jalur komunikasi terstruktur agar tidak ada endpoint duplikat:

| Jalur | Digunakan Untuk | Autentikasi |
|---|---|---|
| **Next.js Server Actions** (`src/app/(app)/*/actions.ts`) | Seluruh mutasi UI web (CRUD akun, transaksi, transfer, split bill, budget, goals, wishlist, investasi, utang, recurring, settings) | Session Cookie (`supabase.auth.getUser()`) |
| **Next.js Route Handlers** (`src/app/api/**`) | Upload multipart foto struk AI, quick-add AI, streaming file export CSV, dan OAuth callback | Session Cookie (`supabase.auth.getUser()`) |
| **Supabase PostgreSQL RPC** (`public.rpc_*` / `internal_rpc_*`) | Seluruh operasi mutasi saldo & entitas finansial secara atomik | `auth.uid()` (web) / `service_role` (n8n) |
| **n8n HTTP Webhook & Telegram Bot API** | Ekstraksi AI terpusat (Gemini Flash) dan interaksi Bot Telegram | `X-DompetKu-Secret` / `X-Telegram-Bot-Api-Secret-Token` |

---

## 2. Konvensi Response & Error Envelope

### 2.1 Format Error Standar (Route Handlers)
```json
{
  "ok": false,
  "error": {
    "code": "INVALID_FILE_TYPE | RATE_LIMITED | UNAUTHORIZED | AI_TIMEOUT | VALIDATION_ERROR | INTERNAL_ERROR",
    "message": "Pesan ramah berbahasa Indonesia untuk ditampilkan ke pengguna."
  }
}
```

### 2.2 Format Return Server Actions
```ts
export type ActionResult<T = void> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
```

---

## 3. Next.js Route Handlers (HTTP REST Endpoints)

### 3.1 `GET /auth/callback`
- **Fungsi:** Menukar PKCE `code` dari Supabase Email Confirmation atau Google OAuth menjadi sesi cookie SSR.
- **Query Params:** `code` (string), `next` (path relatif aman, default `/dashboard`).
- **Response:** `302 Redirect` ke `next` atau `/login?error=auth_callback_failed`.

### 3.2 `POST /api/ai/receipt`
- **Fungsi:** Mengunggah foto struk belanja/QRIS ke Supabase Storage privat, meminta n8n (`WF-2`) mengekstrak data via Gemini Flash Vision, dan mengembalikan draft transaksi untuk dikonfirmasi user di UI.
- **Content-Type:** `multipart/form-data`
- **Form Fields:**
  - `file` (`File`, wajib — `image/jpeg`, `image/png`, `image/webp`, maksimal `5 MB`, disarankan dikompresi di client ≤ 1.5 MB).
- **Proses Server:**
  1. Verifikasi sesi (`401` jika tidak login).
  2. Cek kuota AI harian user (maks 30 request/hari → `429 RATE_LIMITED`).
  3. Validasi MIME & ukuran file (`400 INVALID_FILE_TYPE` / `413 FILE_TOO_LARGE`).
  4. Upload ke bucket privat `receipts/{user_id}/{yyyy-mm}/{uuid}.{ext}` lalu buat Signed URL (`300s`).
  5. Ambil daftar ringkas `accounts` & `categories` user lalu kirim `POST` ke `N8N_AI_WEBHOOK_URL` dengan header `X-DompetKu-Secret`.
- **Response `200 OK`:**
```json
{
  "ok": true,
  "data": {
    "receipt_path": "a1b2c3/2026-11/f9e8d7.jpg",
    "draft": {
      "type": "expense",
      "amount": 54500,
      "merchant": "Alfamart Sudirman",
      "category_id": "uuid-category",
      "account_id": "uuid-account",
      "occurred_at": "2026-11-25",
      "note": "Air mineral, roti, tisu",
      "confidence": 0.93,
      "items": [
        { "name": "Air Mineral 600ml", "price": 4500 },
        { "name": "Roti Tawar", "price": 18000 },
        { "name": "Tisu Wajah", "price": 32000 }
      ]
    }
  }
}
```
- **Error Khusus:** `504 AI_TIMEOUT` (jika n8n > 12 detik; UI tetap menampilkan form manual dengan `receipt_path` terlampir).

### 3.3 `POST /api/ai/quick-add`
- **Fungsi:** Mengubah kalimat bahasa natural menjadi draft transaksi terstruktur.
- **Request JSON:**
```json
{
  "text": "beli kopi kenangan 28rb pake gopay tadi siang"
}
```
- **Validasi:** `text` wajib, 3–300 karakter, cek kuota AI harian.
- **Response `200 OK`:**
```json
{
  "ok": true,
  "data": {
    "draft": {
      "type": "expense",
      "amount": 28000,
      "merchant": "Kopi Kenangan",
      "category_id": "uuid-makan-minum",
      "account_id": "uuid-gopay",
      "occurred_at": "2026-11-25",
      "note": "Beli kopi kenangan",
      "confidence": 0.96
    }
  }
}
```

### 3.4 `GET /api/export/csv`
- **Fungsi:** Mengunduh rekap riwayat transaksi terfilter dalam format `.csv` (kompatibel Excel Indonesia).
- **Query Params (opsional):**
  - `from` (`YYYY-MM-DD`)
  - `to` (`YYYY-MM-DD`)
  - `accountId` (`uuid`)
  - `categoryId` (`uuid`)
  - `type` (`income | expense | transfer`)
- **Headers Response:**
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="dompetku-transaksi-2026-11.csv"`
- **Kolom CSV:** `Tanggal,Jenis,Akun,Akun Tujuan,Kategori,Merchant,Nominal (IDR),Porsi Piutang Split,Pengeluaran Pribadi,Catatan,Sumber`
- **Hardening:** Diawali UTF-8 BOM (`\uFEFF`) dan nilai yang diawali `=`, `+`, `-`, `@` di-escape dengan awalan `'`.

---

## 4. Katalog Server Actions per Modul

| Modul | File | Actions |
|---|---|---|
| Auth | `src/app/auth/actions.ts` | `signInWithEmail`, `signUpWithEmail`, `signInWithGoogle`, `signOut` |
| Dashboard & Workspace | `src/app/(app)/dashboard/actions.ts` | `saveDashboardLayout`, `resetDashboardLayout`, `saveQuickFinanceNote` |
| Akun | `src/app/(app)/accounts/actions.ts` | `createAccount`, `updateAccount`, `archiveAccount`, `toggleEmergencyFundFlag`, `reorderAccounts` |
| Transaksi | `src/app/(app)/transactions/actions.ts` | `recordTransaction`, `updateTransaction`, `deleteTransaction`, `recordSplitBill`, `getReceiptSignedUrl` |
| Kategori & Budget | `src/app/(app)/budgets/actions.ts` | `createCategory`, `updateCategory`, `deleteCategory`, `upsertMonthlyBudget`, `deleteMonthlyBudget` |
| Perencanaan | `src/app/(app)/planning/actions.ts` | `updateEmergencyFundConfig`, `createGoal`, `contributeGoal`, `updateGoalStatus`, `reorderGoals`, `createWishlist`, `moveWishlistCard`, `convertWishlistToGoal`, `purchaseWishlistItem`, `deleteWishlist`, `createInvestment`, `recordInvestmentTx`, `reorderInvestments` |
| Utang & Piutang | `src/app/(app)/debts/actions.ts` | `createDebt`, `payDebt`, `deleteDebt` |
| Berulang | `src/app/(app)/recurring/actions.ts` | `createRecurringRule`, `toggleRecurringRule`, `executeRecurringNow`, `deleteRecurringRule` |
| Pengaturan | `src/app/(app)/settings/actions.ts` | `updateProfilePreferences`, `generateTelegramLinkCode`, `updateTelegramNotifications`, `unlinkTelegram` |

---

## 5. Kontrak PostgreSQL RPC Functions (Supabase)

Semua RPC menggunakan `SECURITY DEFINER SET search_path = public`.

| RPC Function | Parameter Utama | Efek Atomik |
|---|---|---|
| `rpc_create_account` | `p_name, p_type, p_initial_balance, p_credit_limit, p_billing_day, p_due_day, p_is_emergency_fund` | Validasi aturan CC vs non-CC → insert `accounts` |
| `rpc_record_transaction` | `p_type, p_account_id, p_to_account_id, p_category_id, p_amount, p_merchant, p_note, p_occurred_at, p_receipt_path, p_metadata, p_source, p_idempotency_key` | Cek idempotensi → validasi kepemilikan & transfer non-CC → insert `transactions` → update `accounts.balance` |
| `rpc_update_transaction` | `p_tx_id, ...fields_baru` | Lock akun lama & baru (`FOR UPDATE`) → balik mutasi lama → update tx → terapkan mutasi baru |
| `rpc_delete_transaction` | `p_tx_id` | Tolak jika terkait `debt_payments`/split bill berbayar → balik saldo → hapus tx → return `receipt_path` |
| `rpc_record_split_bill` | `p_account_id, p_category_id, p_total_amount, p_merchant, p_note, p_occurred_at, p_shares jsonb` | Insert 1 tx `expense` (`amount = total`, `split_receivable_total = sum(shares)`) → potong saldo akun → insert N baris `debts` (`receivable`) |
| `rpc_create_debt` | `p_direction, p_counterparty, p_amount, p_start_date, p_due_date, p_note, p_account_id` | Insert `debts` → jika `p_account_id` diisi, insert tx `is_debt_settlement = true` & update saldo |
| `rpc_pay_debt` | `p_debt_id, p_amount, p_account_id, p_create_tx, p_note` | Validasi `p_amount <= remaining_amount` → insert `debt_payments` → update `debts.remaining_amount` & `status` → opsional mutasi kas (`is_debt_settlement = true`) |
| `rpc_contribute_goal` | `p_goal_id, p_amount, p_source_account_id` | Update `goals.current_amount` & `status` → jika `linked_account_id` berbeda, jalankan transfer otomatis |
| `rpc_record_investment_tx` | `p_investment_id, p_action, p_amount, p_account_id, p_note` | Update `cost_basis` (average cost saat `sell`) & `current_value` → insert `investment_logs` → opsional mutasi kas (`is_investment_flow = true`) |
| `rpc_convert_wishlist_to_goal` | `p_wishlist_id, p_deadline, p_linked_account_id` | Insert `goals` → update `wishlist_items.status = 'converted_to_goal'` & `goal_id` |
| `rpc_purchase_wishlist_item` | `p_wishlist_id, p_account_id, p_category_id, p_actual_amount` | Catat tx `expense` → update `wishlist_items.status = 'purchased'` & `transaction_id` |
| `rpc_execute_recurring_rule` | `p_rule_id, p_run_date` | Idempotency key `recurring:<rule_id>:<run_date>` → catat tx → update `last_run_date` & `next_run_date` |
| `internal_rpc_record_transaction` | `p_user_id, ...` (`service_role` only) | Dipanggil WF-1 n8n setelah konfirmasi Telegram |
| `internal_rpc_execute_recurring_rule` | `p_user_id, p_rule_id, p_run_date` (`service_role` only) | Dipanggil WF-3 / WF-1 n8n |

---

## 6. Kontrak Webhook n8n & Perintah Telegram Bot

### 6.1 Webhook Next.js → n8n (`POST /webhook/dompetku-ai-parse`)
- **Headers Wajib:**
  - `Content-Type: application/json`
  - `X-DompetKu-Secret: <N8N_WEBHOOK_SECRET>`
- **Body Request:**
```json
{
  "mode": "receipt | text",
  "text": "opsional jika mode=text",
  "receiptSignedUrl": "opsional jika mode=receipt (TTL 5 menit)",
  "mimeType": "image/jpeg",
  "timezone": "Asia/Jakarta",
  "today": "2026-11-25",
  "accounts": [
    { "id": "uuid", "name": "GoPay", "type": "ewallet" }
  ],
  "categories": [
    { "id": "uuid", "name": "Makan & Minum", "type": "expense" }
  ]
}
```

### 6.2 Daftar Command & Callback Telegram Bot (WF-1)
| Input Telegram | Fungsi |
|---|---|
| `/start` | Pesan sambutan + panduan menautkan akun dari `/settings` |
| `/link <KODE>` | Menautkan `telegram_chat_id` ke akun DompetKu (validasi kode 6 digit) |
| `/saldo` | Menampilkan ringkasan saldo seluruh akun aktif & total likuid/tagihan CC |
| `/ringkasan` | Menampilkan total pemasukan, pengeluaran, dan top 3 kategori bulan berjalan |
| *Teks bebas* | Diparse AI → simpan ke `telegram_pending_drafts` → balas tombol `[✓ Simpan]` / `[✕ Batal]` |
| *Foto struk* | Upload ke Storage → parse Gemini Vision → simpan draft → balas tombol `[✓ Simpan]` / `[✕ Batal]` |
| `callback: tx_ok:<draft_id>` | Eksekusi `internal_rpc_record_transaction` + balas saldo terbaru |
| `callback: tx_no:<draft_id>` | Batalkan draft + hapus foto struk sementara di Storage |
| `callback: rec_ok:<rule_id>:<date>` | Konfirmasi & catat tagihan berulang dari pesan pengingat WF-3 |
