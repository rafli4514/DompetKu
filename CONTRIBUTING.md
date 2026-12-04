# Contributing to DompetKu

Terima kasih sudah tertarik ikut mengembangkan DompetKu!

## Setup Lokal

1. Fork dan clone repository ini.
2. Instal dependensi dengan `npm install`.
3. Salin `.env.example` menjadi `.env.local` dan lengkapi kredensial lokal kamu.
4. Jalankan server pengembangan dengan `npm run dev`.

## Standar Kode & Verifikasi

Sebelum membuka Pull Request, pastikan seluruh pemeriksaan berikut lolos tanpa error maupun warning:

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

## Panduan Perubahan UI & Web

- Gunakan komponen modal native `<dialog>` melalui `src/components/FormModal.tsx` (hindari `<div role="dialog">` atau mengunci `body.style.overflow`).
- Pastikan seluruh komponen mendukung **Light & Dark Mode** serta 3 palet tema (**Emerald**, **Fresh**, **Eclipse**).
- Hormati `@media (prefers-reduced-motion)` untuk setiap animasi dan pastikan aksesibilitas keyboard (`:focus-visible`, label eksplisit, target sentuh mobile `>= 44px`).

## Pull Request

- Buat branch khusus per fitur atau perbaikan bug (`feat/...`, `fix/...`).
- Sertakan deskripsi singkat perubahan dan screenshot sebelum/sesudah untuk perubahan UI.
