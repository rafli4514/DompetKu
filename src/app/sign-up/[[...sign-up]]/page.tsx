import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Daftar — DompetKu",
  description: "Buat akun DompetKu baru dengan Clerk.",
};

export default function SignUpPage() {
  return (
    <main className="min-h-dvh flex flex-col items-center justify-center bg-paper-white text-ink-black px-5 py-10">
      <div className="mb-6 w-full max-w-md flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black px-4 py-2 font-ui text-sm font-medium uppercase tracking-[0.12em] text-ink-black transition-colors hover:bg-eclipse-green"
        >
          <ArrowLeft size={16} strokeWidth={1.25} /> BERANDA
        </Link>
        <span className="font-mono-label text-[11px] uppercase tracking-[0.18em] text-ink-black">
          DOMPETKU // DAFTAR
        </span>
      </div>

      <Suspense
        fallback={
          <div className="rounded-[25px] border border-ink-black bg-paper-white px-8 py-6 font-mono-label text-xs uppercase tracking-[0.2em]">
            MEMUAT HALAMAN DAFTAR...
          </div>
        }
      >
        <SignUp />
      </Suspense>
    </main>
  );
}
