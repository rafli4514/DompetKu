"use client";

import { useMemo, useRef, useState } from "react";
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
  Plus,
  Repeat,
  Search,
  Settings,
  Target,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useNativeModalDialog } from "./FormModal";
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
  onOpenQuickRecord,
}: {
  open: boolean;
  onClose: () => void;
  onOpenQuickRecord?: () => void;
}) {
  if (!open) return null;
  return (
    <CommandPaletteDialog
      onClose={onClose}
      onOpenQuickRecord={onOpenQuickRecord}
    />
  );
}

function CommandPaletteDialog({
  onClose,
  onOpenQuickRecord,
}: {
  onClose: () => void;
  onOpenQuickRecord?: () => void;
}) {
  const router = useRouter();
  const { privacyMode, togglePrivacyMode, accounts, formatMoney } = useWorkspace();
  const [query, setQuery] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useNativeModalDialog(dialogRef);

  const items = useMemo<CommandItem[]>(() => {
    const nav = (path: string) => () => {
      onClose();
      router.push(path);
    };

    const base: CommandItem[] = [
      ...(onOpenQuickRecord
        ? [
            {
              id: "act-quick-record",
              label: "Catat Transaksi Cepat (Manual / AI / Struk)",
              group: "Aksi Cepat",
              keywords:
                "catat tambah transaksi pemasukan pengeluaran transfer struk ai cepat",
              icon: Plus,
              run: () => {
                onClose();
                onOpenQuickRecord();
              },
            },
          ]
        : []),
      {
        id: "go-dashboard",
        label: "Buka Dashboard Modular",
        group: "Navigasi",
        keywords: "dashboard home ringkasan net worth widget notion",
        icon: LayoutDashboard,
        run: nav("/dashboard"),
      },
      {
        id: "go-accounts",
        label: "Buka Multi-Akun, E-Wallet & Kartu Kredit",
        group: "Navigasi",
        keywords: "akun dompet bank ewallet gopay ovo dana kartu kredit cc",
        icon: Wallet,
        run: nav("/accounts"),
      },
      {
        id: "go-transactions",
        label: "Buka Buku Kas & Catat Transaksi",
        group: "Navigasi",
        keywords: "transaksi pemasukan pengeluaran transfer catat",
        icon: ArrowLeftRight,
        run: nav("/transactions"),
      },
      {
        id: "go-calendar",
        label: "Buka Kalender Keuangan & Grafik",
        group: "Navigasi",
        keywords: "kalender grafik chart analitik pengeluaran",
        icon: Calendar,
        run: nav("/calendar"),
      },
      {
        id: "go-budgets",
        label: "Buka Budget Bulanan & Kategori",
        group: "Navigasi",
        keywords: "budget anggaran kategori kustom 50 30 20",
        icon: PieChart,
        run: nav("/budgets"),
      },
      {
        id: "go-investments",
        label: "Buka Portofolio Investasi & Pantau Harga Live",
        group: "Navigasi",
        keywords: "investasi saham kripto emas reksadana bbca btc api pasar harga live",
        icon: TrendingUp,
        run: nav("/investments"),
      },
      {
        id: "go-planning",
        label: "Buka Dana Darurat, Goal & Wishlist Kanban",
        group: "Navigasi",
        keywords: "rencana planning dana darurat goal menabung wishlist kanban",
        icon: Target,
        run: nav("/planning"),
      },
      {
        id: "go-debts",
        label: "Buka Utang, Piutang & Cicilan",
        group: "Navigasi",
        keywords: "utang piutang pinjaman cicilan split bill patungan",
        icon: HandCoins,
        run: nav("/debts"),
      },
      {
        id: "go-recurring",
        label: "Buka Jadwal Transaksi Berulang",
        group: "Navigasi",
        keywords: "berulang recurring langganan gaji kos listrik",
        icon: Repeat,
        run: nav("/recurring"),
      },
      {
        id: "go-settings",
        label: "Buka Pengaturan Profil & Siklus",
        group: "Navigasi",
        keywords: "pengaturan settings profil payday zona waktu",
        icon: Settings,
        run: nav("/settings"),
      },
      {
        id: "act-theme",
        label: "Ganti Tema Terang / Gelap (Dark Mode)",
        group: "Aksi Cepat",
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
        group: "Aksi Cepat",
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
        group: "Aksi Cepat",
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
        group: "Akun Aktif",
        keywords: `${acc.name} ${acc.type}`,
        icon: Wallet,
        run: nav(`/transactions?accountId=${acc.id}`),
      }));

    return [...base, ...accountItems];
  }, [accounts, formatMoney, onClose, onOpenQuickRecord, privacyMode, router, togglePrivacyMode]);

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

  const closedByAttr = { closedby: "any" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command Palette DompetKu"
      {...closedByAttr}
      onClose={onClose}
      className="dk-modal-dialog mx-auto mt-4 sm:mt-20 mb-auto w-[calc(100%-1.5rem)] max-w-xl max-h-[82dvh] rounded-[25px] border-2 border-ink-black bg-paper-white p-0 text-ink-black overflow-hidden shadow-2xl backdrop:bg-ink-black/60 backdrop:backdrop-blur-[1px]"
    >
      <search className="flex items-center gap-2.5 sm:gap-3 border-b border-ink-black px-4 sm:px-5 py-3.5 sm:py-4 shrink-0">
        <Search size={18} strokeWidth={1.5} className="shrink-0" aria-hidden="true" />
        <input
          type="search"
          autoFocus
          aria-label="Cari halaman, akun, atau aksi cepat"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && filtered[0]) {
              e.preventDefault();
              filtered[0].run();
            }
          }}
          placeholder="Cari halaman, akun, atau aksi cepat..."
          className="w-full min-w-0 rounded-lg bg-paper-white px-1 font-ui text-base sm:text-lg text-ink-black placeholder:text-ink-black/50 focus-visible:outline-2 focus-visible:outline-ink-black"
        />
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup Command Palette"
          className="compact-chip-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
        >
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </search>

      <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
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
                      <Icon size={18} strokeWidth={1.25} aria-hidden="true" />
                      <span className="font-ui text-lg font-medium text-ink-black">
                        {item.label}
                      </span>
                    </span>
                    <span className="font-ui text-xs font-medium opacity-65 text-ink-black">
                      {item.group}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-ink-black px-5 py-2.5 font-ui text-xs text-ink-black/70">
        <span>Perintah DompetKu</span>
        <span>Tekan Esc untuk tutup</span>
      </div>
    </dialog>
  );
}
