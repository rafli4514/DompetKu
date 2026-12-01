# DompetKu — Panduan Import & Konfigurasi Workflow n8n

Folder `n8n/workflows/` ini berisi **4 file JSON workflow n8n** siap-import yang sesuai dengan cetak biru di [docs/N8N_WORKFLOWS.md](../docs/N8N_WORKFLOWS.md).

## Daftar File Workflow

1. **`wf2-web-ai-parser.json`** *(Prioritas Pertama)*
   - Menerima request `POST /webhook/dompetku-ai-parse` dari aplikasi web Next.js (`/api/ai/quick-add` dan `/api/ai/receipt`).
   - Memverifikasi header `X-DompetKu-Secret`, meneruskan teks/gambar struk ke **Gemini 2.5 Flash** dengan *Structured JSON Output*, dan mengembalikan JSON transaksi ke Next.js.
2. **`wf1-telegram-bot.json`**
   - Menangani Bot Telegram DompetKu: perintah `/link <KODE>` (memanggil `internal_rpc_link_telegram` di Supabase), pesan teks bebas, dan foto struk belanja.
3. **`wf3-daily-reminders-cron.json`**
   - Jadwal harian pukul `08:00 WIB` untuk pengingat H-3 Kartu Kredit, Utang/Piutang, eksekusi `recurring_rules`, serta pembersihan draft expired.
4. **`wf4-periodic-digest-cron.json`**
   - Jadwal rekap mingguan (Minggu `20:00 WIB`) & bulanan (Tanggal 1 `09:00 WIB`) ke Telegram.

## Cara Setup Cepat (5 Menit)

1. **Siapkan Bot Telegram:**
   - Chat `@BotFather` di Telegram → kirim `/newbot` → simpan **Bot Token** dan username bot.
2. **Set Environment Variables di Server n8n:**
   ```env
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   GEMINI_API_KEY=your-gemini-api-key
   N8N_WEBHOOK_SECRET=sama-persis-dengan-env-nextjs-kamu
   ```
3. **Import ke n8n:**
   - Buka Dashboard n8n → **Add Workflow** → menu `⋯` kanan atas → **Import from File...** → pilih file dari `n8n/workflows/`.
   - Pada `WF-1`, pilih credential **Telegram API** yang berisi Bot Token kamu, lalu klik **Activate**.
4. **Hubungkan ke `.env.local` di Next.js:**
   - Salin Production URL dari node Webhook di `WF-2` ke `N8N_AI_WEBHOOK_URL` di `.env.local` beserta `N8N_WEBHOOK_SECRET` dan `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`.
