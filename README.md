<p align="center">
  <img src="public/logo/wallet-coin-logo-plain.svg" alt="DompetKu logo" width="84" />
</p>

<p align="center">
  <a href="https://dompetkyu.vercel.app"><img src="https://img.shields.io/badge/Live-dompetkyu.vercel.app-00966b?style=flat-square&logo=vercel&logoColor=white" alt="Live App" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-00966b?style=flat-square" alt="MIT License" /></a>
  <a href="https://github.com/rafli4514/DompetKu/graphs/contributors"><img src="https://img.shields.io/github/contributors/rafli4514/DompetKu?style=flat-square" alt="Contributors" /></a>
  <img src="https://img.shields.io/badge/Next.js-16.4-0f1f1a?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Auth-Clerk-6c47ff?style=flat-square&logo=clerk&logoColor=white" alt="Clerk" />
  <img src="https://img.shields.io/badge/Database-Supabase-3ecf8e?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
</p>

# DompetKu

[Live App](https://dompetkyu.vercel.app) · [Dokumentasi](./docs/README.md) · [Deploy ke Vercel](./docs/DEPLOYMENT_VERCEL.md) · [Arsitektur](./ARCHITECTURE.md)

> Kelola uangmu lebih tenang.
> DompetKu mencatat arus kasmu. Kamu tetap fokus pada tujuan hidupmu.

DompetKu adalah aplikasi pengelolaan keuangan pribadi berbasis web dan Mobile PWA. Kamu bisa memantau seluruh saldo bank, e-wallet, kartu kredit, budget 50/30/20, investasi live, hingga utang-piutang dalam satu dashboard modular yang bersih.

Catat transaksi cukup dengan mengetik kalimat santai, menjepret foto struk langsung pakai kamera HP (Gemini AI OCR), atau mengirim pesan dan foto ke Bot Telegram (`@DompetKyuBot`) — semuanya tersinkron realtime ke web tanpa perlu refresh.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-dashboard-dark.webp" />
  <img alt="Dashboard DompetKu: ringkasan kekayaan bersih, catat cepat AI, kamera struk, dan grafik arus kas" src="public/images/showcase/desktop-dashboard-light.webp" />
</picture>

Atur tata letak widget dashboard dengan drag-and-drop, aktifkan **Privacy Mode** (`Rp ••••••`) kapan saja, dan buka **Command Palette** (`Ctrl+K`) untuk berpindah halaman secepat kilat.

## Demo Video

<video src="docs/media/dompetku-demo.mp4" poster="docs/media/landing-hero-dark.png" controls playsinline muted preload="metadata" width="100%">
  Browser tidak mendukung video inline. Putar langsung di <a href="docs/media/dompetku-demo.mp4">docs/media/dompetku-demo.mp4</a>.
</video>

## Preview

| Buku Kas & Transaksi | Budget 50/30/20 |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-transactions-dark.webp" /><img alt="Halaman Transaksi DompetKu dengan filter cepat, split bill, dan export CSV" src="public/images/showcase/desktop-transactions-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-budgets-dark.webp" /><img alt="Halaman Budget 50/30/20 DompetKu dengan status batas anggaran bulanan" src="public/images/showcase/desktop-budgets-light.webp" /></picture> |

| Multi-Dompet & Kartu Kredit | Portofolio Investasi Live |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-accounts-dark.webp" /><img alt="Halaman Akun dan Kartu Kredit DompetKu" src="public/images/showcase/desktop-accounts-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-investments-dark.webp" /><img alt="Halaman Investasi saham, emas, dan kripto live DompetKu" src="public/images/showcase/desktop-investments-light.webp" /></picture> |

| Perencanaan & Wishlist | Utang & Piutang |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-planning-dark.webp" /><img alt="Halaman Perencanaan Dana Darurat, Goal Menabung, dan Kanban Wishlist" src="public/images/showcase/desktop-planning-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/desktop-debts-dark.webp" /><img alt="Halaman Utang dan Piutang Split Bill DompetKu" src="public/images/showcase/desktop-debts-light.webp" /></picture> |

### Mobile PWA

| Dashboard | Transaksi | Budget | Investasi |
|---|---|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/mobile-dashboard-dark.webp" /><img alt="Mobile Dashboard DompetKu" src="public/images/showcase/mobile-dashboard-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/mobile-transactions-dark.webp" /><img alt="Mobile Transaksi DompetKu" src="public/images/showcase/mobile-transactions-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/mobile-budgets-dark.webp" /><img alt="Mobile Budget DompetKu" src="public/images/showcase/mobile-budgets-light.webp" /></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="public/images/showcase/mobile-investments-dark.webp" /><img alt="Mobile Investasi DompetKu" src="public/images/showcase/mobile-investments-light.webp" /></picture> |

Buka [ARCHITECTURE.md](./ARCHITECTURE.md) untuk desain sistem dan arsitektur.
Buka [docs/README.md](./docs/README.md) untuk indeks dokumentasi lengkap.

## Fitur Utama

- **Dashboard Modular:** Drag-and-drop & resize 13 widget, Privacy Mode, dan Command Palette (`Ctrl+K`).
- **AI Quick-Add & Scan Struk Kamera:** Ketik bebas atau jepret foto struk langsung lewat kamera HP (Gemini AI OCR).
- **Bot Telegram Realtime:** Catat transaksi, kirim foto struk, dan cek `/saldo` atau `/rekap` di Telegram — langsung sinkron ke web.
- **Multi-Dompet & Kartu Kredit:** Bank, E-Wallet, Dana Darurat, limit CC, jatuh tempo, dan bayar tagihan 1 klik.
- **Buku Kas, Split Bill & Export CSV:** Pemasukan, pengeluaran, transfer antar akun, split bill otomatis menjadi piutang, dan unduh CSV.
- **Budget 50/30/20, Investasi & Perencanaan:** Batas anggaran bulanan, harga saham/emas/kripto live, kalkulator dana darurat, goal menabung, wishlist kanban, utang-piutang, dan jadwal rutin otomatis.
- **Tema Adaptif & PWA:** 3 palet tema (**Emerald**, **Fresh**, **Eclipse**) dalam Light & Dark Mode.

## Quick start

### Deploy ke Vercel (Disarankan)

DompetKu dirancang 100% native untuk **Vercel** (termasuk Hobby Plan) tanpa perlu Docker.

1. Import repository ini di [Vercel](https://vercel.com/new).
2. Jalankan [supabase/schema.sql](./supabase/schema.sql) di Supabase SQL Editor.
3. Isi Environment Variables dari [.env.example](./.env.example) lalu deploy.

Lihat panduan lengkap termasuk pendaftaran webhook Telegram & cron di [docs/DEPLOYMENT_VERCEL.md](./docs/DEPLOYMENT_VERCEL.md).

### Run locally

Pastikan [Node.js](https://nodejs.org) 20+ sudah terpasang.

```bash
# 1. Clone & instal dependensi
git clone https://github.com/rafli4514/DompetKu.git
cd DompetKu
npm install

# 2. Salin konfigurasi environment
cp .env.example .env.local

# 3. Jalankan server dev
npm run dev
```

Buka aplikasi di http://localhost:3000.

### Integrasi Bot Telegram

Untuk menghubungkan bot Telegram lokal atau produksi:

```bash
# Mode lokal (polling)
npm run telegram:poll

# Mode produksi Vercel (daftarkan webhook 1x)
npm run telegram:webhook
```

Lalu buka halaman **Pengaturan (`/settings`)** di DompetKu untuk menautkan akun Telegram kamu dalam 1 klik.

## License

[MIT](./LICENSE)

## Maintainers

<p align="center">
  <a href="https://github.com/rafli4514"><img src="https://images.weserv.nl/?url=github.com/rafli4514.png&mask=circle&w=96&h=96" width="96" alt="Muhammad Rafli Aulia (@rafli4514)" /></a>
  &nbsp;&nbsp;
  <a href="https://github.com/teukualdieaulia"><img src="https://images.weserv.nl/?url=github.com/teukualdieaulia.png&mask=circle&w=96&h=96" width="96" alt="Teuku Aldie Aulia (@teukualdieaulia)" /></a>
</p>

<p align="center">
  <a href="https://github.com/rafli4514">@rafli4514</a> and <a href="https://github.com/teukualdieaulia">@teukualdieaulia</a>
</p>

## Contributors

Terima kasih untuk semua yang ikut membangun DompetKu.

<p align="center">
  <a href="https://github.com/rafli4514/DompetKu/graphs/contributors">
    <img src="https://contrib.rocks/image?repo=rafli4514/DompetKu" alt="DompetKu contributors" />
  </a>
</p>

Lihat [CONTRIBUTING.md](./CONTRIBUTING.md) untuk panduan kontribusi dan [SECURITY.md](./SECURITY.md) untuk kebijakan keamanan.
