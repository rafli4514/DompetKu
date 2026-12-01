"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";
import { Menu, X, ArrowRight } from "lucide-react";
import { ClerkUserAvatar } from "./ClerkUserAvatar";

const NAV_LINKS = [
  { href: "/", label: "BERANDA" },
  { href: "/dashboard", label: "DASHBOARD" },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 bg-paper-white transition-colors duration-200 ${
        scrolled ? "border-b border-ink-black" : "border-b border-paper-white"
      }`}
    >
      <nav
        aria-label="Navigasi utama"
        className="mx-auto flex h-20 max-w-[1200px] items-center justify-between px-6"
      >
        {/* Left Nav Links */}
        <ul className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black px-3 py-1.5 rounded-[25px] transition-colors hover:bg-eclipse-green"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Center Wordmark */}
        <Link
          href="/"
          className="font-ui text-2xl font-bold uppercase tracking-[0.14em] text-ink-black flex items-center gap-2"
        >
          <span
            aria-hidden="true"
            className="inline-block h-4 w-4 rounded-full border border-ink-black bg-eclipse-green"
          />
          DOMPETKU
        </Link>

        {/* Right Action Cluster */}
        <div className="hidden md:flex items-center gap-4">
          <Show when="signed-out">
            <SignInButton>
              <button
                type="button"
                className="font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black px-4 py-2 rounded-[25px] border border-ink-black transition-all hover:bg-eclipse-green hover:shadow-[inset_0_0_0_1px_#000000] cursor-pointer"
              >
                MASUK
              </button>
            </SignInButton>
            <SignUpButton>
              <button
                type="button"
                className="font-ui text-base font-medium uppercase tracking-[0.1em] bg-ink-black text-paper-white px-6 py-2.5 rounded-[100px] border border-ink-black transition-colors hover:bg-eclipse-green hover:text-ink-black cursor-pointer"
              >
                MULAI GRATIS
              </button>
            </SignUpButton>
          </Show>
          <Show when="signed-in">
            <Link
              href="/dashboard"
              className="font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black px-4 py-2 rounded-[25px] border border-ink-black transition-all hover:bg-eclipse-green"
            >
              DASHBOARD
            </Link>
            <ClerkUserAvatar />
          </Show>
        </div>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black"
        >
          {menuOpen ? <X size={20} strokeWidth={1.25} /> : <Menu size={20} strokeWidth={1.25} />}
        </button>
      </nav>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="md:hidden border-t border-b border-ink-black bg-paper-white px-6 py-6">
          <ul className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="block font-ui text-xl font-medium uppercase tracking-[0.1em] text-ink-black py-2 px-4 rounded-[25px] hover:bg-eclipse-green"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-col gap-3 pt-4 border-t border-ink-black">
            <Show when="signed-out">
              <SignUpButton>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="w-full text-center font-ui text-base font-medium uppercase tracking-[0.1em] bg-eclipse-green text-ink-black px-6 py-3 rounded-[25px] border border-ink-black cursor-pointer"
                >
                  MULAI GRATIS
                </button>
              </SignUpButton>
              <SignInButton>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 font-ui text-base font-medium uppercase tracking-[0.1em] bg-paper-white text-ink-black px-6 py-3 rounded-[25px] border border-ink-black cursor-pointer"
                >
                  MASUK AKUN <ArrowRight size={16} strokeWidth={1.25} />
                </button>
              </SignInButton>
            </Show>
            <Show when="signed-in">
              <div className="flex items-center justify-between rounded-[25px] border border-ink-black px-4 py-3">
                <span className="font-mono-label text-xs uppercase tracking-[0.14em] text-ink-black">
                  AKUN AKTIF
                </span>
                <ClerkUserAvatar />
              </div>
            </Show>
          </div>
        </div>
      )}
    </header>
  );
}
