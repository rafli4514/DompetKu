"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Calendar,
  Command,
  Eye,
  EyeOff,
  HandCoins,
  LayoutDashboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Repeat,
  Settings,
  Target,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Show, SignInButton } from "@clerk/nextjs";
import { ClerkUserAvatar } from "./ClerkUserAvatar";
import { CommandPalette } from "./CommandPalette";
import { ThemeCompactToggle, ThemePaletteCompactToggle } from "./ThemeToggle";
import { useWorkspace } from "./WorkspaceProvider";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/accounts", label: "Akun & CC", icon: Wallet },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/calendar", label: "Kalender", icon: Calendar },
  { href: "/budgets", label: "Budget", icon: PieChart },
  { href: "/investments", label: "Investasi", icon: TrendingUp },
  { href: "/planning", label: "Rencana", icon: Target },
  { href: "/debts", label: "Utang", icon: HandCoins },
  { href: "/recurring", label: "Berulang", icon: Repeat },
  { href: "/settings", label: "Pengaturan", icon: Settings },
];

const MOBILE_PRIMARY_TABS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/transactions", label: "Kas", icon: ArrowLeftRight },
  { href: "/calendar", label: "Kalender", icon: Calendar },
  { href: "/investments", label: "Invest", icon: TrendingUp },
];

const MOBILE_MORE_ITEMS = [
  { href: "/accounts", label: "Akun & CC", sublabel: "Bank, E-Wallet & Limit CC", icon: Wallet },
  { href: "/planning", label: "Rencana", sublabel: "Dana Darurat, Goal & Wishlist", icon: Target },
  { href: "/budgets", label: "Budget", sublabel: "Batas Belanja & Kategori", icon: PieChart },
  { href: "/debts", label: "Utang & Piutang", sublabel: "Cicilan & Split Bill", icon: HandCoins },
  { href: "/recurring", label: "Berulang", sublabel: "Tagihan & Gaji Rutin", icon: Repeat },
  { href: "/settings", label: "Pengaturan", sublabel: "Profil, Tema & Telegram", icon: Settings },
];

const SIDEBAR_STORAGE_KEY = "dompetku_sidebar_collapsed";

function isRouteActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { profile, privacyMode, togglePrivacyMode, toast } =
    useWorkspace();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        setSidebarCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1");
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const openMoreSheet = useCallback(() => {
    const dialog = moreDialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    setMoreOpen(true);
  }, []);

  const closeMoreSheet = useCallback(() => {
    const dialog = moreDialogRef.current;
    if (dialog?.open) {
      dialog.close();
    }
    setMoreOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (moreDialogRef.current?.open) {
          moreDialogRef.current.close();
        }
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close mobile bottom sheet on route navigation or when resizing up to web (md+)
  useEffect(() => {
    if (moreDialogRef.current?.open) {
      moreDialogRef.current.close();
    }
  }, [pathname]);

  useEffect(() => {
    const mql = window.matchMedia("(min-width: 48rem)");
    const onMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches && moreDialogRef.current?.open) {
        moreDialogRef.current.close();
      }
    };
    mql.addEventListener("change", onMediaChange);
    return () => mql.removeEventListener("change", onMediaChange);
  }, []);

  const isSecondaryMobileRoute = MOBILE_MORE_ITEMS.some((item) =>
    isRouteActive(pathname, item.href)
  );

  return (
    <div className="min-h-dvh app-canvas-bg text-ink-black flex flex-col md:flex-row">
      {/* Web Left Sidebar (md+ / >= 768px) */}
      <aside
        aria-label="Sidebar aplikasi"
        className={`hidden md:flex md:flex-col md:fixed md:inset-y-0 border-r border-ink-black bg-paper-white z-30 transition-[width] duration-200 ${
          sidebarCollapsed ? "md:w-[76px]" : "md:w-60 lg:w-64"
        }`}
      >
        {/* Top Brand Row */}
        <div
          className={`border-b border-ink-black/15 ${
            sidebarCollapsed
              ? "flex flex-col items-center gap-2 py-3 px-2"
              : "flex h-16 items-center justify-between px-4"
          }`}
        >
          <Link
            href="/"
            aria-label={sidebarCollapsed ? "DompetKu Beranda" : undefined}
            title={sidebarCollapsed ? "DompetKu Beranda" : undefined}
            className="font-ui text-xl font-bold uppercase tracking-[0.14em] text-ink-black flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-ink-black bg-eclipse-green"
            />
            {!sidebarCollapsed && <span>DOMPETKU</span>}
          </Link>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[25px] border border-ink-black/30 bg-paper-white text-ink-black hover:border-ink-black hover:bg-eclipse-green transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={15} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={15} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Quick Search / Command Palette */}
        <div className={sidebarCollapsed ? "px-2 pt-3 flex justify-center" : "px-3.5 pt-3.5"}>
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Cari atau aksi cepat (Ctrl+K)"
              title="Cari / Aksi (Ctrl+K)"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black/30 bg-paper-white text-ink-black transition-colors hover:border-ink-black hover:bg-eclipse-green cursor-pointer"
            >
              <Command size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex w-full items-center justify-between rounded-[25px] border border-ink-black/30 bg-paper-white px-3.5 py-1.5 font-mono-label text-[11px] uppercase tracking-[0.12em] text-ink-black/80 transition-colors hover:border-ink-black hover:text-ink-black hover:bg-eclipse-green/40 cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Command size={13} strokeWidth={1.5} aria-hidden="true" /> Cari...
              </span>
              <span className="rounded-[25px] border border-ink-black/25 px-1.5 py-0.5 text-[9px]">
                CTRL+K
              </span>
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Navigasi utama"
          className={`flex-1 py-3 space-y-0.5 overflow-y-auto [scrollbar-width:thin] ${
            sidebarCollapsed ? "px-2" : "px-3"
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={sidebarCollapsed ? item.label : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                className={`flex items-center rounded-[25px] border font-ui text-base uppercase tracking-[0.07em] transition-colors ${
                  sidebarCollapsed
                    ? "h-10 w-full justify-center px-0"
                    : "gap-3 px-3.5 py-2"
                } ${
                  active
                    ? "border-ink-black bg-eclipse-green text-ink-black font-bold"
                    : "border-transparent font-medium text-ink-black/85 hover:text-ink-black hover:border-ink-black/30 hover:bg-eclipse-green/30"
                }`}
              >
                <Icon size={17} strokeWidth={active ? 1.8 : 1.35} aria-hidden="true" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Minimalist Footer */}
        <div
          className={`border-t border-ink-black/15 ${
            sidebarCollapsed
              ? "p-2.5 flex flex-col items-center gap-2"
              : "p-3.5 space-y-2.5"
          }`}
        >
          {sidebarCollapsed ? (
            <>
              <ThemePaletteCompactToggle iconOnly />
              <ThemeCompactToggle iconOnly />
              <button
                type="button"
                onClick={togglePrivacyMode}
                aria-pressed={privacyMode}
                aria-label={privacyMode ? "Nonaktifkan Privacy Mode" : "Aktifkan Privacy Mode"}
                title={privacyMode ? "Privacy Mode: ON" : "Privacy Mode: OFF"}
                className={`inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black cursor-pointer transition-colors ${
                  privacyMode
                    ? "bg-ink-black text-paper-white"
                    : "bg-paper-white text-ink-black hover:bg-eclipse-green"
                }`}
              >
                {privacyMode ? (
                  <EyeOff size={15} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Eye size={15} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
              <div title={profile.full_name} className="pt-1 flex items-center justify-center">
                <ClerkUserAvatar />
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5">
                <ThemePaletteCompactToggle />
                <ThemeCompactToggle iconOnly />
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  aria-pressed={privacyMode}
                  aria-label={privacyMode ? "Nonaktifkan Privacy Mode" : "Aktifkan Privacy Mode"}
                  title={privacyMode ? "Privacy Mode: ON (angka disensor)" : "Privacy Mode: OFF"}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[25px] border border-ink-black cursor-pointer transition-colors ${
                    privacyMode
                      ? "bg-ink-black text-paper-white"
                      : "bg-paper-white text-ink-black hover:bg-eclipse-green"
                  }`}
                >
                  {privacyMode ? (
                    <EyeOff size={15} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Eye size={15} strokeWidth={1.5} aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2.5 rounded-[25px] border border-ink-black/25 px-3 py-2">
                <ClerkUserAvatar />
                <div className="min-w-0 flex-1">
                  <p className="font-ui text-sm font-bold leading-tight truncate">
                    {profile.full_name}
                  </p>
                  {profile.email && (
                    <p className="font-mono-label text-[9px] truncate opacity-65">
                      {profile.email}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 min-w-0 w-full pb-24 md:pb-10 transition-[padding] duration-200 ${
          sidebarCollapsed ? "md:pl-[76px]" : "md:pl-60 lg:pl-64"
        }`}
      >
        <main className="mx-auto w-full min-w-0 max-w-[1160px] px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 md:py-7">
          {children}
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation (< md / < 768px) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="eclipse-mobile-bottom-nav md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-ink-black bg-paper-white pt-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = !moreOpen && isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] border px-0.5 py-1 text-[9px] sm:text-[10px] font-mono-label uppercase tracking-tight transition-colors ${
                  active
                    ? "border-ink-black bg-eclipse-green text-ink-black font-bold"
                    : "border-transparent text-ink-black"
                }`}
              >
                <Icon size={17} strokeWidth={active ? 1.8 : 1.4} aria-hidden="true" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => (moreOpen ? closeMoreSheet() : openMoreSheet())}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-sheet"
            className={`flex min-w-0 min-h-12 flex-col items-center justify-center gap-0.5 rounded-[20px] border px-0.5 py-1 text-[9px] sm:text-[10px] font-mono-label uppercase tracking-tight transition-colors cursor-pointer ${
              moreOpen || isSecondaryMobileRoute
                ? "border-ink-black bg-eclipse-green text-ink-black font-bold"
                : "border-transparent text-ink-black"
            }`}
          >
            {moreOpen ? (
              <X size={17} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <LayoutGrid
                size={17}
                strokeWidth={isSecondaryMobileRoute ? 1.8 : 1.4}
                aria-hidden="true"
              />
            )}
            <span className="truncate max-w-full">Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" Bottom Sheet (<dialog> top-layer modal) */}
      <dialog
        id="mobile-more-sheet"
        ref={moreDialogRef}
        aria-label="Menu navigasi lainnya"
        onClose={() => setMoreOpen(false)}
        className="md:hidden fixed inset-0 m-0 h-full w-full max-h-none max-w-none border-0 bg-transparent p-0 text-ink-black backdrop:bg-black/60"
      >
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeMoreSheet();
          }}
          className="flex min-h-full flex-col justify-end"
        >
          <div className="eclipse-mobile-sheet rounded-t-[25px] border-t-2 border-x border-ink-black bg-paper-white px-4 pt-4 max-h-[85dvh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-ink-black pb-3">
              <Link
                href="/"
                onClick={closeMoreSheet}
                className="font-ui text-xl font-bold uppercase tracking-[0.14em] flex items-center gap-2"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-3.5 w-3.5 rounded-full border border-ink-black bg-eclipse-green"
                />
                DOMPETKU
              </Link>

              <button
                type="button"
                onClick={closeMoreSheet}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-mono-label text-[10px] uppercase tracking-[0.14em] text-ink-black cursor-pointer"
              >
                <X size={14} strokeWidth={1.5} aria-hidden="true" /> TUTUP
              </button>
            </div>

            {/* Secondary Routes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMoreSheet}
                    className={`flex items-center gap-3 rounded-[25px] border border-ink-black p-3.5 transition-colors ${
                      active
                        ? "bg-eclipse-green text-ink-black"
                        : "bg-paper-white text-ink-black"
                    }`}
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black">
                      <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-ui text-lg font-bold uppercase leading-tight">
                        {item.label}
                      </span>
                      <span className="block font-mono-label text-[10px] uppercase tracking-[0.12em] truncate">
                        {item.sublabel}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Quick Controls */}
            <div className="space-y-2 border-t border-ink-black pt-3">
              <button
                type="button"
                onClick={() => {
                  closeMoreSheet();
                  setCmdOpen(true);
                }}
                className="flex min-h-11 w-full items-center justify-between rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-mono-label text-[11px] uppercase tracking-[0.14em] text-ink-black cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Command size={14} strokeWidth={1.5} aria-hidden="true" /> CARI / AKSI CEPAT
                </span>
                <span>BUKA</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <ThemePaletteCompactToggle />
                <ThemeCompactToggle />
                <button
                  type="button"
                  onClick={togglePrivacyMode}
                  aria-pressed={privacyMode}
                  className={`flex min-h-11 items-center justify-between rounded-[25px] border border-ink-black px-4 py-2 font-mono-label text-[11px] uppercase tracking-[0.12em] cursor-pointer ${
                    privacyMode
                      ? "bg-ink-black text-paper-white"
                      : "bg-paper-white text-ink-black"
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {privacyMode ? (
                      <EyeOff size={14} strokeWidth={1.5} aria-hidden="true" />
                    ) : (
                      <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
                    )}
                    PRIVACY
                  </span>
                  <span>{privacyMode ? "ON" : "OFF"}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-[25px] border border-ink-black/30 px-4 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ClerkUserAvatar />
                  <div className="min-w-0">
                    <p className="font-ui text-base font-bold leading-tight truncate">
                      {profile.full_name}
                    </p>
                    {profile.email && (
                      <p className="font-mono-label text-[10px] truncate opacity-70">
                        {profile.email}
                      </p>
                    )}
                  </div>
                </div>
                <Show when="signed-out">
                  <SignInButton>
                    <button
                      type="button"
                      onClick={closeMoreSheet}
                      className="inline-flex min-h-10 items-center rounded-[100px] border border-ink-black bg-ink-black px-4 py-2 font-ui text-xs font-medium uppercase tracking-[0.12em] text-paper-white cursor-pointer"
                    >
                      MASUK
                    </button>
                  </SignInButton>
                </Show>
              </div>
            </div>
          </div>
        </div>
      </dialog>

      {toast && (
        <div
          role="status"
          className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-50 rounded-[25px] border-2 border-ink-black bg-eclipse-green px-5 py-3 font-mono-label text-xs uppercase tracking-[0.14em] text-ink-black"
        >
          {toast}
        </div>
      )}

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
