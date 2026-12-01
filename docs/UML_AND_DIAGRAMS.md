# DompetKu — UML, Activity, Sequence & State Diagrams

**Versi:** 1.0  
**Tanggal:** 25 November 2026  
**Dokumen Terkait:** [PRD.md](./PRD.md) · [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) · [API_DESIGN.md](./API_DESIGN.md)

---

## 1. Use Case Diagram

```mermaid
flowchart LR
  User(("Pengguna Web"))
  TeleUser(("Pengguna Telegram"))
  Cron(("n8n Scheduler"))

  subgraph DompetKu["Sistem DompetKu"]
    UC1["Daftar / Login & Kelola Profil"]
    UC2["Kelola Multi-Akun (Bank, E-Wallet, CC)"]
    UC3["Catat Transaksi, Transfer & Split Bill"]
    UC4["Scan Foto Struk & Quick-Add AI"]
    UC5["Lihat Kalender, Grafik & Top Spending"]
    UC6["Atur Budget & Cek Skor 50/30/20"]
    UC7["Kelola Dana Darurat, Goal, Wishlist & Investasi"]
    UC8["Kelola Utang, Piutang & Cicilan"]
    UC9["Atur Transaksi Berulang & Export CSV"]
    UC10["Tautkan Telegram (/link) & Atur Notif"]
    UC11["Kirim Pengingat H-3 & Rekap Berkala"]
  end

  User --> UC1
  User --> UC2
  User --> UC3
  User --> UC4
  User --> UC5
  User --> UC6
  User --> UC7
  User --> UC8
  User --> UC9
  User --> UC10

  TeleUser --> UC10
  TeleUser --> UC4
  TeleUser --> UC3

  Cron --> UC11
  Cron --> UC9
```

---

## 2. Domain / Class Diagram

```mermaid
classDiagram
  class Profile {
    +UUID id
    +String fullName
    +String currency
    +String timezone
    +Int payday
    +Int emergencyFundMonths
    +BigInt emergencyFundManualTarget
    +Int targetNeedsPct
    +Int targetWantsPct
    +Int targetSavingsPct
    +computeHealthScore() Int
  }

  class Account {
    +UUID id
    +String name
    +AccountType type
    +BigInt balance
    +BigInt creditLimit
    +Int billingDay
    +Int dueDay
    +Boolean isEmergencyFund
    +Boolean isArchived
    +availableLimit() BigInt
    +utilizationPct() Float
  }

  class Category {
    +UUID id
    +String name
    +CategoryType type
    +BudgetGroup budgetGroup
    +String icon
  }

  class Transaction {
    +UUID id
    +TxType type
    +BigInt amount
    +BigInt splitReceivableTotal
    +Boolean isDebtSettlement
    +Boolean isInvestmentFlow
    +String merchant
    +String note
    +String receiptPath
    +TxSource source
    +DateTime occurredAt
    +personalExpenseAmount() BigInt
  }

  class Budget {
    +UUID id
    +Date periodMonth
    +BigInt limitAmount
  }

  class Goal {
    +UUID id
    +String title
    +BigInt targetAmount
    +BigInt currentAmount
    +Date deadline
    +GoalStatus status
    +monthlyRequiredSaving() BigInt
  }

  class WishlistItem {
    +UUID id
    +String title
    +BigInt estimatedPrice
    +Priority priority
    +WishlistStatus status
  }

  class Investment {
    +UUID id
    +String name
    +AssetType assetType
    +BigInt costBasis
    +BigInt currentValue
    +profitLossPct() Float
  }

  class Debt {
    +UUID id
    +DebtDirection direction
    +String counterparty
    +BigInt totalAmount
    +BigInt remainingAmount
    +Date startDate
    +Date dueDate
    +DebtStatus status
  }

  class RecurringRule {
    +UUID id
    +String title
    +TxType type
    +BigInt amount
    +Frequency frequency
    +Date nextRunDate
    +Boolean autoCreate
  }

  Profile "1" --> "*" Account : owns
  Profile "1" --> "*" Category : defines
  Account "1" --> "*" Transaction : mutates
  Category "0..1" --> "*" Transaction : tags
  Category "1" --> "*" Budget : limits
  Account "0..1" <-- "*" Goal : stores_in
  WishlistItem "0..1" --> "0..1" Goal : converts_to
  Transaction "0..1" --> "*" Debt : split_creates
  Profile "1" --> "*" Investment : holds
  Profile "1" --> "*" RecurringRule : schedules
```

---

## 3. Activity Diagrams

### 3.1 Activity — Catat Transaksi, Transfer & Split Bill
```mermaid
flowchart TD
  Start(["Mulai: Buka Form Transaksi"]) --> PickType{"Pilih Jenis"}
  PickType -->|"Pemasukan / Pengeluaran"| FillBasic["Isi Nominal, Akun, Kategori, Tanggal, Catatan"]
  PickType -->|"Transfer"| FillTransfer["Pilih Akun Sumber (Non-CC), Akun Tujuan, Nominal"]

  FillBasic --> IsSplit{"Aktifkan Split Bill? (Khusus Pengeluaran)"}
  IsSplit -->|"Tidak"| SubmitTx["Kirim ke Server Action"]
  IsSplit -->|"Ya"| AddFriends["Tambah Daftar Teman & Nominal Porsi Masing-masing"]
  AddFriends --> CheckShares{"Total Porsi Teman < Total Bayar?"}
  CheckShares -->|"Tidak"| ErrShare["Tampilkan Pesan Validasi"] --> AddFriends
  CheckShares -->|"Ya"| CallSplitRPC["Panggil rpc_record_split_bill"]
  CallSplitRPC --> Done(["Saldo Terupdate + Piutang Terbentuk + UI Refresh"])

  FillTransfer --> CheckSame{"Sumber != Tujuan?"}
  CheckSame -->|"Tidak"| ErrSame["Tampilkan Error Akun Sama"] --> FillTransfer
  CheckSame -->|"Ya"| SubmitTx

  SubmitTx --> CallTxRPC["Panggil rpc_record_transaction (Atomic)"]
  CallTxRPC --> Done
```

### 3.2 Activity — Scan Foto Struk AI (Web)
```mermaid
flowchart TD
  Start(["User Pilih / Foto Struk"]) --> Compress["Kompresi Gambar di Browser (<= 1.5 MB)"]
  Compress --> Upload["POST /api/ai/receipt"]
  Upload --> AuthQuota{"Auth Valid & Kuota Harian Tersedia?"}
  AuthQuota -->|"Tidak"| ErrAuth["Tampilkan Error 401 / 429"] --> EndFail(["Selesai"])
  AuthQuota -->|"Ya"| SaveStorage["Upload ke Supabase Storage Privat + Buat Signed URL 5m"]
  SaveStorage --> CallN8N["Kirim Signed URL + Daftar Akun/Kategori ke n8n WF-2"]
  CallN8N --> AiOk{"Gemini Flash Sukses (< 12s)?"}
  AiOk -->|"Tidak / Timeout"| Fallback["Buka Form Manual (Foto Struk Tetap Terlampir)"] --> Confirm
  AiOk -->|"Ya"| Prefill["Tampilkan Kartu Konfirmasi Draft Terisi Otomatis"] --> Confirm{"User Konfirmasi / Edit?"}
  Confirm -->|"Batal"| DeleteImg["Hapus File Struk di Storage"] --> EndCancel(["Batal"])
  Confirm -->|"Simpan"| SaveRPC["Panggil rpc_record_transaction dengan receipt_path"] --> EndOk(["Tersimpan & Saldo Terupdate"])
```

### 3.3 Activity — Penautan Akun Telegram (`/link`)
```mermaid
flowchart TD
  A(["User Buka /settings"]) --> B["Klik 'Buat Kode Telegram'"]
  B --> C["Simpan Kode 6 Digit di telegram_link_codes (TTL 10m)"]
  C --> D["User Kirim '/link KODE' ke Bot Telegram DompetKu"]
  D --> E["n8n WF-1 Validasi Kode & Cek Expired / Used"]
  E --> F{"Kode Valid & Chat ID Belum Tertaut User Lain?"}
  F -->|"Tidak"| G["Bot Balas Pesan Error & Minta Generate Ulang"] --> End1(["Selesai"])
  F -->|"Ya"| H["Upsert telegram_links & Tandai Kode Terpakai"]
  H --> I["Bot Balas 'Akun DompetKu Berhasil Tertaut!'"] --> End2(["Siap Catat via Telegram"])
```

---

## 4. Sequence Diagrams

### 4.1 Sequence — Foto Struk & Quick-Add via Telegram (WF-1)
```mermaid
sequenceDiagram
  autonumber
  actor U as Pengguna Telegram
  participant TG as Telegram Bot API
  participant N8N as n8n (WF-1)
  participant SB as Supabase (DB & Storage)
  participant AI as Gemini Flash

  U->>TG: Kirim Foto Struk / Teks ("kopi 28rb gopay")
  TG->>N8N: Webhook Update (Secret Token Verified)
  N8N->>SB: Lookup user_id via telegram_links (chat_id)
  alt Belum Tertaut
    N8N->>TG: Balas instruksi /link dari /settings
  else Sudah Tertaut
    N8N->>SB: Ambil accounts & categories user
    opt Jika Foto Struk
      N8N->>TG: Download file foto
      N8N->>SB: Upload ke Storage receipts/{user_id}/...
    end
    N8N->>AI: Kirim gambar/teks + daftar akun & kategori (JSON Schema)
    AI-->>N8N: Structured Draft JSON
    N8N->>SB: Insert telegram_pending_drafts (status='pending')
    N8N->>TG: Kirim Ringkasan + Tombol [✓ Simpan] [✕ Batal]
    U->>TG: Klik [✓ Simpan] (callback: tx_ok:<draft_id>)
    TG->>N8N: Callback Query
    N8N->>SB: Call internal_rpc_record_transaction (idempotency_key)
    SB-->>N8N: Transaksi tersimpan + saldo baru
    N8N->>SB: Update draft status='confirmed'
    N8N->>TG: Edit pesan: "Tersimpan! Sisa saldo GoPay: Rp ..."
  end
```

### 4.2 Sequence — Cron Pengingat H-3 & Recurring (WF-3)
```mermaid
sequenceDiagram
  autonumber
  participant CRON as n8n Schedule (08:00 WIB)
  participant SB as Supabase DB
  participant TG as Telegram Bot API
  actor U as Pengguna

  CRON->>SB: Query user aktif (notify_reminders=true)
  SB-->>CRON: Daftar CC due H-3/H-0, Utang/Piutang due, Recurring rules hari ini
  loop Untuk Setiap User yang Punya Item Jatuh Tempo
    CRON->>SB: Cek cron_delivery_logs (idempotensi harian)
    alt Belum Dikirim Hari Ini
      opt Recurring Rule auto_create = true
        CRON->>SB: Call internal_rpc_execute_recurring_rule
      end
      CRON->>TG: Kirim 1 Pesan Ringkas Pengingat (+ tombol konfirmasi bila manual)
      TG-->>U: Notifikasi Telegram
      CRON->>SB: Insert cron_delivery_logs
    end
  end
```

---

## 5. State Diagrams

### 5.1 Lifecycle Status Utang & Piutang (`debts.status`)
```mermaid
stateDiagram-v2
  [*] --> open : Catat Utang/Piutang Baru (remaining = total)
  open --> partial : Bayar Cicilan (0 < paid < remaining)
  open --> paid : Bayar Lunas Sekaligus (paid = remaining)
  partial --> partial : Bayar Cicilan Berikutnya
  partial --> paid : Bayar Sisa Akhir (remaining = 0)
  paid --> [*]
```

### 5.2 Lifecycle Draft Telegram (`telegram_pending_drafts.status`)
```mermaid
stateDiagram-v2
  [*] --> pending : AI Selesai Parse & Kirim Inline Keyboard
  pending --> confirmed : User Klik [✓ Simpan] -> RPC Sukses
  pending --> cancelled : User Klik [✕ Batal] -> Hapus Foto Storage
  pending --> expired : > 24 Jam (Dibarsihkan Cron WF-3) -> Hapus Foto Storage
  confirmed --> [*]
  cancelled --> [*]
  expired --> [*]
```

### 5.3 Lifecycle Wishlist (`wishlist_items.status`)
```mermaid
stateDiagram-v2
  [*] --> planned : Tambah Wishlist Baru
  planned --> converted_to_goal : Konversi 1 Klik -> Buat Goal Menabung
  planned --> purchased : Tandai Dibeli -> Catat Transaksi Expense
  converted_to_goal --> purchased : Goal Tercapai & Barang Dibeli
  purchased --> [*]
```
