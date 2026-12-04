import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { LandingThemeToggle } from "./LandingThemeToggle";

interface AuthPageShellProps {
  children: ReactNode;
}

const ARTWORK_LAYERS = [
  "/images/parallax/01_bg_ocean_shore.webp",
  "/images/parallax/02_giant_moon.webp",
  "/images/parallax/03_canopy_arch_fg.webp",
  "/images/parallax/05_explorer_starship.webp",
  "/images/parallax/08_vignette_overlay.webp",
] as const;

export function AuthSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat formulir autentikasi"
      className="w-full max-w-[400px] space-y-5 animate-pulse"
    >
      <div className="space-y-2">
        <div className="h-7 w-48 rounded-lg bg-[var(--lp-border-strong)]" />
      </div>
      <div className="h-11 w-full rounded-full bg-[var(--lp-border)]" />
      <div className="space-y-3 pt-1">
        <div className="h-11 w-full rounded-2xl bg-[var(--lp-border)]" />
        <div className="h-11 w-full rounded-2xl bg-[var(--lp-border)]" />
      </div>
      <div className="h-11 w-full rounded-full bg-[#00966b]/30" />
    </div>
  );
}

export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <main className="relative grid min-h-dvh w-full grid-cols-1 lg:grid-cols-12 bg-[#061810] lg:bg-[var(--lp-bg)] text-[var(--lp-ink)] transition-colors duration-300">
      {/* Mobile Full-Bleed Illustration Background (< lg) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden bg-[#061810] lg:hidden"
      >
        {ARTWORK_LAYERS.map((src, idx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`mobile-${src}`}
            src={src}
            alt=""
            width={1920}
            height={1080}
            decoding={idx < 3 ? "sync" : "async"}
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full max-w-none select-none object-cover object-center"
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-[#04140d]/50 via-[#04140d]/25 to-[#04140d]/70" />
      </div>

      {/* Desktop Left Oil-Painting Emerald Artwork Panel (lg+) */}
      <aside
        aria-label="Ilustrasi DompetKu"
        className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-[#061810] p-10 text-white"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {ARTWORK_LAYERS.map((src, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt=""
              width={1920}
              height={1080}
              decoding={idx < 3 ? "sync" : "async"}
              draggable={false}
              className="pointer-events-none absolute inset-0 h-full w-full max-w-none select-none object-cover object-center"
            />
          ))}
          <div className="absolute inset-0 bg-gradient-to-b from-[#04140d]/50 via-transparent to-[#04140d]/50" />
        </div>

        <Link
          href="/"
          className="relative z-10 inline-flex w-fit items-center gap-2.5 text-white transition-opacity hover:opacity-85"
        >
          <Image
            src="/logo/wallet-coin-logo-plain.svg"
            alt="Logo DompetKu"
            width={30}
            height={30}
            className="h-7 w-7 shrink-0 drop-shadow-[0_2px_8px_rgba(4,20,13,0.6)]"
            priority
          />
          <span className="font-display text-base font-semibold tracking-tight drop-shadow-[0_2px_8px_rgba(4,20,13,0.6)]">
            DompetKu
          </span>
        </Link>
      </aside>

      {/* Auth Form Column (Frosted Glass over Illustration on Mobile, Seamless Split on Desktop) */}
      <section className="relative z-10 flex min-h-dvh flex-col lg:col-span-6 xl:col-span-5 lg:bg-[var(--lp-bg)]">
        <header className="flex w-full items-center justify-between lg:justify-end px-5 py-5 sm:px-8">
          <Link
            href="/"
            aria-label="DompetKu"
            className="inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-85 lg:hidden"
          >
            <Image
              src="/logo/wallet-coin-logo-plain.svg"
              alt="Logo DompetKu"
              width={30}
              height={30}
              className="h-7 w-7 shrink-0 drop-shadow-[0_2px_8px_rgba(4,20,13,0.65)]"
              priority
            />
            <span className="font-display text-base font-semibold tracking-tight drop-shadow-[0_2px_8px_rgba(4,20,13,0.65)]">
              DompetKu
            </span>
          </Link>

          <div className="lg:hidden">
            <LandingThemeToggle variant="hero" />
          </div>
          <div className="hidden lg:block">
            <LandingThemeToggle variant="surface" />
          </div>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center px-4 pb-[max(2.5rem,env(safe-area-inset-bottom,0px))] pt-2 sm:px-8 lg:px-10">
          <div className="w-full max-w-[400px] rounded-[28px] border border-white/18 bg-[var(--lp-bg)]/92 p-6 sm:p-7 shadow-[0_20px_60px_rgba(4,20,13,0.48)] backdrop-blur-xl lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            <div className="dk-clerk-auth w-full">{children}</div>
          </div>
        </div>
      </section>
    </main>
  );
}
