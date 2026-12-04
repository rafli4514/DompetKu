"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function AppSegmentError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[DompetKu AppError]", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error
      ? String((error as Error & { digest?: string }).digest ?? "")
      : "";

  return (
    <div className="py-12 flex items-center justify-center">
      <section className="w-full max-w-md rounded-[25px] border-2 border-ink-black bg-paper-white p-6 sm:p-8 text-center space-y-5">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-ink-black bg-eclipse-green text-ink-black">
          <AlertTriangle size={22} strokeWidth={1.6} aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <p className="font-ui text-xs font-medium opacity-65">
            Gagal memuat data workspace
          </p>
          <h1 className="font-display text-3xl font-light leading-tight">
            Ada gangguan sebentar
          </h1>
          <p className="font-ui text-sm opacity-80 leading-relaxed">
            Tenang, datamu aman. Klik Coba Lagi untuk mengambil ulang data dari server.
          </p>
          {digest && (
            <p className="font-mono-label text-[11px] opacity-60 pt-1">
              Kode referensi: {digest}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            <RotateCcw size={15} strokeWidth={1.75} /> Coba Lagi
          </button>
          <Link
            href="/dashboard"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium text-ink-black hover:bg-eclipse-green/35"
          >
            <Home size={15} strokeWidth={1.75} /> Dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
