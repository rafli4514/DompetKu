import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Show } from "@clerk/nextjs";
import { ArrowUpRight } from "lucide-react";
import { ClerkUserAvatar } from "@/components/ClerkUserAvatar";
import { EmeraldParallaxHero } from "@/components/EmeraldParallaxHero";
import { LandingFeatureBento } from "@/components/LandingFeatureBento";
import {
  LandingFaq,
  LandingHowItWorks,
  LandingSectionNav,
} from "@/components/LandingSections";
import { LandingShowcase } from "@/components/LandingShowcase";
import { LandingThemeToggle } from "@/components/LandingThemeToggle";
import { ScrollProgressBar, ScrollReveal } from "@/components/ScrollReveal";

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
        className="hidden md:flex items-center justify-center gap-7 font-ui text-sm font-medium text-white/90 drop-shadow-[0_2px_10px_rgba(4,20,13,0.75)]"
      >
        <a href="#fitur" className="transition-colors hover:text-white">
          Fitur
        </a>
        <a href="#preview" className="transition-colors hover:text-white">
          Tampilan
        </a>
        <a href="#cara-kerja" className="transition-colors hover:text-white">
          Cara Kerja
        </a>
        <a href="#faq" className="transition-colors hover:text-white">
          FAQ
        </a>
      </nav>
      <div className="md:hidden" />

      {/* Right: Theme Toggle + Crisp White Pill CTA */}
      <div className="inline-flex items-center gap-2">
        <LandingThemeToggle variant="hero" />

        <Suspense fallback={null}>
          <Show when="signed-in">
            <div className="inline-flex items-center gap-2">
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
      </div>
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
    <main className="lp-snap-root min-h-dvh w-full bg-[var(--lp-bg)] text-[var(--lp-ink)] transition-colors duration-300">
      <ScrollProgressBar />
      <LandingSectionNav />

      {/* 1. 8-Layer Oil Painting Parallax Hero (Full-Screen 100dvh) */}
      <div id="hero" className="lp-snap-section">
        <EmeraldParallaxHero topBar={topBar} ctaSlot={ctaSlot} />
      </div>

      {/* 2. Supabase-Inspired Asymmetric Feature Bento Grid */}
      <section
        id="fitur"
        className="lp-snap-section relative z-20 px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-16"
      >
        <div className="mx-auto max-w-6xl space-y-8">
          <ScrollReveal>
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <h2 className="max-w-2xl font-display text-[clamp(1.7rem,3.4vw,2.55rem)] font-semibold leading-[1.14] tracking-[-0.02em] text-[var(--lp-ink)]">
                Semua alat untuk kendalikan arus kasmu,
                <span className="block text-[var(--lp-muted)]">
                  rapi dalam satu platform tenang.
                </span>
              </h2>
              <p className="font-mono-label text-[11px] uppercase tracking-[0.16em] text-[var(--lp-accent-text)]">
                Web · Mobile PWA · Telegram Bot
              </p>
            </div>
          </ScrollReveal>

          <LandingFeatureBento />
        </div>
      </section>

      {/* 3. Auto-Swipeable 7-Page Web & Mobile Carousel Showcase */}
      <section
        id="preview"
        className="lp-snap-section relative border-t border-[var(--lp-border)] px-5 py-16 sm:px-8 sm:py-24"
      >
        <div className="mx-auto max-w-6xl space-y-7">
          <ScrollReveal>
            <div className="max-w-2xl space-y-1.5">
              <h2 className="font-display text-[clamp(1.7rem,3.4vw,2.55rem)] font-semibold leading-[1.14] tracking-[-0.02em] text-[var(--lp-ink)]">
                Tetap produktif mengelola keuangan
                <span className="block text-[var(--lp-muted)]">
                  di Web maupun Mobile.
                </span>
              </h2>
            </div>
          </ScrollReveal>

          <ScrollReveal variant="scale" delay={80}>
            <LandingShowcase />
          </ScrollReveal>
        </div>
      </section>

      {/* 4. Cara Kerja / Alur Aplikasi */}
      <section
        id="cara-kerja"
        className="lp-snap-section relative border-t border-[var(--lp-border)] px-5 py-16 sm:px-8 sm:py-24"
      >
        <div className="mx-auto max-w-6xl space-y-10">
          <ScrollReveal>
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <h2 className="max-w-2xl font-display text-[clamp(1.7rem,3.4vw,2.55rem)] font-semibold leading-[1.14] tracking-[-0.02em] text-[var(--lp-ink)]">
                Dari struk di kasir ke laporan rapi
                <span className="block text-[var(--lp-muted)]">
                  hanya dalam empat langkah singkat.
                </span>
              </h2>
              <p className="font-mono-label text-[11px] uppercase tracking-[0.16em] text-[var(--lp-accent-text)]">
                Alur Kerja DompetKu
              </p>
            </div>
          </ScrollReveal>

          <LandingHowItWorks />
        </div>
      </section>

      {/* 5. FAQ */}
      <section
        id="faq"
        className="lp-snap-section relative border-t border-[var(--lp-border)] px-5 py-16 sm:px-8 sm:py-24"
      >
        <div className="mx-auto max-w-4xl space-y-8">
          <ScrollReveal>
            <div className="space-y-1.5">
              <p className="font-mono-label text-[11px] uppercase tracking-[0.18em] text-[var(--lp-accent-text)]">
                Pertanyaan Umum
              </p>
              <h2 className="font-display text-[clamp(1.7rem,3.4vw,2.55rem)] font-semibold leading-[1.14] tracking-[-0.02em] text-[var(--lp-ink)]">
                Semua yang sering ditanyakan
                <span className="block text-[var(--lp-muted)]">
                  sebelum mulai memakai DompetKu.
                </span>
              </h2>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={70}>
            <LandingFaq />
          </ScrollReveal>
        </div>
      </section>

      {/* 6. Minimalist Closing CTA with Scroll-Driven Oil-Painting Window Parallax */}
      <section className="lp-snap-section border-t border-[var(--lp-border)] px-5 py-16 sm:px-8 sm:py-24">
        <ScrollReveal variant="scale">
          <div className="lp-parallax-window relative mx-auto max-w-6xl rounded-2xl border border-[#00966b]/25 bg-[#061810] px-6 py-16 sm:px-12 sm:py-20 text-center text-white shadow-[var(--lp-shadow)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/parallax/01_bg_ocean_shore.webp"
                alt=""
                className="lp-parallax-window-img h-full w-full object-cover object-center opacity-[0.26]"
              />
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(6,24,16,0.35)_0%,rgba(6,24,16,0.92)_76%)]" />
            </div>

            <div className="relative z-10 mx-auto max-w-xl space-y-5">
              <h2 className="font-display text-[clamp(1.9rem,4.2vw,3rem)] font-semibold leading-[1.12] tracking-[-0.02em] text-white">
                Mulai rapikan{" "}
                <em className="font-editorial font-normal italic text-[1.12em] text-[#5eead4]">
                  keuanganmu
                </em>{" "}
                hari ini.
              </h2>
              <p className="font-ui text-sm sm:text-base leading-relaxed text-[#d1fae5]/80">
                Gratis tanpa iklan. Sinkron realtime antara Web, Mobile PWA, dan bot Telegram @DompetKyuBot.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Suspense
                  fallback={
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center justify-center rounded-full bg-[#00966b] px-7 py-2.5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#00a878]"
                    >
                      Buka Dashboard
                    </Link>
                  }
                >
                  <Show when="signed-out">
                    <Link
                      href="/sign-up"
                      className="inline-flex items-center justify-center rounded-full bg-[#00966b] px-7 py-2.5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#00a878]"
                    >
                      Mulai Gratis
                    </Link>
                    <Link
                      href="/sign-in"
                      className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/10 px-7 py-2.5 font-ui text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-white/15"
                    >
                      Masuk Akun
                    </Link>
                  </Show>
                  <Show when="signed-in">
                    <Link
                      href="/dashboard"
                      className="inline-flex items-center justify-center rounded-full bg-[#00966b] px-7 py-2.5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#00a878]"
                    >
                      Buka Dashboard
                    </Link>
                    <Link
                      href="/transactions"
                      className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/10 px-7 py-2.5 font-ui text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-white/45 hover:bg-white/15"
                    >
                      Catat Transaksi
                    </Link>
                  </Show>
                </Suspense>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 7. Minimalist Adaptive Footer */}
      <footer className="border-t border-[var(--lp-border)] px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-2.5">
            <Image
              src="/logo/wallet-coin-logo-plain.svg"
              alt="Logo DompetKu"
              width={22}
              height={22}
              className="h-5 w-5 shrink-0"
            />
            <span className="font-display text-sm font-semibold text-[var(--lp-ink)]">
              DompetKu
            </span>
            <span className="font-ui text-xs text-[var(--lp-muted)]">
              · Terminal Keuangan Pribadi
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 font-ui text-xs text-[var(--lp-muted)]">
            <Link href="/dashboard" className="hover:text-[var(--lp-ink)] transition-colors">
              Dashboard
            </Link>
            <Link href="/transactions" className="hover:text-[var(--lp-ink)] transition-colors">
              Transaksi
            </Link>
            <Link href="/budgets" className="hover:text-[var(--lp-ink)] transition-colors">
              Budget
            </Link>
            <a
              href="https://t.me/DompetKyuBot"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--lp-accent-text)] hover:underline underline-offset-4"
            >
              @DompetKyuBot <ArrowUpRight size={12} aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
