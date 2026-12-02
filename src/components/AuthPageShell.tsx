import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";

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
      className="w-full max-w-[400px] rounded-[20px] border border-ink-black/10 bg-paper-white p-7 space-y-4 animate-pulse"
    >
      <div className="space-y-2 text-center">
        <div className="mx-auto h-5 w-36 rounded-md bg-ink-black/10" />
      </div>
      <div className="h-10 w-full rounded-[12px] bg-ink-black/10" />
      <div className="h-10 w-full rounded-[12px] bg-ink-black/10" />
      <div className="h-10 w-full rounded-[12px] bg-[#00966B]/25" />
    </div>
  );
}

export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <main className="grid min-h-dvh w-full grid-cols-1 lg:grid-cols-12 app-canvas-bg text-ink-black">
      {/* Left Minimal Artwork Side Panel (Desktop lg+) */}
      <aside
        aria-label="Ilustrasi DompetKu"
        className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden bg-[#061810] p-9 text-white"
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
          <div className="absolute inset-0 bg-gradient-to-b from-[#061810]/45 via-transparent to-[#061810]/35" />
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
            className="h-7 w-7 shrink-0"
            priority
          />
          <span className="font-display text-base font-semibold tracking-tight">
            DompetKu
          </span>
        </Link>
      </aside>

      {/* Right Minimal Auth Form Column */}
      <section className="relative flex min-h-dvh flex-col lg:col-span-6 xl:col-span-5">
        <header className="flex w-full items-center px-5 py-5 sm:px-8">
          <Link
            href="/"
            aria-label="Kembali ke beranda"
            title="Beranda"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-black/60 transition-colors hover:bg-ink-black/5 hover:text-ink-black"
          >
            <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </header>

        <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12 pt-2 sm:px-8">
          <div className="flex w-full max-w-[400px] flex-col items-center gap-5 pb-[env(safe-area-inset-bottom,0px)]">
            <Link
              href="/"
              aria-label="DompetKu"
              className="transition-opacity hover:opacity-80 lg:hidden"
            >
              <Image
                src="/logo/wallet-coin-logo-plain.svg"
                alt="DompetKu"
                width={36}
                height={36}
                className="h-9 w-9"
                priority
              />
            </Link>

            <div className="flex w-full justify-center">{children}</div>
          </div>
        </div>
      </section>
    </main>
  );
}
