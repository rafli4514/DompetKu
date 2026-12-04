"use client";

import { Moon, Sun } from "lucide-react";
import { useThemeScheme } from "./ThemeToggle";

export function LandingThemeToggle({
  variant = "hero",
}: {
  variant?: "hero" | "surface";
}) {
  const { resolved, toggle } = useThemeScheme();
  const isDark = resolved === "dark";

  if (variant === "surface") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={isDark ? "Ubah ke tema terang" : "Ubah ke tema gelap"}
        title={isDark ? "Ubah ke tema terang" : "Ubah ke tema gelap"}
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lp-border-strong)] bg-[var(--lp-surface)] px-3 py-1 font-ui text-xs font-medium text-[var(--lp-muted)] hover:text-[var(--lp-ink)] transition-colors cursor-pointer"
      >
        {isDark ? (
          <Sun size={13} strokeWidth={1.7} aria-hidden="true" />
        ) : (
          <Moon size={13} strokeWidth={1.7} aria-hidden="true" />
        )}
        <span>{isDark ? "Gelap" : "Terang"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Ubah ke tema terang" : "Ubah ke tema gelap"}
      title={isDark ? "Ubah ke tema terang" : "Ubah ke tema gelap"}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/12 text-white backdrop-blur-md transition-colors hover:border-white/55 hover:bg-white/22 cursor-pointer"
    >
      {isDark ? (
        <Sun size={15} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Moon size={15} strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );
}
