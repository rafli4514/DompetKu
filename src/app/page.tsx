import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Show } from "@clerk/nextjs";
import { ClerkUserAvatar } from "@/components/ClerkUserAvatar";
import { EmeraldParallaxHero } from "@/components/EmeraldParallaxHero";

export default function HomePage() {
  const topBar = (
    <header className="mx-auto grid w-full max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
      {/* Left: Minimal Brand Mark */}
      <Link
        href="/"
        aria-label="DompetKu Beranda"
        className="inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-90"
      >
        <Image
          src="/logo/wallet-coin-logo-plain.svg"
          alt="Logo DompetKu"
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 drop-shadow-[0_2px_10px_rgba(4,20,13,0.6)]"
          priority
        />
        <span className="hidden sm:inline font-display text-base font-semibold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(4,20,13,0.6)]">
          DompetKu
        </span>
      </Link>

      {/* Center: Clean Minimal Navigation Links */}
      <nav
        aria-label="Navigasi halaman utama"
        className="hidden md:flex items-center justify-center gap-8 font-ui text-sm font-medium text-white/90 drop-shadow-[0_2px_10px_rgba(4,20,13,0.75)]"
      >
        <Link href="/" className="transition-colors hover:text-white">
          Beranda
        </Link>
        <Link href="/dashboard" className="transition-colors hover:text-white">
          Dashboard
        </Link>
        <Link href="/transactions" className="transition-colors hover:text-white">
          Transaksi
        </Link>
        <Link href="/budgets" className="transition-colors hover:text-white">
          Budget
        </Link>
      </nav>
      <div className="md:hidden" />

      {/* Right: Crisp White Pill CTA */}
      <Suspense fallback={null}>
        <Show when="signed-in">
          <div className="inline-flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="inline-flex items-center rounded-[100px] bg-white px-5 py-2 font-ui text-xs sm:text-sm font-semibold text-[#061810] shadow-[0_4px_16px_rgba(4,20,13,0.28)] transition-colors hover:bg-[#ecfdf5]"
            >
              Dashboard
            </Link>
            <ClerkUserAvatar />
          </div>
        </Show>
        <Show when="signed-out">
          <Link
            href="/sign-in"
            className="inline-flex items-center rounded-[100px] bg-white px-5 py-2 font-ui text-xs sm:text-sm font-semibold text-[#061810] shadow-[0_4px_16px_rgba(4,20,13,0.28)] transition-colors hover:bg-[#ecfdf5]"
          >
            Masuk
          </Link>
        </Show>
      </Suspense>
    </header>
  );

  const ctaSlot = (
    <Suspense
      fallback={
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-[100px] bg-white px-7 py-3 font-ui text-sm sm:text-[15px] font-semibold text-[#061810] shadow-[0_8px_24px_rgba(4,20,13,0.3)] transition-transform hover:-translate-y-0.5 hover:bg-[#ecfdf5]"
        >
          Buka Dashboard
        </Link>
      }
    >
      <Show when="signed-out">
        <Link
          href="/sign-up"
          className="inline-flex items-center justify-center rounded-[100px] bg-white px-7 py-3 font-ui text-sm sm:text-[15px] font-semibold text-[#061810] shadow-[0_8px_24px_rgba(4,20,13,0.3)] transition-all hover:-translate-y-0.5 hover:bg-[#ecfdf5]"
        >
          Mulai Gratis
        </Link>

        <Link
          href="/sign-in"
          className="inline-flex items-center justify-center rounded-[100px] border border-white/40 bg-white/15 px-7 py-3 font-ui text-sm sm:text-[15px] font-medium text-white backdrop-blur-md transition-colors hover:border-white/65 hover:bg-white/25"
        >
          Masuk Akun
        </Link>
      </Show>
      <Show when="signed-in">
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-[100px] bg-white px-7 py-3 font-ui text-sm sm:text-[15px] font-semibold text-[#061810] shadow-[0_8px_24px_rgba(4,20,13,0.3)] transition-all hover:-translate-y-0.5 hover:bg-[#ecfdf5]"
        >
          Buka Dashboard
        </Link>

        <Link
          href="/transactions"
          className="inline-flex items-center justify-center rounded-[100px] border border-white/40 bg-white/15 px-7 py-3 font-ui text-sm sm:text-[15px] font-medium text-white backdrop-blur-md transition-colors hover:border-white/65 hover:bg-white/25"
        >
          Catat Transaksi
        </Link>
      </Show>
    </Suspense>
  );

  return (
    <main className="min-h-dvh w-full bg-[#061810] text-[#ecfdf5]">
      <EmeraldParallaxHero topBar={topBar} ctaSlot={ctaSlot} />
    </main>
  );
}
