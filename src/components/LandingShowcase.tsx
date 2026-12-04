"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { LandingThemeToggle } from "./LandingThemeToggle";
import { useThemeScheme } from "./ThemeToggle";

type ShowcaseScreenId =
  | "dashboard"
  | "transactions"
  | "budgets"
  | "accounts"
  | "investments"
  | "planning"
  | "debts";

interface ShowcaseScreen {
  id: ShowcaseScreenId;
  label: string;
  caption: string;
}

const SCREENS: ShowcaseScreen[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    caption:
      "Ringkasan kekayaan bersih, catat cepat AI, kamera struk, dan grafik arus kas.",
  },
  {
    id: "transactions",
    label: "Transaksi",
    caption:
      "Buku kas lengkap dengan filter cepat, export CSV, scan struk AI, dan split bill.",
  },
  {
    id: "budgets",
    label: "Budget",
    caption:
      "Anggaran bulanan 50/30/20 dengan indikator batas aman dan perbandingan kategori.",
  },
  {
    id: "accounts",
    label: "Dompet",
    caption:
      "Kelola rekening bank, e-wallet, dana darurat, dan kartu kredit di satu tempat.",
  },
  {
    id: "investments",
    label: "Investasi",
    caption:
      "Pantau harga saham IDX/US, emas, dan kripto live beserta alokasi portofolio.",
  },
  {
    id: "planning",
    label: "Rencana",
    caption:
      "Kalkulator dana darurat, target menabung, dan papan wishlist prioritas.",
  },
  {
    id: "debts",
    label: "Utang",
    caption:
      "Lacak cicilan pinjaman dan piutang patungan teman beserta jatuh tempo.",
  },
];

const AUTOPLAY_MS = 4800;

export function LandingShowcase() {
  const { resolved } = useThemeScheme();
  const trackRef = useRef<HTMLDivElement>(null);
  const activeIndexRef = useRef(0);
  const announceOnSettleRef = useRef(false);

  // Mouse drag-to-swipe state
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startScrollLeft: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [isPaused, setIsPaused] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const themeSuffix = resolved === "dark" ? "dark" : "light";
  const current = SCREENS[activeIndex] ?? SCREENS[0];

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  const scrollToSlide = useCallback(
    (index: number, { announce = true }: { announce?: boolean } = {}) => {
      const track = trackRef.current;
      if (!track) return;
      const clamped = ((index % SCREENS.length) + SCREENS.length) % SCREENS.length;
      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      announceOnSettleRef.current = announce;
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
      track.scrollTo({
        left: clamped * track.clientWidth,
        behavior: prefersReduced ? "auto" : "smooth",
      });
      if (prefersReduced && announce) {
        const target = SCREENS[clamped];
        if (target) {
          setStatusAnnouncement(
            `Slide ${clamped + 1} dari ${SCREENS.length}: ${target.label}`
          );
        }
        announceOnSettleRef.current = false;
      }
    },
    []
  );

  // Sync activeIndex and settled live-region announcement on touch/trackpad/keyboard swipe
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let rafId = 0;
    let settleTimer: number | undefined;
    const supportsScrollEnd = "onscrollend" in window;

    const getSettledIndex = () => {
      const width = track.clientWidth;
      if (width <= 0) return activeIndexRef.current;
      const idx = Math.round(track.scrollLeft / width);
      return Math.max(0, Math.min(SCREENS.length - 1, idx));
    };

    const handleSettled = () => {
      if (dragRef.current.active) return;
      const clamped = getSettledIndex();
      activeIndexRef.current = clamped;
      setActiveIndex((prev) => (prev === clamped ? prev : clamped));
      if (announceOnSettleRef.current) {
        const screen = SCREENS[clamped];
        if (screen) {
          setStatusAnnouncement(
            `Slide ${clamped + 1} dari ${SCREENS.length}: ${screen.label}`
          );
        }
        announceOnSettleRef.current = false;
      }
    };

    const handleScroll = () => {
      if (dragRef.current.active) return;
      if (!rafId) {
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          const clamped = getSettledIndex();
          activeIndexRef.current = clamped;
          setActiveIndex((prev) => (prev === clamped ? prev : clamped));
        });
      }
      if (!supportsScrollEnd) {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(handleSettled, 120);
      }
    };

    const handleTouchOrKey = () => {
      announceOnSettleRef.current = true;
    };

    const handleResize = () => {
      track.scrollTo({
        left: activeIndexRef.current * track.clientWidth,
        behavior: "instant" as ScrollBehavior,
      });
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    track.addEventListener("touchstart", handleTouchOrKey, { passive: true });
    track.addEventListener("keydown", handleTouchOrKey);
    if (supportsScrollEnd) {
      track.addEventListener("scrollend", handleSettled);
    }
    window.addEventListener("resize", handleResize);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      track.removeEventListener("scroll", handleScroll);
      track.removeEventListener("touchstart", handleTouchOrKey);
      track.removeEventListener("keydown", handleTouchOrKey);
      if (supportsScrollEnd) {
        track.removeEventListener("scrollend", handleSettled);
      }
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Mouse drag-to-swipe handlers (complements native touch & trackpad swipe)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const track = trackRef.current;
    if (!track) return;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: track.scrollLeft,
    };
    setIsDragging(true);
    setIsPaused(true);
    track.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || e.pointerId !== dragRef.current.pointerId) {
      return;
    }
    const track = trackRef.current;
    if (!track) return;
    const deltaX = e.clientX - dragRef.current.startX;
    track.scrollLeft = dragRef.current.startScrollLeft - deltaX;
  };

  const finishMouseDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || e.pointerId !== dragRef.current.pointerId) {
      return;
    }
    const track = trackRef.current;
    const deltaX = e.clientX - dragRef.current.startX;
    dragRef.current.active = false;
    setIsDragging(false);
    setIsPaused(false);

    if (track?.hasPointerCapture(e.pointerId)) {
      track.releasePointerCapture(e.pointerId);
    }
    if (!track) return;

    const threshold = Math.min(72, track.clientWidth * 0.12);
    let targetIndex = activeIndexRef.current;
    if (deltaX <= -threshold) {
      targetIndex = Math.min(SCREENS.length - 1, activeIndexRef.current + 1);
    } else if (deltaX >= threshold) {
      targetIndex = Math.max(0, activeIndexRef.current - 1);
    }
    track.classList.remove("is-dragging");
    requestAnimationFrame(() => {
      scrollToSlide(targetIndex, {
        announce: targetIndex !== activeIndexRef.current,
      });
    });
  };

  // Auto-swipe interval (pauses cleanly on hover, focus, drag, or reduced motion)
  useEffect(() => {
    if (isPaused || isDragging) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      const next = (activeIndexRef.current + 1) % SCREENS.length;
      scrollToSlide(next, { announce: false });
    }, AUTOPLAY_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, isDragging, scrollToSlide]);

  return (
    <div
      className="w-full space-y-4"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        if (!dragRef.current.active) setIsPaused(false);
      }}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Minimal Top Row: Clean Screen Pills + Theme Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Pilih halaman aplikasi DompetKu"
          className="flex flex-wrap items-center gap-1.5"
        >
          {SCREENS.map((screen, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={screen.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => scrollToSlide(idx)}
                className={`compact-chip-btn rounded-full border px-3 py-1 font-ui text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? "border-[var(--lp-ink)] bg-[var(--lp-ink)] text-[var(--lp-bg)]"
                    : "border-[var(--lp-border-strong)] bg-[var(--lp-surface)] text-[var(--lp-muted)] hover:border-[var(--lp-accent)] hover:text-[var(--lp-ink)]"
                }`}
              >
                {screen.label}
              </button>
            );
          })}
        </div>

        <LandingThemeToggle variant="surface" />
      </div>

      {/* Compact Swipeable Carousel (Mouse Drag + Touch + Trackpad + Auto) */}
      <div
        ref={trackRef}
        tabIndex={0}
        role="region"
        aria-roledescription="carousel"
        aria-label="Carousel tampilan Web dan Mobile DompetKu"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishMouseDrag}
        onPointerCancel={finishMouseDrag}
        className={`lp-carousel-track no-scrollbar flex w-full rounded-2xl border border-[var(--lp-border)] bg-[var(--lp-surface)]/75 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00966b] ${
          isDragging ? "is-dragging" : ""
        }`}
      >
        {SCREENS.map((screen, idx) => {
          const desktopSrc = `/images/showcase/desktop-${screen.id}-${themeSuffix}.webp`;
          const mobileSrc = `/images/showcase/mobile-${screen.id}-${themeSuffix}.webp`;

          return (
            <div
              key={screen.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} dari ${SCREENS.length}: ${screen.label}`}
              className="lp-carousel-slide w-full shrink-0 px-4 py-5 sm:px-7 sm:py-7"
            >
              <div className="mx-auto grid max-w-[840px] grid-cols-1 gap-4 md:grid-cols-12 items-center">
                {/* Compact Minimal Web Preview */}
                <div className="md:col-span-9 overflow-hidden rounded-xl border border-[var(--lp-frame-border)] bg-[var(--lp-surface-sub)] shadow-[var(--lp-shadow)]">
                  <Image
                    src={desktopSrc}
                    alt={`Tampilan Web DompetKu — ${screen.label}`}
                    width={2880}
                    height={1800}
                    priority={idx === 0}
                    draggable={false}
                    sizes="(max-width: 768px) 100vw, 640px"
                    className="h-auto w-full block select-none pointer-events-none"
                  />
                </div>

                {/* Compact Minimal Mobile Preview */}
                <div className="md:col-span-3 flex justify-center">
                  <div className="w-[170px] sm:w-[184px] md:w-full max-w-[190px] overflow-hidden rounded-[24px] border border-[var(--lp-frame-border)] bg-[var(--lp-frame-bg)] p-1 shadow-[var(--lp-shadow)]">
                    <div className="overflow-hidden rounded-[19px] border border-[var(--lp-border)] bg-[var(--lp-surface-sub)]">
                      <Image
                        src={mobileSrc}
                        alt={`Tampilan Mobile DompetKu — ${screen.label}`}
                        width={780}
                        height={1688}
                        priority={idx === 0}
                        draggable={false}
                        sizes="190px"
                        className="h-auto w-full block select-none pointer-events-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Minimal Caption & Slide Dots */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-[var(--lp-border)] pt-3.5">
        <p className="font-ui text-xs sm:text-[13px] text-[var(--lp-muted)]">
          <strong className="text-[var(--lp-ink)] font-semibold">
            {current.label}
          </strong>{" "}
          — {current.caption}
        </p>

        <div
          className="flex items-center justify-center sm:justify-end gap-0.5 shrink-0"
          role="group"
          aria-label="Indikator slide carousel"
        >
          {SCREENS.map((s, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => scrollToSlide(idx)}
                aria-label={`Ke slide ${idx + 1}: ${s.label}`}
                aria-current={isActive ? "true" : undefined}
                className="compact-chip-btn group inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00966b]"
              >
                <span
                  aria-hidden="true"
                  className={`block h-1.5 rounded-full transition-all duration-300 ${
                    isActive
                      ? "w-5 bg-[#00966b]"
                      : "w-1.5 bg-[var(--lp-border-strong)] group-hover:bg-[var(--lp-muted)]"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Visually hidden polite live region for settled slide changes */}
      <p className="visually-hidden" role="status" aria-live="polite">
        {statusAnnouncement}
      </p>
    </div>
  );
}
