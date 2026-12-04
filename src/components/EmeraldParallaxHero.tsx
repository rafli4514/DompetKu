"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface ParallaxLayerConfig {
  id: string;
  src: string;
  zIndex: number;
  scrollSpeed: number;
  mouseStrength: number;
  floatAmp: number;
  phase: number;
  fixedFrame?: boolean;
  priority?: boolean;
}

const PARALLAX_LAYERS: ParallaxLayerConfig[] = [
  {
    id: "01_bg_ocean_shore",
    src: "/images/parallax/01_bg_ocean_shore.webp",
    zIndex: 1,
    scrollSpeed: 0.05,
    mouseStrength: 6,
    floatAmp: 0,
    phase: 0,
    priority: true,
  },
  {
    id: "02_giant_moon",
    src: "/images/parallax/02_giant_moon.webp",
    zIndex: 2,
    scrollSpeed: 0.14,
    mouseStrength: 14,
    floatAmp: 0,
    phase: 0,
    priority: true,
  },
  {
    id: "03_canopy_arch_fg",
    src: "/images/parallax/03_canopy_arch_fg.webp",
    zIndex: 3,
    scrollSpeed: 0.25,
    mouseStrength: 22,
    floatAmp: 0,
    phase: 0,
    priority: true,
  },
  {
    id: "04_money_far",
    src: "/images/parallax/04_money_far.webp",
    zIndex: 4,
    scrollSpeed: 0.36,
    mouseStrength: 30,
    floatAmp: 5,
    phase: 0.4,
  },
  {
    id: "05_explorer_starship",
    src: "/images/parallax/05_explorer_starship.webp",
    zIndex: 5,
    scrollSpeed: 0.48,
    mouseStrength: 40,
    floatAmp: 0,
    phase: 0,
  },
  {
    id: "06_money_mid",
    src: "/images/parallax/06_money_mid.webp",
    zIndex: 6,
    scrollSpeed: 0.68,
    mouseStrength: 54,
    floatAmp: 9,
    phase: 1.8,
  },
  {
    id: "07_money_hero_fg",
    src: "/images/parallax/07_money_hero_fg.webp",
    zIndex: 7,
    scrollSpeed: 0.94,
    mouseStrength: 74,
    floatAmp: 14,
    phase: 3.1,
  },
  {
    id: "08_vignette_overlay",
    src: "/images/parallax/08_vignette_overlay.webp",
    zIndex: 8,
    scrollSpeed: 0,
    mouseStrength: 0,
    floatAmp: 0,
    phase: 0,
    fixedFrame: true,
  },
];

export function EmeraldParallaxHero({
  topBar,
  ctaSlot,
}: {
  topBar: ReactNode;
  ctaSlot: ReactNode;
}) {
  const heroRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<Array<HTMLImageElement | null>>([]);

  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reducedMotion) return;

    let rafId = 0;
    let isVisible = true;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let scrollY = window.scrollY;

    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const mouseScale = isFinePointer ? 1 : 0;

    const onMouseMove = (e: MouseEvent) => {
      if (!isVisible) return;
      targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const onScroll = () => {
      scrollY = window.scrollY;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const wasVisible = isVisible;
        isVisible = entry.isIntersecting;
        if (isVisible && !wasVisible) {
          rafId = requestAnimationFrame(tick);
        }
      },
      { threshold: 0 }
    );
    observer.observe(heroEl);

    if (isFinePointer) {
      window.addEventListener("mousemove", onMouseMove, { passive: true });
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    const tick = (now: number) => {
      if (!isVisible) return;

      const t = now * 0.001;
      curX += (targetX - curX) * 0.08;
      curY += (targetY - curY) * 0.08;

      const clampedScroll = Math.min(scrollY, window.innerHeight * 1.3);

      for (let i = 0; i < PARALLAX_LAYERS.length; i++) {
        const el = layerRefs.current[i];
        const cfg = PARALLAX_LAYERS[i];
        if (!el || cfg.fixedFrame) continue;

        const mx = -curX * cfg.mouseStrength * mouseScale;
        const my = -curY * (cfg.mouseStrength * 0.65) * mouseScale;
        const sy = clampedScroll * cfg.scrollSpeed * 0.35;
        const fx = cfg.floatAmp ? Math.cos(t * 0.7 + cfg.phase) * (cfg.floatAmp * 0.45) : 0;
        const fy = cfg.floatAmp ? Math.sin(t * 1.05 + cfg.phase) * cfg.floatAmp : 0;

        el.style.transform = `translate3d(${(mx + fx).toFixed(2)}px, ${(my + sy + fy).toFixed(2)}px, 0)`;
      }

      const copyEl = copyRef.current;
      if (copyEl) {
        const progress = Math.min(1, Math.max(0, scrollY / (window.innerHeight * 0.72)));
        const copyShift = progress * -56;
        const copyOpacity = 1 - progress * 0.92;
        copyEl.style.transform = `translate3d(0, ${copyShift.toFixed(1)}px, 0)`;
        copyEl.style.opacity = copyOpacity.toFixed(3);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      if (isFinePointer) {
        window.removeEventListener("mousemove", onMouseMove);
      }
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[#061810]"
    >
      {/* 8-Layer Oil Painting Parallax Stage */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {PARALLAX_LAYERS.map((layer, idx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={layer.id}
            ref={(el) => {
              layerRefs.current[idx] = el;
            }}
            src={layer.src}
            alt=""
            width={1920}
            height={1080}
            decoding={layer.priority ? "sync" : "async"}
            fetchPriority={layer.priority ? "high" : "auto"}
            draggable={false}
            style={{ zIndex: layer.zIndex }}
            className={
              layer.fixedFrame
                ? "lp-hero-vignette pointer-events-none absolute inset-0 h-full w-full max-w-none select-none object-cover object-center"
                : "pointer-events-none absolute -inset-[5%] h-[110%] w-[110%] max-w-none max-h-none select-none object-cover object-center will-change-transform"
            }
          />
        ))}

        {/* Dark gradient at the bottom of the illustration (all themes) */}
        <div
          className="pointer-events-none absolute -inset-x-1 -bottom-1 h-44 sm:h-60"
          style={{
            zIndex: 10,
            background:
              "linear-gradient(to top, rgba(4, 20, 13, 0.92) 0%, rgba(4, 20, 13, 0.6) 40%, rgba(4, 20, 13, 0.2) 75%, transparent 100%)",
          }}
        />
      </div>

      {/* Top Navigation Overlay */}
      <div className="relative z-30 w-full">{topBar}</div>

      {/* Centered Editorial Hero Copy & CTAs */}
      <div
        ref={copyRef}
        className="relative z-20 mx-auto my-auto flex w-full max-w-3xl flex-col items-center px-5 pb-16 pt-4 text-center sm:px-6 sm:pb-24 will-change-[transform,opacity]"
      >
        <h1 className="font-display text-[clamp(2.3rem,5.8vw,4.5rem)] font-bold leading-[1.08] tracking-[-0.025em] text-white drop-shadow-[0_6px_28px_rgba(4,20,13,0.68)]">
          <span>Kelola </span>
          <em className="font-editorial font-normal italic tracking-normal text-[1.12em]">
            Uangmu
          </em>
          <span> Lebih </span>
          <em className="font-editorial font-normal italic tracking-normal text-[1.12em]">
            Tenang
          </em>
          <span className="block">Mulai Dari Sini.</span>
        </h1>

        <p className="mt-4 max-w-lg font-ui text-[clamp(0.92rem,1.45vw,1.05rem)] font-normal leading-relaxed text-white/90 drop-shadow-[0_2px_14px_rgba(4,20,13,0.85)]">
          Ruang finansial yang bersih dan tenang untuk mencatat transaksi harian,
          menjaga batas budget, dan menumbuhkan aset dengan percaya diri.
        </p>

        <div className="mt-7 flex w-full max-w-xs flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center sm:gap-3.5">
          {ctaSlot}
        </div>
      </div>
    </section>
  );
}
