"use client";

import { useCallback, useEffect, useState } from "react";
import { Monitor, Moon, Palette, Sun } from "lucide-react";

export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";
export type ThemePalette = "emerald" | "fresh" | "eclipse";

const STORAGE_KEY = "color-scheme";
const CUSTOM_EVENT = "dompetku-theme-change";
const PALETTE_STORAGE_KEY = "dompetku-palette";
const PALETTE_CUSTOM_EVENT = "dompetku-palette-change";
const PALETTE_ORDER: ThemePalette[] = ["emerald", "fresh", "eclipse"];

function readStoredPalette(): ThemePalette {
  if (typeof window === "undefined") return "emerald";
  try {
    const val = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (val === "emerald" || val === "fresh" || val === "eclipse") return val;
  } catch {
    // ignore storage errors
  }
  return "emerald";
}

function syncPaletteAttr(palette: ThemePalette) {
  if (typeof document === "undefined") return;
  if (palette === "eclipse") {
    delete document.documentElement.dataset.palette;
  } else {
    document.documentElement.dataset.palette = palette;
  }
}

export function applyThemePalette(palette: ThemePalette) {
  try {
    if (palette === "emerald") {
      localStorage.removeItem(PALETTE_STORAGE_KEY);
    } else {
      localStorage.setItem(PALETTE_STORAGE_KEY, palette);
    }
  } catch {
    // ignore storage errors
  }
  syncPaletteAttr(palette);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PALETTE_CUSTOM_EVENT));
  }
}

export function toggleThemePalette() {
  const current = readStoredPalette();
  const idx = PALETTE_ORDER.indexOf(current);
  const next = PALETTE_ORDER[(idx + 1) % PALETTE_ORDER.length];
  applyThemePalette(next);
}

export function useThemePalette() {
  const [palette, setPaletteState] = useState<ThemePalette>("emerald");

  useEffect(() => {
    const refresh = () => {
      const next = readStoredPalette();
      setPaletteState(next);
      syncPaletteAttr(next);
    };

    const timer = setTimeout(refresh, 0);

    const onStorage = (e: StorageEvent) => {
      if (e.key === PALETTE_STORAGE_KEY || e.key === null) refresh();
    };
    const onCustom = () => refresh();

    window.addEventListener("storage", onStorage);
    window.addEventListener(PALETTE_CUSTOM_EVENT, onCustom);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(PALETTE_CUSTOM_EVENT, onCustom);
    };
  }, []);

  const setPalette = useCallback((next: ThemePalette) => {
    applyThemePalette(next);
  }, []);

  const toggle = useCallback(() => {
    toggleThemePalette();
  }, []);

  return { palette, setPalette, toggle };
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === "light" || val === "dark") return val;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function getSystemScheme(): ResolvedTheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function syncMetaTag(pref: ThemePreference) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", pref === "system" ? "light dark" : pref);
  }
}

export function applyThemePreference(pref: ThemePreference) {
  try {
    if (pref === "system") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, pref);
    }
  } catch {
    // Ensure theme still applies to DOM even if localStorage is blocked
  }
  syncMetaTag(pref);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CUSTOM_EVENT));
  }
}

export function toggleOppositeTheme() {
  const stored = readStoredPreference();
  const sys = getSystemScheme();
  const currentlyRendered: ResolvedTheme = stored === "system" ? sys : stored;
  const target: ResolvedTheme = currentlyRendered === "dark" ? "light" : "dark";

  // If target matches current OS preference, remove override so OS schedule stays respected
  if (target === sys) {
    applyThemePreference("system");
  } else {
    applyThemePreference(target);
  }
}

export function useThemeScheme() {
  const [preference, setPreference] = useState<ThemePreference>("system");
  const [systemScheme, setSystemScheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    const refresh = () => {
      const pref = readStoredPreference();
      setPreference(pref);
      setSystemScheme(getSystemScheme());
      syncMetaTag(pref);
    };

    const timer = setTimeout(refresh, 0);

    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    // Never delete stored value on OS change — only update systemScheme state
    const onMediaChange = (e: MediaQueryListEvent) => {
      setSystemScheme(e.matches ? "dark" : "light");
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) refresh();
    };
    const onCustom = () => refresh();

    mql.addEventListener("change", onMediaChange);
    window.addEventListener("storage", onStorage);
    window.addEventListener(CUSTOM_EVENT, onCustom);

    return () => {
      clearTimeout(timer);
      mql.removeEventListener("change", onMediaChange);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(CUSTOM_EVENT, onCustom);
    };
  }, []);

  const resolved: ResolvedTheme =
    preference === "system" ? systemScheme : preference;

  const setTheme = useCallback((next: ThemePreference) => {
    applyThemePreference(next);
  }, []);

  const toggle = useCallback(() => {
    toggleOppositeTheme();
  }, []);

  return {
    preference,
    systemScheme,
    resolved,
    setTheme,
    toggle,
  };
}

export function ThemeCompactToggle({ iconOnly = false }: { iconOnly?: boolean }) {
  const { resolved, preference, toggle } = useThemeScheme();
  const isDark = resolved === "dark";

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-label={isDark ? "Ubah ke mode terang" : "Ubah ke mode gelap"}
        className="inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green cursor-pointer"
      >
        {isDark ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={`Mode ${isDark ? "Gelap" : "Terang"} (${preference === "system" ? "Sistem" : "Manual"})`}
      className="flex w-full items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3 py-1.5 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer"
    >
      {isDark ? <Moon size={13} strokeWidth={1.5} aria-hidden="true" /> : <Sun size={13} strokeWidth={1.5} aria-hidden="true" />}
      <span>{isDark ? "Gelap" : "Terang"}</span>
    </button>
  );
}

export function ThemeThreeStateControl() {
  const { preference, systemScheme, setTheme } = useThemeScheme();

  const options: Array<{
    id: ThemePreference;
    label: string;
    sublabel: string;
    icon: typeof Monitor;
  }> = [
    {
      id: "system",
      label: "Sistem",
      sublabel: `Saat ini ${systemScheme === "dark" ? "Gelap" : "Terang"}`,
      icon: Monitor,
    },
    {
      id: "light",
      label: "Terang",
      sublabel: "Paper White",
      icon: Sun,
    },
    {
      id: "dark",
      label: "Gelap",
      sublabel: "Ink Black",
      icon: Moon,
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Pilih skema warna">
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = preference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(opt.id)}
            className={`rounded-[25px] border border-ink-black p-3 text-left transition-colors cursor-pointer ${
              active
                ? "bg-eclipse-green text-ink-black"
                : "bg-paper-white text-ink-black hover:bg-eclipse-green/30"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
              <span className="font-ui text-[11px] font-medium opacity-75">
                {active ? "Aktif" : "Pilih"}
              </span>
            </div>
            <p className="mt-2.5 font-ui text-base sm:text-lg font-bold leading-tight">
              {opt.label}
            </p>
            <p className="mt-0.5 font-ui text-xs opacity-75 truncate">
              {opt.sublabel}
            </p>
          </button>
        );
      })}
    </div>
  );
}

export function ThemePaletteCompactToggle({ iconOnly = false }: { iconOnly?: boolean }) {
  const { palette, toggle } = useThemePalette();

  const meta =
    palette === "emerald"
      ? { label: "Emerald", primary: "#00966B", secondary: "#E06D53" }
      : palette === "fresh"
        ? { label: "Fresh Lime", primary: "#8BD646", secondary: "#F5A25D" }
        : { label: "Eclipse", primary: "#a1fea0", secondary: "#000000" };

  if (iconOnly) {
    return (
      <button
        type="button"
        onClick={toggle}
        title={`Tema: ${meta.label} (klik untuk ganti tema)`}
        aria-label={`Tema aktif ${meta.label}, klik untuk ganti tema`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green cursor-pointer transition-colors"
      >
        <Palette size={15} strokeWidth={1.5} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title="Ganti tema tampilan (Emerald / Fresh Lime / Eclipse)"
      className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-1.5 font-ui text-xs font-medium text-ink-black hover:bg-eclipse-green transition-colors cursor-pointer"
    >
      <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
        <span
          className="h-2.5 w-2.5 rounded-full border border-black/30"
          style={{ backgroundColor: meta.primary }}
        />
        <span
          className="h-2.5 w-2.5 rounded-full border border-black/30"
          style={{ backgroundColor: meta.secondary }}
        />
      </span>
      <span className="truncate">{meta.label}</span>
    </button>
  );
}

export function ThemePaletteControl() {
  const { palette, setPalette } = useThemePalette();

  const themes: Array<{
    id: ThemePalette;
    label: string;
    badge?: string;
    desc: string;
    swatches: string[];
  }> = [
    {
      id: "emerald",
      label: "Emerald",
      badge: "Utama",
      desc: "Fintech modern: emerald #00966B, kartu putih bersih & aksen coral",
      swatches: ["#f4f7f6", "#ffffff", "#00966b", "#e06d53"],
    },
    {
      id: "fresh",
      label: "Fresh Lime",
      desc: "Clean fintech: kanvas abu lembut, kartu putih, lime & apricot",
      swatches: ["#f3f5f7", "#ffffff", "#8bd646", "#f5a25d"],
    },
    {
      id: "eclipse",
      label: "Eclipse",
      desc: "Editorial monokrom tegas + aksen neon mint",
      swatches: ["#ffffff", "#000000", "#a1fea0"],
    },
  ];

  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-3 gap-3"
      role="radiogroup"
      aria-label="Pilih tema tampilan"
    >
      {themes.map((item) => {
        const active = palette === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPalette(item.id)}
            className={`rounded-[25px] border border-ink-black p-4 text-left transition-colors cursor-pointer ${
              active
                ? "bg-eclipse-green text-ink-black"
                : "bg-paper-white text-ink-black hover:bg-eclipse-green/20"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                {item.swatches.map((hex) => (
                  <span
                    key={hex}
                    className="h-4 w-4 rounded-full border border-black/25"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <span className="font-ui text-[11px] font-medium opacity-75">
                {active ? "Aktif" : item.badge ?? "Pilih"}
              </span>
            </div>

            <p className="mt-3 font-ui text-lg font-bold leading-tight">
              {item.label}
            </p>
            <p className="mt-0.5 font-ui text-xs leading-snug opacity-80">
              {item.desc}
            </p>
          </button>
        );
      })}
    </div>
  );
}
