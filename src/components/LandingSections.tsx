"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Camera,
  ChevronDown,
  LineChart,
  RefreshCw,
  UserPlus,
} from "lucide-react";
import { ScrollReveal } from "./ScrollReveal";

const FLOW_STEPS = [
  {
    step: "01",
    icon: UserPlus,
    title: "Masuk & Susun Dompet",
    summary: "Buat akun dalam hitungan detik lalu tambahkan rekening bank, e-wallet, kartu kredit, atau dana daruratmu.",
    badge: "30 detik setup",
  },
  {
    step: "02",
    icon: Camera,
    title: "Catat via AI, Kamera, atau Bot",
    summary: "Ketik bebas di web, jepret struk langsung dengan kamera HP, atau kirim pesan/foto ke @DompetKyuBot di Telegram.",
    badge: "Gemini AI OCR",
  },
  {
    step: "03",
    icon: RefreshCw,
    title: "Sinkron Realtime & Jaga Budget",
    summary: "Saldo dompet, batas budget 50/30/20, dan piutang split bill langsung terupdate seketika di semua perangkat.",
    badge: "Web ↔ Telegram",
  },
  {
    step: "04",
    icon: LineChart,
    title: "Pantau Aset & Pengingat Rutin",
    summary: "Cek grafik arus kas, harga investasi live, serta terima pengingat tagihan & rekap berkala otomatis.",
    badge: "Auto Cron",
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Apakah DompetKu benar-benar gratis dan bebas iklan?",
    a: "Ya, gratis sepenuhnya tanpa iklan maupun paywall fitur inti. Kamu bisa memakai multi-dompet, budget 50/30/20, scan struk AI, bot Telegram, hingga pantauan investasi live langsung setelah mendaftar.",
  },
  {
    q: "Bagaimana cara kerja Scan Struk AI & Mode Kamera?",
    a: "Klik tombol Kamera di bar Catat Cepat (atau kirim foto struk ke @DompetKyuBot). Gemini AI otomatis membaca total belanja, nama merchant, tanggal, dan rincian item — lalu menampilkan draft yang bisa kamu cek dulu sebelum disimpan.",
  },
  {
    q: "Bagaimana cara menyambungkan bot Telegram @DompetKyuBot?",
    a: "Buka halaman Pengaturan di DompetKu, klik Buat Kode Tautan lalu tekan tombol Buka Bot. Telegram langsung terbuka dan menautkan akunmu dalam 1 klik. Setelah itu kamu bisa catat transaksi, kirim foto struk, dan cek /saldo atau /rekap dari chat.",
  },
  {
    q: "Apakah data keuangan dan saldo saya aman?",
    a: "Setiap data dilindungi autentikasi Clerk dan Row Level Security (RLS) PostgreSQL per pengguna. Perubahan saldo akun dan cicilan utang hanya diproses lewat fungsi RPC database yang tervalidasi sehingga tidak bisa diubah sembarangan dari sisi klien.",
  },
  {
    q: "Apakah bisa dipakai di HP seperti aplikasi native?",
    a: "Bisa! DompetKu sudah mendukung PWA (Progressive Web App) dengan navigasi bawah, bottom-sheet modal, dan mode kamera langsung. Cukup buka dari browser HP lalu pilih Add to Home Screen.",
  },
  {
    q: "Bisakah saya export data atau menghapus akun permanen?",
    a: "Kapan saja. Kamu bisa mengunduh seluruh riwayat transaksi dalam format CSV siap buka di Excel/Google Sheets, serta menghapus akun keuangan maupun akun DompetKu secara permanen dari menu Pengaturan.",
  },
] as const;

const NAV_SECTIONS = [
  { id: "hero", label: "Beranda" },
  { id: "fitur", label: "Fitur" },
  { id: "preview", label: "Tampilan" },
  { id: "cara-kerja", label: "Cara Kerja" },
  { id: "faq", label: "FAQ" },
] as const;

export function LandingHowItWorks() {
  return (
    <div className="lp-parallax-stage grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {FLOW_STEPS.map((item, idx) => {
        const Icon = item.icon;
        const fromPx = 16 + idx * 16;
        const toPx = -(8 + idx * 8);
        return (
          <ScrollReveal key={item.step} delay={idx * 75} offsetY={30 + idx * 14}>
            <div
              className="lp-parallax-layer h-full"
              style={
                {
                  "--lp-parallax-from": `${fromPx}px`,
                  "--lp-parallax-to": `${toPx}px`,
                } as React.CSSProperties
              }
            >
              <article className="group relative flex h-full flex-col justify-between rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] p-6 shadow-[var(--lp-shadow)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#00966b]/55">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#00966b]/30 bg-[var(--lp-accent-soft)] text-[var(--lp-accent-text)]">
                      <Icon size={18} strokeWidth={1.65} aria-hidden="true" />
                    </span>
                    <span className="font-mono-label text-xs font-semibold text-[var(--lp-muted)]">
                      STEP {item.step}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold tracking-tight text-[var(--lp-ink)]">
                      {item.title}
                    </h3>
                    <p className="font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[var(--lp-border)] pt-3.5">
                  <span className="rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface-sub)] px-2.5 py-0.5 font-mono-label text-[10px] text-[var(--lp-accent-text)]">
                    {item.badge}
                  </span>
                  {idx < FLOW_STEPS.length - 1 ? (
                    <ArrowRight
                      size={14}
                      className="text-[var(--lp-muted)] transition-transform group-hover:translate-x-1 group-hover:text-[var(--lp-accent-text)]"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="font-mono-label text-[10px] text-[var(--lp-muted)]">
                      SELESAI
                    </span>
                  )}
                </div>
              </article>
            </div>
          </ScrollReveal>
        );
      })}
    </div>
  );
}

export function LandingFaq() {
  return (
    <div className="divide-y divide-[var(--lp-border)] rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)] shadow-[var(--lp-shadow)] overflow-hidden">
      {FAQ_ITEMS.map((item, idx) => (
        <details
          key={item.q}
          name="dompetku-faq"
          open={idx === 0}
          className="lp-faq-item group"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5 font-display text-base sm:text-[17px] font-medium text-[var(--lp-ink)] transition-colors hover:bg-[var(--lp-surface-hover)]">
            <span>{item.q}</span>
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--lp-border-strong)] text-[var(--lp-muted)] transition-transform duration-300 group-open:rotate-180 group-open:border-[#00966b] group-open:text-[var(--lp-accent-text)]">
              <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
            </span>
          </summary>
          <div className="px-5 pb-5 sm:px-7 sm:pb-6 pt-0">
            <p className="max-w-3xl font-ui text-sm leading-relaxed text-[var(--lp-muted)]">
              {item.a}
            </p>
          </div>
        </details>
      ))}
    </div>
  );
}

export function LandingSectionNav() {
  const [activeId, setActiveId] = useState<string>("hero");
  const [pastHero, setPastHero] = useState<boolean>(false);

  useEffect(() => {
    const sections = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (sections.length === 0) return;

    const updateHeroVisibility = () => {
      const hero = document.getElementById("hero");
      const heroHeight = hero?.offsetHeight || window.innerHeight;
      const isPast = window.scrollY >= heroHeight * 0.58;
      setPastHero(isPast);
      if (!isPast) {
        setActiveId("hero");
      }
    };

    updateHeroVisibility();

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { threshold: [0.2, 0.45, 0.7] }
    );

    for (const sec of sections) observer.observe(sec);
    window.addEventListener("scroll", updateHeroVisibility, { passive: true });
    window.addEventListener("resize", updateHeroVisibility, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateHeroVisibility);
      window.removeEventListener("resize", updateHeroVisibility);
    };
  }, []);

  const isVisible = pastHero && activeId !== "hero";

  return (
    <nav
      aria-label="Navigasi antar bagian halaman"
      aria-hidden={!isVisible}
      className={`fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 xl:flex flex-col items-end gap-2.5 transition-all duration-300 ease-out ${
        isVisible
          ? "opacity-100 translate-x-0 pointer-events-auto"
          : "opacity-0 translate-x-4 pointer-events-none"
      }`}
    >
      {NAV_SECTIONS.map((sec) => {
        const isActive = activeId === sec.id;
        return (
          <a
            key={sec.id}
            href={`#${sec.id}`}
            tabIndex={isVisible ? undefined : -1}
            aria-label={sec.label}
            aria-current={isActive ? "location" : undefined}
            className="group inline-flex min-h-6 items-center gap-2 py-0.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00966b]"
          >
            <span
              className={`rounded-full border border-[var(--lp-border)] bg-[var(--lp-surface)]/90 px-2.5 py-0.5 font-mono-label text-[10px] backdrop-blur-md transition-all ${
                isActive
                  ? "opacity-100 text-[var(--lp-ink)]"
                  : "opacity-0 translate-x-1 text-[var(--lp-muted)] group-hover:opacity-100 group-hover:translate-x-0"
              }`}
            >
              {sec.label}
            </span>
            <span
              className={`block rounded-full transition-all ${
                isActive
                  ? "h-5 w-2 bg-[#00966b] shadow-[0_0_12px_rgba(0,150,107,0.55)]"
                  : "h-2 w-2 bg-[var(--lp-muted)]/45 group-hover:bg-[#00966b]"
              }`}
            />
          </a>
        );
      })}
    </nav>
  );
}
