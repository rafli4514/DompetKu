import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center bg-paper-white text-ink-black p-6">
      <section className="w-full max-w-md rounded-[25px] border-2 border-ink-black bg-paper-white p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-ink-black bg-eclipse-green text-ink-black">
          <Compass size={22} strokeWidth={1.6} aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <p className="font-mono-label text-xs uppercase tracking-widest opacity-65">
            404 · Tidak Ditemukan
          </p>
          <h1 className="font-display text-4xl font-light leading-tight">
            Halaman tidak tersedia
          </h1>
          <p className="font-ui text-sm opacity-80 leading-relaxed">
            Tautan yang kamu buka mungkin sudah dipindahkan atau salah ketik.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Link
            href="/dashboard"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            <ArrowLeft size={15} strokeWidth={1.75} /> Ke Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex flex-1 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium text-ink-black hover:bg-eclipse-green/35"
          >
            Beranda
          </Link>
        </div>
      </section>
    </main>
  );
}
