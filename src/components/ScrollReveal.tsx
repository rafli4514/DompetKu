"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    // Native CSS scroll() handles this on the compositor thread when supported.
    if (
      CSS.supports("animation-timeline", "scroll()") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      const progress =
        maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
      bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] bg-transparent"
    >
      <div
        ref={barRef}
        className="lp-scroll-progress-bar h-full w-full origin-left bg-gradient-to-r from-[#00855e] via-[#00a878] to-[#34d399] will-change-transform"
      />
    </div>
  );
}

export function ScrollReveal({
  children,
  className = "",
  delay = 0,
  offsetY = 24,
  variant = "up",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  offsetY?: number;
  variant?: "up" | "scale";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [fallbackState, setFallbackState] = useState<"native" | "hidden" | "visible">("native");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Prefer native CSS Scroll-Driven view() animations when supported
    const supportsNative = CSS.supports(
      "(animation-timeline: view()) and (animation-range: entry)"
    );
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (supportsNative || reducedMotion || typeof IntersectionObserver === "undefined") {
      return;
    }

    const initId = requestAnimationFrame(() => setFallbackState("hidden"));

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setFallbackState("visible");
          observer.unobserve(el);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -36px 0px" }
    );

    observer.observe(el);
    return () => {
      cancelAnimationFrame(initId);
      observer.disconnect();
    };
  }, []);

  const nativeClass =
    variant === "scale" ? "lp-scroll-reveal-scale" : "lp-scroll-reveal";

  const fallbackClass =
    fallbackState === "hidden"
      ? "opacity-0 translate-y-6 transition-[opacity,transform] duration-700"
      : fallbackState === "visible"
        ? "opacity-100 translate-y-0 transition-[opacity,transform] duration-700"
        : "";

  const style: CSSProperties & { "--lp-reveal-y"?: string } = {
    "--lp-reveal-y": `${offsetY}px`,
    ...(fallbackState !== "native"
      ? {
          transitionDelay: `${delay}ms`,
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }
      : {}),
  };

  return (
    <div
      ref={ref}
      style={style}
      className={`${nativeClass} ${fallbackClass} ${className}`}
    >
      {children}
    </div>
  );
}
