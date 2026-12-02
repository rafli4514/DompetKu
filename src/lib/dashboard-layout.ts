import type {
  DashboardLayoutData,
  DashboardWidgetConfig,
  DashboardWidgetId,
  WidgetSize,
} from "@/types/finance";

export interface WidgetMeta {
  id: DashboardWidgetId;
  title: string;
  eyebrow: string;
  description: string;
  allowedSizes: WidgetSize[];
  defaultSize: WidgetSize;
}

export const WIDGET_CATALOG: WidgetMeta[] = [
  {
    id: "net_worth_kpi",
    title: "Ringkasan Utama",
    eyebrow: "KPI Utama",
    description: "Net worth, pemasukan bulan ini, pengeluaran bulan ini, dan saldo likuid.",
    allowedSizes: ["lg", "full"],
    defaultSize: "full",
  },
  {
    id: "quick_add_ai",
    title: "Quick-Add AI & Scan Struk",
    eyebrow: "Catat Cepat",
    description: "Ketik kalimat bebas atau foto struk/QRIS → otomatis terisi untuk konfirmasi 1 klik.",
    allowedSizes: ["md", "lg", "full"],
    defaultSize: "full",
  },
  {
    id: "cashflow_chart",
    title: "Grafik Pemasukan vs Pengeluaran",
    eyebrow: "Arus Kas",
    description:
      "Multi-grafik (Time Series, Batang, Garis, Kombinasi) dengan rentang Harian, Mingguan, Bulanan (6/12 bln) & filter Pemasukan/Pengeluaran/Selisih.",
    allowedSizes: ["md", "lg", "full"],
    defaultSize: "full",
  },
  {
    id: "expense_category_bar",
    title: "Diagram Batang Pengeluaran per Kategori",
    eyebrow: "Per Kategori",
    description:
      "Diagram batang vertikal/horizontal pengeluaran pada setiap kategori lengkap dengan rata-rata, filter 50/30/20, dan perbandingan budget.",
    allowedSizes: ["md", "lg", "full"],
    defaultSize: "full",
  },
  {
    id: "category_donut",
    title: "Rincian Pengeluaran & Pemasukan",
    eyebrow: "Pos Kategori",
    description:
      "Grafik Donut & Batang Horizontal untuk rincian Pengeluaran dan Pemasukan per kategori. Klik untuk detail.",
    allowedSizes: ["md", "lg", "full"],
    defaultSize: "full",
  },
  {
    id: "recent_transactions",
    title: "Transaksi Terbaru",
    eyebrow: "Buku Kas",
    description: "Daftar mutasi terakhir lengkap dengan shortcut ke buku kas.",
    allowedSizes: ["md", "lg", "full"],
    defaultSize: "lg",
  },
  {
    id: "accounts_strip",
    title: "Akun & Kartu Kredit",
    eyebrow: "Dompet Aktif",
    description: "Ringkasan saldo bank, e-wallet, dan utilisasi limit kartu kredit.",
    allowedSizes: ["sm", "md", "lg", "full"],
    defaultSize: "sm",
  },
  {
    id: "top_spending",
    title: "Top Spending Driver",
    eyebrow: "Analisis Dampak",
    description: "3 kategori pengeluaran paling berpengaruh terhadap total belanja.",
    allowedSizes: ["sm", "md", "lg"],
    defaultSize: "md",
  },
  {
    id: "health_score",
    title: "Skor Kesehatan & 50/30/20",
    eyebrow: "Panduan Keuangan",
    description: "Evaluasi rasio Needs / Wants / Savings vs target + skor 0–100.",
    allowedSizes: ["md", "lg"],
    defaultSize: "md",
  },
  {
    id: "emergency_fund",
    title: "Progres Dana Darurat",
    eyebrow: "Proteksi",
    description: "Status kecukupan bulan hidup aman & progres menuju target darurat.",
    allowedSizes: ["sm", "md"],
    defaultSize: "sm",
  },
  {
    id: "goals_progress",
    title: "Goal Menabung Aktif",
    eyebrow: "Target Impian",
    description: "Progres tujuan menabung prioritas lengkap dengan sisa kebutuhan.",
    allowedSizes: ["sm", "md", "lg"],
    defaultSize: "md",
  },
  {
    id: "debts_summary",
    title: "Utang & Piutang Terdekat",
    eyebrow: "Kewajiban & Tagihan",
    description: "Posisi utang/piutang aktif dan item jatuh tempo terdekat.",
    allowedSizes: ["sm", "md"],
    defaultSize: "sm",
  },
  {
    id: "finance_notes",
    title: "Catatan Keuangan Cepat",
    eyebrow: "Catatan Bebas",
    description: "Catat rencana belanja, target mingguan, atau pengingat pribadi.",
    allowedSizes: ["sm", "md", "lg"],
    defaultSize: "sm",
  },
  {
    id: "mini_calendar",
    title: "Kalender Mini & Jatuh Tempo",
    eyebrow: "Jadwal Bulan Ini",
    description: "Ringkasan tanggal jatuh tempo kartu kredit, utang & tagihan berulang.",
    allowedSizes: ["sm", "md", "lg"],
    defaultSize: "md",
  },
];

export const WIDGET_MAP = new Map(WIDGET_CATALOG.map((w) => [w.id, w]));

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayoutData = {
  version: 2,
  widgets: [
    { id: "net_worth_kpi", visible: true, size: "full", order: 0 },
    { id: "quick_add_ai", visible: true, size: "full", order: 1 },
    { id: "cashflow_chart", visible: true, size: "full", order: 2 },
    { id: "expense_category_bar", visible: true, size: "full", order: 3 },
    { id: "category_donut", visible: true, size: "full", order: 4 },
    { id: "recent_transactions", visible: true, size: "lg", order: 5 },
    { id: "accounts_strip", visible: true, size: "sm", order: 6 },
    { id: "top_spending", visible: false, size: "md", order: 7 },
    { id: "health_score", visible: false, size: "md", order: 8 },
    { id: "emergency_fund", visible: false, size: "sm", order: 9 },
    { id: "goals_progress", visible: false, size: "md", order: 10 },
    { id: "debts_summary", visible: false, size: "sm", order: 11 },
    { id: "finance_notes", visible: false, size: "sm", order: 12 },
    { id: "mini_calendar", visible: false, size: "md", order: 13 },
  ],
  quickNote:
    "Target bulan ini:\n- Batasi jajan kopi maksimal Rp 300rb\n- Bayar tagihan CC sebelum tanggal 25\n- Sisihkan 20% gaji ke Dana Darurat & Reksa Dana",
};

export function sanitizeDashboardLayout(input: unknown): DashboardLayoutData {
  if (!input || typeof input !== "object") {
    return DEFAULT_DASHBOARD_LAYOUT;
  }

  const raw = input as Partial<DashboardLayoutData>;
  const quickNote =
    typeof raw.quickNote === "string"
      ? raw.quickNote.slice(0, 2000)
      : DEFAULT_DASHBOARD_LAYOUT.quickNote;

  // Migrate older v1 cluttered defaults to clean v2 minimalist layout while keeping user's quickNote
  if (raw.version !== 2) {
    return {
      ...DEFAULT_DASHBOARD_LAYOUT,
      quickNote,
    };
  }

  const seen = new Set<DashboardWidgetId>();
  const normalized: DashboardWidgetConfig[] = [];

  if (Array.isArray(raw.widgets)) {
    raw.widgets.forEach((item, idx) => {
      if (!item || typeof item !== "object") return;
      const meta = WIDGET_MAP.get(item.id as DashboardWidgetId);
      if (!meta || seen.has(meta.id)) return;
      seen.add(meta.id);
      const size: WidgetSize = meta.allowedSizes.includes(item.size as WidgetSize)
        ? (item.size as WidgetSize)
        : meta.defaultSize;
      normalized.push({
        id: meta.id,
        visible: typeof item.visible === "boolean" ? item.visible : true,
        size,
        order: typeof item.order === "number" ? item.order : idx,
      });
    });
  }

  for (const fallback of DEFAULT_DASHBOARD_LAYOUT.widgets) {
    if (!seen.has(fallback.id)) {
      normalized.push({ ...fallback, order: normalized.length });
    }
  }

  normalized.sort((a, b) => a.order - b.order);
  const reindexed = normalized.map((w, i) => ({ ...w, order: i }));

  return {
    version: 2,
    widgets: reindexed,
    quickNote,
  };
}

export function sizeToColSpan(size: WidgetSize): string {
  switch (size) {
    case "sm":
      return "col-span-1 md:col-span-5 lg:col-span-4";
    case "md":
      return "col-span-1 md:col-span-6 lg:col-span-6";
    case "lg":
      return "col-span-1 md:col-span-7 lg:col-span-8";
    case "full":
      return "col-span-1 md:col-span-12 lg:col-span-12";
  }
}
