import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";
import { ArrowRight } from "lucide-react";
import { ClerkUserAvatar } from "@/components/ClerkUserAvatar";

export default function HomePage() {
  return (
    <main className="eclipse-art-stage relative flex min-h-dvh w-full flex-col justify-end overflow-hidden bg-ink-black">
      {/* Full-Viewport Unobstructed Banner Artwork */}
      <Image
        src="/images/hero-eclipse.jpg"
        alt="Banner ilustrasi bulan sabit dan awan hijau neon DompetKu"
        fill
        priority
        sizes="100vw"
        className="object-cover object-center select-none"
      />

      {/* Top-Right Profile Control When Signed In */}
      <header className="relative z-10 mb-auto flex w-full items-center justify-end px-6 pt-6">
        <Suspense fallback={null}>
          <Show when="signed-in">
            <div className="inline-flex items-center gap-3 rounded-[100px] border border-ink-black bg-paper-white px-3 py-1.5">
              <span className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-ink-black pl-1">
                AKUN
              </span>
              <ClerkUserAvatar />
            </div>
          </Show>
        </Suspense>
      </header>

      {/* Floating Pill CTA Buttons Only (No Container Background) */}
      <div className="relative z-10 mx-auto flex w-full max-w-md sm:max-w-none flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-center gap-3 sm:gap-4 px-5 pb-[max(2rem,env(safe-area-inset-bottom,0px))] sm:pb-14">
        <Suspense
          fallback={
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-[25px] border border-paper-white bg-ink-black px-7 py-3 font-ui text-base font-medium uppercase tracking-[0.1em] text-paper-white transition-colors hover:border-ink-black hover:bg-eclipse-green hover:text-ink-black"
            >
              DASHBOARD <ArrowRight size={16} strokeWidth={1.25} />
            </Link>
          }
        >
          <Show when="signed-out">
            <SignUpButton>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-[25px] border border-ink-black bg-eclipse-green px-7 py-3 font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black transition-all hover:shadow-[inset_0_0_0_2px_#000000] cursor-pointer"
              >
                MULAI SEKARANG
              </button>
            </SignUpButton>
            <SignInButton>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-[25px] border border-ink-black bg-paper-white px-7 py-3 font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black transition-all hover:bg-eclipse-green hover:shadow-[inset_0_0_0_2px_#000000] cursor-pointer"
              >
                MASUK
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-7 py-3 font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black transition-all hover:shadow-[inset_0_0_0_2px_#000000]"
            >
              BUKA DASHBOARD <ArrowRight size={16} strokeWidth={1.25} />
            </Link>
          </Show>
        </Suspense>
      </div>
    </main>
  );
}
