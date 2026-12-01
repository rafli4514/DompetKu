"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Calendar,
  Download,
  Eye,
  EyeOff,
  HandCoins,
  LayoutDashboard,
  Moon,
  PieChart,
  Repeat,
  Search,
  Settings,
  Target,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { toggleOppositeTheme } from "./ThemeToggle";
import { useWorkspace } from "./WorkspaceProvider";

interface CommandItem {
  id: string;
  label: string;
  group: string;
  keywords: string;
  icon: typeof LayoutDashboard;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { privacyMode, togglePrivacyMode, accounts, formatMoney } = useWorkspace();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      const id = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(id);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const nav = (path: string) => () => {
      onClose();
      router.push(path);
    };

    const base: CommandItem[] = [
      {
        id: "go-dashboard",
        label: "Buka Dashboard Modular",
        group: "NAVIGASI",
        keywords: "dashboard home ringkasan net worth widget notion",
        icon: LayoutDashboard,
        run: nav("/dashboard"),
      },
      {
        id: "go-accounts",
        label: "Buka Multi-Akun, E-Wallet & Kartu Kredit",
        group: "NAVIGASI",
        keywords: "akun dompet bank ewallet gopay ovo dana kartu kredit cc",
        icon: Wallet,
        run: nav("/accounts"),
      },
      {
        id: "go-transactions",
        label: "Buka Buku Kas & Catat Transaksi",
        group: "NAVIGASI",
        keywords: "transaksi pemasukan pengeluaran transfer catat",
        icon: ArrowLeftRight,
        run: nav("/transactions"),
      },
      {
        id: "go-calendar",
        label: "Buka Kalender Keuangan & Grafik",
        group: "NAVIGASI",
        keywords: "kalender grafik chart analitik pengeluaran",
        icon: Calendar,
        run: nav("/calendar"),
      },
      {
        id: "go-budgets",
        label: "Buka Budget Bulanan & Kategori",
        group: "NAVIGASI",
        keywords: "budget anggaran kategori kustom 50 30 20",
        icon: PieChart,
        run: nav("/budgets"),
      },
      {
        id: "go-investments",
        label: "Buka Portofolio Investasi & Pantau Harga Live",
        group: "NAVIGASI",
        keywords: "investasi saham kripto emas reksadana bbca btc api pasar harga live",
        icon: TrendingUp,
        run: nav("/investments"),
      },
      {
        id: "go-planning",
        label: "Buka Dana Darurat, Goal & Wishlist Kanban",
        group: "NAVIGASI",
        keywords: "rencana planning dana darurat goal menabung wishlist kanban",
        icon: Target,
        run: nav("/planning"),
      },
      {
        id: "go-debts",
        label: "Buka Utang, Piutang & Cicilan",
        group: "NAVIGASI",
        keywords: "utang piutang pinjaman cicilan split bill patungan",
        icon: HandCoins,
        run: nav("/debts"),
      },
      {
        id: "go-recurring",
        label: "Buka Jadwal Transaksi Berulang",
        group: "NAVIGASI",
        keywords: "berulang recurring langganan gaji kos listrik",
        icon: Repeat,
        run: nav("/recurring"),
      },
      {
        id: "go-settings",
        label: "Buka Pengaturan Profil & Siklus",
        group: "NAVIGASI",
        keywords: "pengaturan settings profil payday zona waktu",
        icon: Settings,
        run: nav("/settings"),
      },
      {
        id: "act-theme",
        label: "Ganti Tema Terang / Gelap (Dark Mode)",
        group: "AKSI CEPAT",
        keywords: "dark mode light mode tema gelap terang malam",
        icon: Moon,
        run: () => {
          toggleOppositeTheme();
          onClose();
        },
      },
      {
        id: "act-privacy",
        label: privacyMode
          ? "Matikan Privacy Mode (Tampilkan Nominal)"
          : "Aktifkan Privacy Mode (Sensor Nominal)",
        group: "AKSI CEPAT",
        keywords: "privacy sensor blur hide nominal saldo",
        icon: privacyMode ? Eye : EyeOff,
        run: () => {
          togglePrivacyMode();
          onClose();
        },
      },
      {
        id: "act-csv",
        label: "Unduh Export CSV Transaksi",
        group: "AKSI CEPAT",
        keywords: "export csv download excel laporan",
        icon: Download,
        run: () => {
          onClose();
          const a = document.createElement("a");
          a.href = "/api/export/csv";
          a.download = "";
          document.body.appendChild(a);
          a.click();
          a.remove();
        },
      },
    ];

    const accountItems: CommandItem[] = accounts
      .filter((a) => !a.is_archived)
      .slice(0, 6)
      .map((acc) => ({
        id: `acc-${acc.id}`,
        label: `${acc.name} — ${formatMoney(acc.balance)}`,
        group: "AKUN AKTIF",
        keywords: `${acc.name} ${acc.type}`,
        icon: Wallet,
        run: nav(`/transactions?accountId=${acc.id}`),
      }));

    return [...base, ...accountItems];
  }, [accounts, formatMoney, onClose, privacyMode, router, togglePrivacyMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette DompetKu"
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink-black/60 px-4 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[25px] border-2 border-ink-black bg-paper-white overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-ink-black px-5 py-4">
          <Search size={18} strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari halaman, akun, atau aksi cepat..."
            className="w-full bg-paper-white font-ui text-lg text-ink-black placeholder:text-ink-black/50 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Command Palette"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-3">
          {filtered.length === 0 ? (
            <p className="py-10 text-center font-ui text-base text-ink-black">
              Tidak ditemukan perintah untuk &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {filtered.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={item.run}
                      className="flex w-full items-center justify-between gap-3 rounded-[25px] border border-transparent px-4 py-3 text-left transition-colors hover:border-ink-black hover:bg-eclipse-green cursor-pointer"
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={18} strokeWidth={1.25} />
                        <span className="font-ui text-lg font-medium text-ink-black">
                          {item.label}
                        </span>
                      </span>
                      <span className="font-mono-label text-[10px] uppercase tracking-[0.18em] text-ink-black">
                        {item.group}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-ink-black px-5 py-2.5 font-mono-label text-[11px] uppercase tracking-[0.16em]">
          <span>DOMPETKU COMMANDS</span>
          <span>ESC UNTUK TUTUP</span>
        </div>
      </div>
    </div>
  );
}
