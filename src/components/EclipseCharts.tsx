"use client";

import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlignLeft,
  BarChart3,
  Layers,
  PieChart as PieChartIcon,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CashflowPoint, CategorySpendSummary } from "@/lib/analytics";
import {
  ASSET_TYPE_LABELS,
  BUDGET_GROUP_LABELS,
  type BudgetGroup,
  type Category,
  type Investment,
  type MonthlyBudget,
} from "@/types/finance";
import { useThemePalette } from "./ThemeToggle";
import { useWorkspace } from "./WorkspaceProvider";

const FRESH_EXPENSE_PALETTE = [
  "#F5A25D",
  "#8BD646",
  "#E5F34B",
  "#15181C",
  "#FBC490",
  "#BCE68C",
];

const FRESH_INCOME_PALETTE = [
  "#8BD646",
  "#C4E858",
  "#E5F34B",
  "#15181C",
  "#BCE68C",
  "#F5A25D",
];

const EMERALD_EXPENSE_PALETTE = [
  "#E06D53",
  "#00966B",
  "#F2B138",
  "#0F1F1A",
  "#4CBFA0",
  "#F39C7B",
];

const EMERALD_INCOME_PALETTE = [
  "#00966B",
  "#2BB68E",
  "#6BD4B5",
  "#0F1F1A",
  "#F2B138",
  "#E06D53",
];

export type CashflowRange = "daily" | "weekly" | "monthly";
export type CashflowChartType = "area" | "bar" | "line" | "composed";
export type CashflowSeriesFilter = "both" | "income" | "expense" | "net";

interface NormalizedCashflowPoint extends CashflowPoint {
  net: number;
  cumulativeNet: number;
}

function subscribeCompactViewport(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(max-width: 639px)");
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getCompactViewportSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 639px)").matches;
}

function useIsCompactViewport() {
  return useSyncExternalStore(
    subscribeCompactViewport,
    getCompactViewportSnapshot,
    () => false
  );
}

function formatAxisCompact(v: number, privacyMode: boolean): string {
  if (privacyMode) return "•••";
  const sign = v < 0 ? "-" : "";
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return `${sign}${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${m >= 10 ? m.toFixed(0) : m.toFixed(1)}jt`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}rb`;
  return `${sign}${Math.round(abs)}`;
}

export function CashflowBarChart({
  data,
  weeklyData,
  monthlyData,
  yearlyMonthlyData,
  totalIncome,
  totalExpense,
  defaultChartType = "bar",
  defaultRange = "daily",
  onSelectDate,
}: {
  data: CashflowPoint[];
  weeklyData?: CashflowPoint[];
  monthlyData?: CashflowPoint[];
  yearlyMonthlyData?: CashflowPoint[];
  totalIncome?: number;
  totalExpense?: number;
  defaultChartType?: CashflowChartType;
  defaultRange?: CashflowRange;
  onSelectDate?: (dateKey: string) => void;
}) {
  const { formatMoney, privacyMode } = useWorkspace();
  const { palette } = useThemePalette();
  const isCompact = useIsCompactViewport();
  const isEmerald = palette === "emerald";
  const isFresh = palette === "fresh";
  const isModern = isEmerald || isFresh;
  const uid = useId().replace(/:/g, "");

  const incColor = isEmerald ? "#00966B" : isFresh ? "#8BD646" : "#a1fea0";
  const expColor = isEmerald
    ? "#E06D53"
    : isFresh
      ? "#F5A25D"
      : "var(--color-ink-black)";
  const incStroke = isEmerald
    ? "#007A57"
    : isFresh
      ? "#6FB92C"
      : "var(--color-ink-black)";
  const expStroke = isEmerald
    ? "#C4523A"
    : isFresh
      ? "#E3843A"
      : "var(--color-ink-black)";
  const barStroke = isModern ? "transparent" : "var(--color-ink-black)";
  const barStrokeWidth = isModern ? 0 : 1.25;
  const cursorFill = isEmerald ? "#00966B" : isFresh ? "#8BD646" : "#a1fea0";

  const [range, setRange] = useState<CashflowRange>(defaultRange);
  const [monthlySpan, setMonthlySpan] = useState<"6m" | "12m">("6m");
  const [chartType, setChartType] = useState<CashflowChartType>(defaultChartType);
  const [series, setSeries] = useState<CashflowSeriesFilter>("both");

  const hasWeekly = Boolean(weeklyData && weeklyData.length > 0);
  const hasMonthly = Boolean(
    (monthlyData && monthlyData.length > 0) ||
      (yearlyMonthlyData && yearlyMonthlyData.length > 0)
  );
  const hasYearlyMonthly = Boolean(yearlyMonthlyData && yearlyMonthlyData.length > 6);

  const effectiveRange: CashflowRange =
    range === "weekly" && !hasWeekly
      ? "daily"
      : range === "monthly" && !hasMonthly
        ? "daily"
        : range;

  const rawData = useMemo<CashflowPoint[]>(() => {
    if (effectiveRange === "weekly" && weeklyData && weeklyData.length > 0) {
      return weeklyData;
    }
    if (effectiveRange === "monthly") {
      if (monthlySpan === "12m" && yearlyMonthlyData && yearlyMonthlyData.length > 0) {
        return yearlyMonthlyData;
      }
      if (monthlyData && monthlyData.length > 0) {
        return monthlyData;
      }
      if (yearlyMonthlyData && yearlyMonthlyData.length > 0) {
        return yearlyMonthlyData;
      }
    }
    return data;
  }, [effectiveRange, monthlySpan, data, weeklyData, monthlyData, yearlyMonthlyData]);

  const activeData = useMemo<NormalizedCashflowPoint[]>(() => {
    const out: NormalizedCashflowPoint[] = [];
    let running = 0;
    for (const pt of rawData) {
      const net = pt.net ?? pt.income - pt.expense;
      running = pt.cumulativeNet !== undefined ? pt.cumulativeNet : running + net;
      out.push({
        ...pt,
        net,
        cumulativeNet: running,
      });
    }
    return out;
  }, [rawData]);

  const stats = useMemo(() => {
    const sumIncome =
      effectiveRange === "daily" && totalIncome !== undefined
        ? totalIncome
        : activeData.reduce((s, d) => s + d.income, 0);
    const sumExpense =
      effectiveRange === "daily" && totalExpense !== undefined
        ? totalExpense
        : activeData.reduce((s, d) => s + d.expense, 0);
    const net = sumIncome - sumExpense;
    const savingsRate =
      sumIncome > 0 ? Math.round(((sumIncome - sumExpense) / sumIncome) * 100) : null;

    const bucketCount = Math.max(1, activeData.length);
    const avgIncome = sumIncome / bucketCount;
    const avgExpense = sumExpense / bucketCount;
    const avgNet = net / bucketCount;

    let peakIncome: NormalizedCashflowPoint | null = null;
    let peakExpense: NormalizedCashflowPoint | null = null;
    let peakNet: NormalizedCashflowPoint | null = null;

    for (const pt of activeData) {
      if (pt.income > 0 && (!peakIncome || pt.income > peakIncome.income)) {
        peakIncome = pt;
      }
      if (pt.expense > 0 && (!peakExpense || pt.expense > peakExpense.expense)) {
        peakExpense = pt;
      }
      if (
        (pt.income > 0 || pt.expense > 0) &&
        (!peakNet || Math.abs(pt.net) > Math.abs(peakNet.net))
      ) {
        peakNet = pt;
      }
    }

    const hasAnyActivity = activeData.some((d) => d.income > 0 || d.expense > 0);
    const hasIncome = sumIncome > 0;
    const hasExpense = sumExpense > 0;

    return {
      sumIncome,
      sumExpense,
      net,
      savingsRate,
      avgIncome,
      avgExpense,
      avgNet,
      peakIncome,
      peakExpense,
      peakNet,
      hasAnyActivity,
      hasIncome,
      hasExpense,
    };
  }, [activeData, effectiveRange, totalIncome, totalExpense]);

  const unitLabel =
    effectiveRange === "daily"
      ? "hari"
      : effectiveRange === "weekly"
        ? "minggu"
        : "bulan";

  const showDots = activeData.length <= 14;
  const xInterval: number | "preserveStartEnd" =
    effectiveRange === "daily" && activeData.length > 16
      ? isCompact
        ? 4
        : 2
      : effectiveRange === "weekly" && activeData.length > 8
        ? isCompact
          ? 2
          : 1
        : effectiveRange === "monthly" && isCompact && activeData.length > 6
          ? 1
          : 0;

  const incGradId = `ecl-inc-grad-${uid}`;
  const expGradId = `ecl-exp-grad-${uid}`;
  const netGradId = `ecl-net-grad-${uid}`;

  const handleChartClick = (state: { activeLabel?: string | number } | null | undefined) => {
    if (effectiveRange !== "daily" || !onSelectDate || !state?.activeLabel) return;
    const lbl = String(state.activeLabel);
    const found = activeData.find((d) => d.label === lbl);
    if (found) onSelectDate(found.dateKey);
  };

  const renderTooltipContent = ({
    active,
    payload,
    label,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: NormalizedCashflowPoint }>;
    label?: string | number;
  }) => {
    if (!active || !payload?.length) return null;
    const pt = payload[0]?.payload;
    if (!pt) return null;

    const heading =
      pt.fullLabel ??
      (effectiveRange === "monthly"
        ? `BULAN ${label}`
        : effectiveRange === "weekly"
          ? `MINGGU ${label}`
          : `TANGGAL ${label}`);

    return (
      <div
        className={`rounded-[25px] border border-ink-black bg-paper-white px-4 py-3 text-ink-black ${
          isModern ? "shadow-lg" : ""
        }`}
      >
        <p className="font-ui text-xs font-medium opacity-75">
          {heading}
        </p>

        {(series === "both" || series === "income" || series === "net") && (
          <p className="mt-1.5 flex items-center justify-between gap-4 font-ui text-base font-bold">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full border border-ink-black/40"
                style={{ backgroundColor: incColor }}
              />
              Masuk
            </span>
            <span>+{formatMoney(pt.income)}</span>
          </p>
        )}

        {(series === "both" || series === "expense" || series === "net") && (
          <p className="flex items-center justify-between gap-4 font-ui text-base font-bold">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full border border-ink-black/40"
                style={{ backgroundColor: expColor }}
              />
              Keluar
            </span>
            <span>-{formatMoney(pt.expense)}</span>
          </p>
        )}

        <div className="mt-1.5 border-t border-ink-black/25 pt-1.5 space-y-0.5 font-ui text-xs">
          <p className="flex items-center justify-between gap-4">
            <span>Selisih</span>
            <strong>
              {pt.net >= 0 ? "+" : ""}
              {formatMoney(pt.net)}
            </strong>
          </p>
          {(chartType === "composed" || series === "net") && (
            <p className="flex items-center justify-between gap-4 opacity-85">
              <span>Kumulatif</span>
              <span>
                {pt.cumulativeNet >= 0 ? "+" : ""}
                {formatMoney(pt.cumulativeNet)}
              </span>
            </p>
          )}
          {pt.txCount !== undefined && pt.txCount > 0 && (
            <p className="opacity-70">{pt.txCount} transaksi</p>
          )}
          {effectiveRange === "daily" && onSelectDate && (
            <p className="opacity-70">Klik untuk pindah tanggal</p>
          )}
        </div>
      </div>
    );
  };

  const commonGrid = (
    <CartesianGrid
      stroke="var(--color-ink-black)"
      strokeDasharray="3 3"
      strokeOpacity={0.18}
      vertical={false}
    />
  );

  const commonXAxis = (
    <XAxis
      dataKey="label"
      interval={xInterval}
      stroke="var(--color-ink-black)"
      tick={{
        fill: "var(--color-ink-black)",
        fontSize: 10,
        fontFamily: "var(--font-mono-label)",
      }}
      tickLine={false}
    />
  );

  const commonYAxis = (
    <YAxis
      stroke="var(--color-ink-black)"
      tick={{
        fill: "var(--color-ink-black)",
        fontSize: isCompact ? 9 : 10,
        fontFamily: "var(--font-mono-label)",
      }}
      tickLine={false}
      width={isCompact ? 42 : 54}
      tickFormatter={(v: number) => formatAxisCompact(v, privacyMode)}
    />
  );

  const isEmptyForSelection =
    !stats.hasAnyActivity ||
    (series === "income" && !stats.hasIncome) ||
    (series === "expense" && !stats.hasExpense);

  const emptyMessage =
    series === "income"
      ? "Belum ada pemasukan pada periode ini."
      : series === "expense"
        ? "Belum ada pengeluaran pada periode ini."
        : "Belum ada arus kas pada periode ini.";

  const insightAvgLabel =
    series === "income"
      ? `Rata-rata Masuk / ${unitLabel}`
      : series === "net"
        ? `Rata-rata Selisih / ${unitLabel}`
        : `Rata-rata Keluar / ${unitLabel}`;

  const insightAvgValue =
    series === "income"
      ? stats.avgIncome
      : series === "net"
        ? stats.avgNet
        : stats.avgExpense;

  const insightPeak =
    series === "income"
      ? stats.peakIncome
        ? { label: stats.peakIncome.label, amount: stats.peakIncome.income }
        : null
      : series === "net"
        ? stats.peakNet
          ? { label: stats.peakNet.label, amount: stats.peakNet.net }
          : null
        : stats.peakExpense
          ? { label: stats.peakExpense.label, amount: stats.peakExpense.expense }
          : null;

  const rangeOptions: Array<{ id: CashflowRange; label: string }> = [
    { id: "daily", label: "Harian" },
    ...(hasWeekly ? [{ id: "weekly" as const, label: "Mingguan" }] : []),
    ...(hasMonthly ? [{ id: "monthly" as const, label: "Bulanan" }] : []),
  ];

  const chartTypeOptions: Array<{
    id: CashflowChartType;
    label: string;
    icon: typeof Activity;
  }> = [
    { id: "area", label: "Time Series", icon: Activity },
    { id: "bar", label: "Batang", icon: BarChart3 },
    { id: "line", label: "Garis", icon: TrendingUp },
    { id: "composed", label: "Kombinasi", icon: Layers },
  ];

  const seriesOptions: Array<{ id: CashflowSeriesFilter; label: string }> = [
    { id: "both", label: "Keduanya" },
    { id: "income", label: "Pemasukan" },
    { id: "expense", label: "Pengeluaran" },
    { id: "net", label: "Selisih" },
  ];

  return (
    <div className="space-y-4">
      {/* Row 1: Timeframe + Chart Type (single-row horizontal scroll rails on mobile) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:overflow-visible">
          {rangeOptions.length > 1 && (
            <div
              className="inline-flex shrink-0 rounded-[25px] border border-ink-black p-0.5"
              role="group"
              aria-label="Rentang waktu grafik"
            >
              {rangeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  aria-pressed={effectiveRange === opt.id}
                  className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] px-2.5 sm:px-3 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                    effectiveRange === opt.id
                      ? "bg-eclipse-green text-ink-black font-bold"
                      : "bg-transparent text-ink-black hover:bg-ink-black/10"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {effectiveRange === "monthly" && hasYearlyMonthly && (
            <div
              className="inline-flex shrink-0 rounded-[25px] border border-ink-black/60 p-0.5"
              role="group"
              aria-label="Jumlah bulan ditampilkan"
            >
              {(
                [
                  { id: "6m", label: "6 bln" },
                  { id: "12m", label: "12 bln" },
                ] as const
              ).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setMonthlySpan(sp.id)}
                  aria-pressed={monthlySpan === sp.id}
                  className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] px-2.5 py-1 font-ui text-xs font-medium cursor-pointer transition-colors ${
                    monthlySpan === sp.id
                      ? "bg-ink-black text-paper-white font-bold"
                      : "bg-transparent text-ink-black"
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:overflow-visible">
          <div
            className="inline-flex shrink-0 rounded-[25px] border border-ink-black p-0.5 gap-0.5"
            role="group"
            aria-label="Jenis grafik arus kas"
          >
            {chartTypeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = chartType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setChartType(opt.id)}
                  aria-pressed={active}
                  className={`compact-chip-btn shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-[25px] px-2.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? "bg-ink-black text-paper-white font-bold"
                      : "bg-transparent text-ink-black hover:bg-eclipse-green/35"
                  }`}
                >
                  <Icon size={12} strokeWidth={1.75} />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Series Filter (Pemasukan / Pengeluaran / Selisih) + Dynamic Legend */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between border-y border-ink-black/15 py-2">
        <div className="flex overflow-x-auto no-scrollbar sm:overflow-visible">
          <div
            className="inline-flex shrink-0 rounded-[25px] border border-ink-black/70 p-0.5 gap-0.5"
            role="group"
            aria-label="Filter seri pemasukan dan pengeluaran"
          >
            {seriesOptions.map((opt) => {
              const active = series === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSeries(opt.id)}
                  aria-pressed={active}
                  className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] px-2.5 py-1 font-ui text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? "bg-eclipse-green text-ink-black font-bold"
                      : "bg-transparent text-ink-black hover:bg-ink-black/10"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-ui text-xs opacity-80">
          {(series === "both" || series === "income") && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-ink-black/40"
                style={{ backgroundColor: incColor }}
              />
              Pemasukan
            </span>
          )}
          {(series === "both" || series === "expense") && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-ink-black/40"
                style={{ backgroundColor: expColor }}
              />
              Pengeluaran
            </span>
          )}
          {(series === "net" || (chartType === "composed" && series === "both")) && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-0 w-4 border-t-2 border-dashed border-ink-black"
              />
              Kumulatif bersih
            </span>
          )}
          {(series === "income" || series === "expense") && (
            <span className="inline-flex items-center gap-1.5 opacity-75">
              <span
                aria-hidden="true"
                className="inline-block h-0 w-3.5 border-t border-dashed border-ink-black"
              />
              Garis rata-rata
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Dynamic Summary Strip */}
      <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4">
        <div
          className={`rounded-[18px] sm:rounded-[20px] border px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0 ${
            series === "income"
              ? "border-ink-black bg-eclipse-green"
              : "border-ink-black/25 bg-paper-white"
          }`}
        >
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            Total Masuk
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            +{formatMoney(stats.sumIncome)}
          </p>
        </div>

        <div
          className={`rounded-[18px] sm:rounded-[20px] border px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0 ${
            series === "expense"
              ? "border-ink-black bg-ink-black text-paper-white"
              : "border-ink-black/25 bg-paper-white"
          }`}
        >
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            Total Keluar
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            -{formatMoney(stats.sumExpense)}
          </p>
        </div>

        <div
          className={`rounded-[18px] sm:rounded-[20px] border px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0 ${
            series === "net"
              ? "border-ink-black bg-eclipse-green"
              : "border-ink-black/25 bg-paper-white"
          }`}
        >
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            Selisih {stats.savingsRate !== null ? `· ${stats.savingsRate}%` : ""}
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            {stats.net >= 0 ? "+" : ""}
            {formatMoney(stats.net)}
          </p>
        </div>

        <div className="rounded-[18px] sm:rounded-[20px] border border-ink-black/25 bg-paper-white px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            {insightAvgLabel}
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            {series === "net" && insightAvgValue >= 0 ? "+" : ""}
            {formatMoney(Math.round(insightAvgValue))}
          </p>
          {insightPeak && (
            <p className="font-ui text-[10px] opacity-65 truncate">
              Puncak {insightPeak.label}: {formatMoney(insightPeak.amount)}
            </p>
          )}
        </div>
      </div>

      {/* Row 4: Chart Canvas */}
      {isEmptyForSelection ? (
        <div className="flex h-56 sm:h-60 items-center justify-center rounded-[25px] border border-dashed border-ink-black p-6 text-center font-ui text-base">
          {emptyMessage}
        </div>
      ) : (
        <div className="h-56 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === "area" ? (
              <AreaChart
                data={activeData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                onClick={handleChartClick}
              >
                <defs>
                  <linearGradient id={incGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={incColor} stopOpacity={isModern ? 0.52 : 0.78} />
                    <stop offset="95%" stopColor={incColor} stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id={expGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={expColor} stopOpacity={isModern ? 0.45 : 0.22} />
                    <stop offset="95%" stopColor={expColor} stopOpacity={0.03} />
                  </linearGradient>
                  <linearGradient id={netGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={incColor} stopOpacity={isModern ? 0.52 : 0.7} />
                    <stop offset="95%" stopColor={incColor} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                {commonGrid}
                {commonXAxis}
                {commonYAxis}
                <Tooltip
                  cursor={{ stroke: "var(--color-ink-black)", strokeDasharray: "3 3" }}
                  content={renderTooltipContent}
                />

                {(series === "both" || series === "income") && (
                  <Area
                    type="monotone"
                    dataKey="income"
                    name="Pemasukan"
                    fill={`url(#${incGradId})`}
                    stroke={incStroke}
                    strokeWidth={isModern ? 2.25 : 1.75}
                    dot={
                      showDots
                        ? {
                            r: 3.5,
                            fill: incColor,
                            stroke: incStroke,
                            strokeWidth: 1.5,
                          }
                        : false
                    }
                    activeDot={{
                      r: 5.5,
                      fill: incColor,
                      stroke: incStroke,
                      strokeWidth: 2,
                    }}
                  />
                )}

                {(series === "both" || series === "expense") && (
                  <Area
                    type="monotone"
                    dataKey="expense"
                    name="Pengeluaran"
                    fill={`url(#${expGradId})`}
                    stroke={expStroke}
                    strokeWidth={2.25}
                    strokeDasharray={!isModern && series === "both" ? "6 3" : undefined}
                    dot={
                      showDots
                        ? {
                            r: 3,
                            fill: expColor,
                            stroke: "var(--color-paper-white)",
                            strokeWidth: 1.5,
                          }
                        : false
                    }
                    activeDot={{
                      r: 5.5,
                      fill: expColor,
                      stroke: "var(--color-paper-white)",
                      strokeWidth: 2,
                    }}
                  />
                )}

                {series === "income" && stats.avgIncome > 0 && (
                  <ReferenceLine
                    y={stats.avgIncome}
                    stroke="var(--color-ink-black)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                )}

                {series === "expense" && stats.avgExpense > 0 && (
                  <ReferenceLine
                    y={stats.avgExpense}
                    stroke="var(--color-ink-black)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                )}

                {series === "net" && (
                  <>
                    <ReferenceLine
                      y={0}
                      stroke="var(--color-ink-black)"
                      strokeWidth={1.5}
                      strokeOpacity={0.55}
                    />
                    <Area
                      type="monotone"
                      dataKey="cumulativeNet"
                      name="Kumulatif Bersih"
                      fill={`url(#${netGradId})`}
                      stroke={incStroke}
                      strokeWidth={2.25}
                      dot={
                        showDots
                          ? {
                              r: 3.5,
                              fill: incColor,
                              stroke: incStroke,
                              strokeWidth: 1.5,
                            }
                          : false
                      }
                      activeDot={{
                        r: 5.5,
                        fill: incColor,
                        stroke: incStroke,
                        strokeWidth: 2,
                      }}
                    />
                  </>
                )}
              </AreaChart>
            ) : chartType === "line" ? (
              <LineChart
                data={activeData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                onClick={handleChartClick}
              >
                {commonGrid}
                {commonXAxis}
                {commonYAxis}
                <Tooltip
                  cursor={{ stroke: "var(--color-ink-black)", strokeDasharray: "3 3" }}
                  content={renderTooltipContent}
                />

                {(series === "both" || series === "income") && (
                  <Line
                    type="monotone"
                    dataKey="income"
                    name="Pemasukan"
                    stroke={incColor}
                    strokeWidth={3.5}
                    dot={
                      showDots
                        ? {
                            r: 4,
                            fill: incColor,
                            stroke: incStroke,
                            strokeWidth: 1.5,
                          }
                        : false
                    }
                    activeDot={{
                      r: 6,
                      fill: incColor,
                      stroke: incStroke,
                      strokeWidth: 2,
                    }}
                  />
                )}

                {(series === "both" || series === "expense") && (
                  <Line
                    type="monotone"
                    dataKey="expense"
                    name="Pengeluaran"
                    stroke={expColor}
                    strokeWidth={isModern ? 3 : 2.25}
                    strokeDasharray={!isModern && series === "both" ? "6 3" : undefined}
                    dot={
                      showDots
                        ? {
                            r: 3.5,
                            fill: expColor,
                            stroke: "var(--color-paper-white)",
                            strokeWidth: 1.5,
                          }
                        : false
                    }
                    activeDot={{
                      r: 5.5,
                      fill: expColor,
                      stroke: "var(--color-paper-white)",
                      strokeWidth: 2,
                    }}
                  />
                )}

                {series === "income" && stats.avgIncome > 0 && (
                  <ReferenceLine
                    y={stats.avgIncome}
                    stroke="var(--color-ink-black)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                )}

                {series === "expense" && stats.avgExpense > 0 && (
                  <ReferenceLine
                    y={stats.avgExpense}
                    stroke="var(--color-ink-black)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                )}

                {series === "net" && (
                  <>
                    <ReferenceLine
                      y={0}
                      stroke="var(--color-ink-black)"
                      strokeWidth={1.5}
                      strokeOpacity={0.55}
                    />
                    <Line
                      type="monotone"
                      dataKey="net"
                      name="Selisih Periode"
                      stroke={expColor}
                      strokeWidth={1.75}
                      strokeDasharray="4 4"
                      dot={false}
                      activeDot={{
                        r: 4.5,
                        fill: expColor,
                        stroke: "var(--color-paper-white)",
                        strokeWidth: 1.5,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="cumulativeNet"
                      name="Kumulatif Bersih"
                      stroke={incColor}
                      strokeWidth={3.5}
                      dot={
                        showDots
                          ? {
                              r: 4,
                              fill: incColor,
                              stroke: incStroke,
                              strokeWidth: 1.5,
                            }
                          : false
                      }
                      activeDot={{
                        r: 6,
                        fill: incColor,
                        stroke: incStroke,
                        strokeWidth: 2,
                      }}
                    />
                  </>
                )}
              </LineChart>
            ) : chartType === "composed" ? (
              <ComposedChart
                data={activeData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                onClick={handleChartClick}
              >
                {commonGrid}
                {commonXAxis}
                {commonYAxis}
                <Tooltip
                  cursor={{ fill: cursorFill, fillOpacity: 0.16 }}
                  content={renderTooltipContent}
                />

                {series === "both" && (
                  <>
                    <ReferenceLine
                      y={0}
                      stroke="var(--color-ink-black)"
                      strokeOpacity={0.35}
                    />
                    <Bar
                      dataKey="income"
                      name="Pemasukan"
                      fill={incColor}
                      stroke={barStroke}
                      strokeWidth={barStrokeWidth}
                      radius={[7, 7, 0, 0]}
                    />
                    <Bar
                      dataKey="expense"
                      name="Pengeluaran"
                      fill={expColor}
                      stroke={barStroke}
                      strokeWidth={barStrokeWidth}
                      radius={[7, 7, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="cumulativeNet"
                      name="Kumulatif Bersih"
                      stroke="var(--color-ink-black)"
                      strokeWidth={2.25}
                      strokeDasharray="5 3"
                      dot={
                        showDots
                          ? {
                              r: 3.5,
                              fill: incColor,
                              stroke: "var(--color-ink-black)",
                              strokeWidth: 1.5,
                            }
                          : false
                      }
                      activeDot={{
                        r: 5.5,
                        fill: incColor,
                        stroke: "var(--color-ink-black)",
                        strokeWidth: 2,
                      }}
                    />
                  </>
                )}

                {series === "income" && (
                  <>
                    <Bar
                      dataKey="income"
                      name="Pemasukan"
                      fill={incColor}
                      stroke={barStroke}
                      strokeWidth={barStrokeWidth}
                      radius={[8, 8, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="income"
                      name="Tren Pemasukan"
                      stroke={incStroke}
                      strokeWidth={2}
                      dot={showDots ? { r: 3, fill: incStroke } : false}
                    />
                    {stats.avgIncome > 0 && (
                      <ReferenceLine
                        y={stats.avgIncome}
                        stroke="var(--color-ink-black)"
                        strokeDasharray="4 4"
                        strokeOpacity={0.55}
                      />
                    )}
                  </>
                )}

                {series === "expense" && (
                  <>
                    <Bar
                      dataKey="expense"
                      name="Pengeluaran"
                      fill={expColor}
                      stroke={barStroke}
                      strokeWidth={barStrokeWidth}
                      radius={[8, 8, 0, 0]}
                    />
                    <Line
                      type="monotone"
                      dataKey="expense"
                      name="Tren Pengeluaran"
                      stroke={isModern ? "var(--color-ink-black)" : incColor}
                      strokeWidth={2.5}
                      dot={
                        showDots
                          ? {
                              r: 3.5,
                              fill: expColor,
                              stroke: "var(--color-ink-black)",
                              strokeWidth: 1.5,
                            }
                          : false
                      }
                    />
                    {stats.avgExpense > 0 && (
                      <ReferenceLine
                        y={stats.avgExpense}
                        stroke="var(--color-ink-black)"
                        strokeDasharray="4 4"
                        strokeOpacity={0.55}
                      />
                    )}
                  </>
                )}

                {series === "net" && (
                  <>
                    <ReferenceLine
                      y={0}
                      stroke="var(--color-ink-black)"
                      strokeWidth={1.5}
                      strokeOpacity={0.55}
                    />
                    <Bar dataKey="net" name="Selisih Periode" radius={[6, 6, 0, 0]}>
                      {activeData.map((entry) => (
                        <Cell
                          key={entry.dateKey}
                          fill={entry.net >= 0 ? incColor : expColor}
                          stroke={barStroke}
                          strokeWidth={barStrokeWidth}
                        />
                      ))}
                    </Bar>
                    <Line
                      type="monotone"
                      dataKey="cumulativeNet"
                      name="Kumulatif Bersih"
                      stroke="var(--color-ink-black)"
                      strokeWidth={2.25}
                      strokeDasharray="5 3"
                      dot={
                        showDots
                          ? {
                              r: 3.5,
                              fill: incColor,
                              stroke: "var(--color-ink-black)",
                              strokeWidth: 1.5,
                            }
                          : false
                      }
                      activeDot={{
                        r: 5.5,
                        fill: incColor,
                        stroke: "var(--color-ink-black)",
                        strokeWidth: 2,
                      }}
                    />
                  </>
                )}
              </ComposedChart>
            ) : (
              <BarChart
                data={activeData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                onClick={handleChartClick}
              >
                {commonGrid}
                {commonXAxis}
                {commonYAxis}
                <Tooltip
                  cursor={{ fill: cursorFill, fillOpacity: 0.18 }}
                  content={renderTooltipContent}
                />

                {(series === "both" || series === "income") && (
                  <Bar
                    dataKey="income"
                    name="Pemasukan"
                    fill={incColor}
                    stroke={barStroke}
                    strokeWidth={barStrokeWidth}
                    radius={[8, 8, 0, 0]}
                  />
                )}

                {(series === "both" || series === "expense") && (
                  <Bar
                    dataKey="expense"
                    name="Pengeluaran"
                    fill={expColor}
                    stroke={barStroke}
                    strokeWidth={barStrokeWidth}
                    radius={[8, 8, 0, 0]}
                  />
                )}

                {series === "income" && stats.avgIncome > 0 && (
                  <ReferenceLine
                    y={stats.avgIncome}
                    stroke="var(--color-ink-black)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                )}

                {series === "expense" && stats.avgExpense > 0 && (
                  <ReferenceLine
                    y={stats.avgExpense}
                    stroke="var(--color-ink-black)"
                    strokeDasharray="4 4"
                    strokeOpacity={0.55}
                  />
                )}

                {series === "net" && (
                  <>
                    <ReferenceLine
                      y={0}
                      stroke="var(--color-ink-black)"
                      strokeWidth={1.5}
                      strokeOpacity={0.55}
                    />
                    <Bar dataKey="net" name="Selisih Bersih" radius={[6, 6, 0, 0]}>
                      {activeData.map((entry) => (
                        <Cell
                          key={entry.dateKey}
                          fill={entry.net >= 0 ? incColor : expColor}
                          stroke={barStroke}
                          strokeWidth={barStrokeWidth}
                        />
                      ))}
                    </Bar>
                  </>
                )}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function CategoryBreakdownPanel({
  title,
  emptyText,
  data,
  totalAmount,
  flowType,
  chartStyle = "donut",
}: {
  title: string;
  emptyText: string;
  data: CategorySpendSummary[];
  totalAmount: number;
  flowType: "expense" | "income";
  chartStyle?: "donut" | "bar";
}) {
  const router = useRouter();
  const { formatMoney, privacyMode } = useWorkspace();
  const { palette } = useThemePalette();
  const isCompact = useIsCompactViewport();
  const isEmerald = palette === "emerald";
  const isFresh = palette === "fresh";
  const isModern = isEmerald || isFresh;
  const uid = useId().replace(/:/g, "");
  const topItems = data.slice(0, 6);

  const diagId = `ecl-diag-${uid}`;
  const dotsId = `ecl-dots-${uid}`;
  const horizId = `ecl-horiz-${uid}`;

  const fills = isEmerald
    ? flowType === "income"
      ? EMERALD_INCOME_PALETTE
      : EMERALD_EXPENSE_PALETTE
    : isFresh
      ? flowType === "income"
        ? FRESH_INCOME_PALETTE
        : FRESH_EXPENSE_PALETTE
      : flowType === "income"
        ? [
            "#a1fea0",
            `url(#${dotsId})`,
            "var(--color-ink-black)",
            `url(#${diagId})`,
            `url(#${horizId})`,
            "var(--color-paper-white)",
          ]
        : [
            "var(--color-ink-black)",
            "#a1fea0",
            `url(#${diagId})`,
            `url(#${dotsId})`,
            `url(#${horizId})`,
            "var(--color-paper-white)",
          ];

  const handleDrillDown = (item: CategorySpendSummary) => {
    if (
      item.categoryId &&
      item.categoryId !== "uncategorized" &&
      item.categoryId !== "uncategorized-income"
    ) {
      router.push(`/transactions?categoryId=${item.categoryId}&type=${flowType}`);
    } else {
      router.push(`/transactions?type=${flowType}`);
    }
  };

  const horizontalBarData = data.map((item) => ({
    ...item,
    shortName: item.name.length > 14 ? `${item.name.slice(0, 14)}…` : item.name,
  }));
  const barChartHeight = Math.max(224, horizontalBarData.length * 40);

  return (
    <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-ui text-xs opacity-65">
            {flowType === "income" ? "Sumber masuk" : "Pos keluar"} · {data.length} kategori
          </p>
          <h3 className="mt-0.5 font-display text-lg sm:text-xl font-bold tracking-tight">{title}</h3>
        </div>
        <span
          className={`rounded-[25px] border border-ink-black px-3 py-1 font-ui text-sm sm:text-base font-bold shrink-0 ${
            flowType === "income"
              ? "bg-eclipse-green text-ink-black"
              : "bg-ink-black text-paper-white"
          }`}
        >
          {flowType === "income" ? "+" : "-"}
          {formatMoney(totalAmount)}
        </span>
      </div>

      {topItems.length === 0 ? (
        <div className="flex h-44 items-center justify-center rounded-[25px] border border-dashed border-ink-black p-5 text-center font-ui text-base">
          {emptyText}
        </div>
      ) : chartStyle === "bar" ? (
        <div className="w-full" style={{ height: barChartHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={horizontalBarData}
              layout="vertical"
              margin={{ top: 4, right: isCompact ? 44 : 56, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                stroke="var(--color-ink-black)"
                strokeDasharray="3 3"
                strokeOpacity={0.18}
                horizontal={false}
              />
              <XAxis
                type="number"
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 9 : 10,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                tickFormatter={(v: number) => formatAxisCompact(v, privacyMode)}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 10 : 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                width={isCompact ? 84 : 108}
              />
              <Tooltip
                cursor={{ fill: "#a1fea0", fillOpacity: 0.22 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0]?.payload as CategorySpendSummary;
                  return (
                    <div className="rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 text-ink-black">
                      <p className="font-ui text-xs font-medium opacity-75">
                        {item.name} ({item.percentage}%)
                      </p>
                      <p className="mt-0.5 font-ui text-base font-bold">
                        {formatMoney(item.amount)}
                      </p>
                      <p className="font-ui text-[11px] opacity-70">
                        {item.txCount} transaksi · klik batang untuk detail
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="amount"
                radius={[0, 8, 8, 0]}
                onClick={(_entry, index) => {
                  const item = data[index];
                  if (item) handleDrillDown(item);
                }}
                className="cursor-pointer"
              >
                {horizontalBarData.map((entry, idx) => (
                  <Cell
                    key={entry.categoryId}
                    fill={
                      isModern
                        ? fills[idx % fills.length]
                        : flowType === "income"
                          ? idx === 0
                            ? "#a1fea0"
                            : idx === 1
                              ? "var(--color-ink-black)"
                              : "#a1fea0"
                          : idx === 0
                            ? "var(--color-ink-black)"
                            : "#a1fea0"
                    }
                    stroke={isModern ? "transparent" : "var(--color-ink-black)"}
                    strokeWidth={isModern ? 0 : 1.25}
                  />
                ))}
                <LabelList
                  dataKey="amount"
                  position="right"
                  formatter={(v) => formatAxisCompact(Number(v ?? 0), privacyMode)}
                  style={{
                    fill: "var(--color-ink-black)",
                    fontSize: 10,
                    fontFamily: "var(--font-mono-label)",
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
          <div className="sm:col-span-5 h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <defs>
                  <pattern
                    id={diagId}
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="8" height="8" fill="var(--color-paper-white)" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="8"
                      stroke="var(--color-ink-black)"
                      strokeWidth="2.5"
                    />
                  </pattern>
                  <pattern
                    id={dotsId}
                    width="8"
                    height="8"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="8" height="8" fill="#a1fea0" />
                    <circle cx="4" cy="4" r="1.6" fill="#000000" />
                  </pattern>
                  <pattern
                    id={horizId}
                    width="8"
                    height="6"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="8" height="6" fill="var(--color-paper-white)" />
                    <line
                      x1="0"
                      y1="3"
                      x2="8"
                      y2="3"
                      stroke="var(--color-ink-black)"
                      strokeWidth="1.5"
                    />
                  </pattern>
                </defs>
                <Pie
                  data={topItems}
                  dataKey="amount"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={40}
                  outerRadius={72}
                  stroke={isModern ? "var(--color-paper-white)" : "var(--color-ink-black)"}
                  strokeWidth={isModern ? 2 : 1.5}
                  onClick={(_entry, index) => {
                    const item = topItems[index];
                    if (item) handleDrillDown(item);
                  }}
                  className="cursor-pointer outline-none"
                >
                  {topItems.map((entry, idx) => (
                    <Cell
                      key={entry.categoryId}
                      fill={fills[idx % fills.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0]?.payload as CategorySpendSummary;
                    return (
                      <div className="rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 text-ink-black">
                        <p className="font-ui text-xs font-medium opacity-75">
                          {item.name} ({item.percentage}%)
                        </p>
                        <p className="mt-0.5 font-ui text-base font-bold">
                          {formatMoney(item.amount)}
                        </p>
                        <p className="font-ui text-[11px] opacity-70">
                          {item.txCount} transaksi · klik detail
                        </p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="sm:col-span-7 space-y-2">
            {topItems.map((item, idx) => (
              <li key={item.categoryId}>
                <button
                  type="button"
                  onClick={() => handleDrillDown(item)}
                  className="compact-chip-btn w-full rounded-[20px] border border-transparent px-2.5 sm:px-3 py-1.5 text-left hover:border-ink-black hover:bg-eclipse-green/30 transition-colors cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-ink-black/40"
                        style={{
                          backgroundColor: isModern
                            ? fills[idx % fills.length]
                            : idx === 0
                              ? flowType === "income"
                                ? "#a1fea0"
                                : "var(--color-ink-black)"
                              : idx === 1
                                ? flowType === "income"
                                  ? "var(--color-ink-black)"
                                  : "#a1fea0"
                                : "var(--color-paper-white)",
                        }}
                      />
                      <span className="font-ui text-sm sm:text-base font-bold truncate">
                        {item.name}
                      </span>
                      <span className="font-mono-label text-[9px] sm:text-[10px] opacity-70 shrink-0">
                        {item.txCount}x
                      </span>
                    </span>
                    <span className="font-mono-label text-[10px] sm:text-[11px] shrink-0">
                      <strong>{item.percentage}%</strong> · {formatMoney(item.amount)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[25px] border border-ink-black/25 bg-paper-white">
                    <div
                      className={
                        isModern
                          ? "h-full rounded-[25px]"
                          : flowType === "income"
                            ? "h-full bg-eclipse-green border-r border-ink-black"
                            : idx === 0
                              ? "h-full bg-ink-black"
                              : "h-full bg-eclipse-green border-r border-ink-black"
                      }
                      style={{
                        width: `${Math.max(4, item.percentage)}%`,
                        ...(isModern
                          ? { backgroundColor: fills[idx % fills.length] }
                          : {}),
                      }}
                    />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function IncomeExpenseBreakdownChart({
  expenseData,
  incomeData,
  totalExpense,
  totalIncome,
  defaultMode = "both",
  defaultChartStyle = "donut",
}: {
  expenseData: CategorySpendSummary[];
  incomeData: CategorySpendSummary[];
  totalExpense: number;
  totalIncome: number;
  defaultMode?: "both" | "expense" | "income";
  defaultChartStyle?: "donut" | "bar";
}) {
  const [mode, setMode] = useState<"both" | "expense" | "income">(defaultMode);
  const [chartStyle, setChartStyle] = useState<"donut" | "bar">(defaultChartStyle);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-ui text-xs opacity-65">
          Klik kategori untuk lihat transaksi
        </p>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:overflow-visible sm:justify-end">
          <div
            className="inline-flex shrink-0 rounded-[25px] border border-ink-black p-0.5"
            role="group"
            aria-label="Jenis grafik kategori"
          >
            <button
              type="button"
              onClick={() => setChartStyle("donut")}
              aria-pressed={chartStyle === "donut"}
              className={`compact-chip-btn shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-[25px] px-2.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                chartStyle === "donut"
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <PieChartIcon size={11} strokeWidth={1.75} />
              Donut
            </button>
            <button
              type="button"
              onClick={() => setChartStyle("bar")}
              aria-pressed={chartStyle === "bar"}
              className={`compact-chip-btn shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-[25px] px-2.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                chartStyle === "bar"
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <BarChart3 size={11} strokeWidth={1.75} />
              Batang
            </button>
          </div>

          <div
            className="inline-flex shrink-0 rounded-[25px] border border-ink-black p-0.5"
            role="group"
            aria-label="Filter tampilan kategori"
          >
            {(
              [
                { id: "both", label: "Keduanya" },
                { id: "expense", label: "Keluar" },
                { id: "income", label: "Masuk" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                aria-pressed={mode === t.id}
                className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] px-2.5 sm:px-3 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                  mode === t.id
                    ? "bg-eclipse-green text-ink-black font-bold"
                    : "bg-transparent text-ink-black"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-4 ${
          mode === "both" ? "xl:grid-cols-2" : ""
        }`}
      >
        {(mode === "both" || mode === "expense") && (
          <CategoryBreakdownPanel
            title="Pengeluaran Apa Saja"
            emptyText="Belum ada pengeluaran pada periode ini."
            data={expenseData}
            totalAmount={totalExpense}
            flowType="expense"
            chartStyle={chartStyle}
          />
        )}
        {(mode === "both" || mode === "income") && (
          <CategoryBreakdownPanel
            title="Pemasukan Apa Saja"
            emptyText="Belum ada pemasukan pada periode ini."
            data={incomeData}
            totalAmount={totalIncome}
            flowType="income"
            chartStyle={chartStyle}
          />
        )}
      </div>
    </div>
  );
}

export function CategoryDonutChart({
  data,
  flowType = "expense",
}: {
  data: CategorySpendSummary[];
  flowType?: "expense" | "income";
}) {
  const total = data.reduce((s, item) => s + item.amount, 0);
  return (
    <CategoryBreakdownPanel
      title={flowType === "income" ? "Pemasukan Apa Saja" : "Pengeluaran Apa Saja"}
      emptyText={
        flowType === "income"
          ? "Belum ada pemasukan bulan ini."
          : "Belum ada pengeluaran bulan ini."
      }
      data={data}
      totalAmount={total}
      flowType={flowType}
    />
  );
}

interface ExpenseCategoryBarRow extends CategorySpendSummary {
  shortName: string;
  budgetLimit: number;
  budgetUsagePct: number | null;
}

export function ExpenseByCategoryBarChart({
  data,
  allExpenseCategories = [],
  budgets = [],
  totalExpense,
  defaultOrientation = "vertical",
  defaultCompareBudget = false,
}: {
  data: CategorySpendSummary[];
  allExpenseCategories?: Category[];
  budgets?: MonthlyBudget[];
  totalExpense?: number;
  defaultOrientation?: "vertical" | "horizontal";
  defaultCompareBudget?: boolean;
}) {
  const router = useRouter();
  const { formatMoney, privacyMode } = useWorkspace();
  const { palette } = useThemePalette();
  const isCompact = useIsCompactViewport();
  const isEmerald = palette === "emerald";
  const isFresh = palette === "fresh";
  const isModern = isEmerald || isFresh;

  const [orientation, setOrientation] = useState<"vertical" | "horizontal">(
    defaultOrientation
  );
  const [groupFilter, setGroupFilter] = useState<"all" | BudgetGroup>("all");
  const [includeZero, setIncludeZero] = useState(false);
  const [compareBudget, setCompareBudget] = useState(
    defaultCompareBudget && budgets.length > 0
  );

  const budgetMap = useMemo(
    () => new Map(budgets.map((b) => [b.category_id, b.limit_amount])),
    [budgets]
  );

  const hasBudgets = budgets.length > 0;
  const effectiveCompareBudget = compareBudget && hasBudgets;

  const computedTotalExpense = useMemo(
    () =>
      totalExpense !== undefined
        ? totalExpense
        : data.reduce((sum, item) => sum + item.amount, 0),
    [data, totalExpense]
  );

  const mergedRows = useMemo<ExpenseCategoryBarRow[]>(() => {
    const byId = new Map<string, CategorySpendSummary>(
      data.map((item) => [item.categoryId, item])
    );

    const list: CategorySpendSummary[] = [...data];
    if (includeZero && allExpenseCategories.length > 0) {
      for (const cat of allExpenseCategories) {
        if (cat.type !== "expense") continue;
        if (!byId.has(cat.id)) {
          list.push({
            categoryId: cat.id,
            name: cat.name,
            budgetGroup: cat.budget_group ?? "wants",
            amount: 0,
            percentage: 0,
            txCount: 0,
          });
        }
      }
    }

    const filtered =
      groupFilter === "all"
        ? list
        : list.filter((item) => item.budgetGroup === groupFilter);

    filtered.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

    return filtered.map((item) => {
      const budgetLimit = budgetMap.get(item.categoryId) ?? 0;
      const budgetUsagePct =
        budgetLimit > 0 ? Math.round((item.amount / budgetLimit) * 100) : null;
      return {
        ...item,
        shortName:
          item.name.length > (isCompact ? 10 : 13)
            ? `${item.name.slice(0, isCompact ? 9 : 12)}…`
            : item.name,
        budgetLimit,
        budgetUsagePct,
      };
    });
  }, [data, allExpenseCategories, includeZero, groupFilter, budgetMap, isCompact]);

  const unusedCategoryCount = useMemo(() => {
    const usedIds = new Set(data.map((d) => d.categoryId));
    return allExpenseCategories.filter(
      (c) => c.type === "expense" && !usedIds.has(c.id)
    ).length;
  }, [data, allExpenseCategories]);

  const stats = useMemo(() => {
    const filteredTotal = mergedRows.reduce((s, r) => s + r.amount, 0);
    const activeCount = mergedRows.filter((r) => r.amount > 0).length;
    const avgPerCategory = activeCount > 0 ? Math.round(filteredTotal / activeCount) : 0;
    const topCategory = mergedRows[0] && mergedRows[0].amount > 0 ? mergedRows[0] : null;
    const overBudgetCount = mergedRows.filter(
      (r) => r.budgetLimit > 0 && r.amount > r.budgetLimit
    ).length;

    return {
      filteredTotal,
      activeCount,
      avgPerCategory,
      topCategory,
      overBudgetCount,
    };
  }, [mergedRows]);

  const handleDrillDown = (item: ExpenseCategoryBarRow) => {
    if (
      item.categoryId &&
      item.categoryId !== "uncategorized" &&
      item.categoryId !== "uncategorized-income"
    ) {
      router.push(`/transactions?categoryId=${item.categoryId}&type=expense`);
    } else {
      router.push("/transactions?type=expense");
    }
  };

  const getBarFill = (row: ExpenseCategoryBarRow, idx: number) => {
    if (row.amount <= 0) return "transparent";
    if (isEmerald) {
      return EMERALD_EXPENSE_PALETTE[idx % EMERALD_EXPENSE_PALETTE.length];
    }
    if (isFresh) {
      return FRESH_EXPENSE_PALETTE[idx % FRESH_EXPENSE_PALETTE.length];
    }
    return idx === 0 ? "var(--color-ink-black)" : "#a1fea0";
  };

  const budgetBarFill = isEmerald
    ? "#A7E3D1"
    : isFresh
      ? "#BCE68C"
      : "var(--color-paper-white)";
  const barStroke = isModern ? "transparent" : "var(--color-ink-black)";
  const barStrokeWidth = isModern ? 0 : 1.25;
  const cursorFill = isEmerald ? "#00966B" : isFresh ? "#F5A25D" : "#a1fea0";
  const horizontalHeight = Math.max(240, mergedRows.length * (isCompact ? 40 : 44));
  const needsAngledLabels = mergedRows.length > (isCompact ? 3 : 5);
  const showVerticalValueLabels = !isCompact || mergedRows.length <= 6;

  const renderTooltip = ({
    active,
    payload,
  }: {
    active?: boolean;
    payload?: ReadonlyArray<{ payload?: ExpenseCategoryBarRow }>;
  }) => {
    if (!active || !payload?.length) return null;
    const item = payload[0]?.payload;
    if (!item) return null;

    return (
      <div
        className={`rounded-[25px] border border-ink-black bg-paper-white px-4 py-3 text-ink-black ${
          isModern ? "shadow-lg" : ""
        }`}
      >
        <p className="font-ui text-xs font-medium opacity-75">
          {item.name} · {BUDGET_GROUP_LABELS[item.budgetGroup]}
        </p>
        <p className="mt-1 font-ui text-lg font-bold leading-tight">
          {formatMoney(item.amount)}
        </p>
        <div className="mt-1.5 border-t border-ink-black/20 pt-1.5 space-y-0.5 font-ui text-xs">
          <p>
            Porsi: <strong>{item.percentage}%</strong> dari{" "}
            {formatMoney(computedTotalExpense)}
          </p>
          <p>{item.txCount} transaksi</p>
          {item.budgetLimit > 0 && (
            <p>
              Budget: <strong>{formatMoney(item.budgetLimit)}</strong> (
              {item.budgetUsagePct}%)
            </p>
          )}
          <p className="opacity-70">Klik batang untuk lihat transaksi</p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Row 1: Controls (Group Filter + Orientation + Toggles) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2.5">
        <div className="flex overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:overflow-visible">
          <div
            className="inline-flex shrink-0 rounded-[25px] border border-ink-black p-0.5 gap-0.5"
            role="group"
            aria-label="Filter kelompok kategori pengeluaran"
          >
            {(
              [
                { id: "all", label: "Semua" },
                { id: "needs", label: "Needs" },
                { id: "wants", label: "Wants" },
                { id: "savings", label: "Savings" },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                aria-pressed={groupFilter === g.id}
                className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] px-2.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                  groupFilter === g.id
                    ? "bg-eclipse-green text-ink-black font-bold"
                    : "bg-transparent text-ink-black hover:bg-ink-black/10"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:overflow-visible sm:flex-wrap sm:justify-end">
          {unusedCategoryCount > 0 && (
            <button
              type="button"
              onClick={() => setIncludeZero((prev) => !prev)}
              aria-pressed={includeZero}
              className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] border border-ink-black px-3 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                includeZero
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
              }`}
            >
              {includeZero ? "Sembunyikan Rp 0" : `+ Rp 0 (${unusedCategoryCount})`}
            </button>
          )}

          {hasBudgets && (
            <button
              type="button"
              onClick={() => setCompareBudget((prev) => !prev)}
              aria-pressed={effectiveCompareBudget}
              className={`compact-chip-btn shrink-0 whitespace-nowrap rounded-[25px] border border-ink-black px-3 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                effectiveCompareBudget
                  ? "bg-eclipse-green text-ink-black font-bold"
                  : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
              }`}
            >
              vs Budget
            </button>
          )}

          <div
            className="inline-flex shrink-0 rounded-[25px] border border-ink-black p-0.5"
            role="group"
            aria-label="Orientasi diagram batang"
          >
            <button
              type="button"
              onClick={() => setOrientation("vertical")}
              aria-pressed={orientation === "vertical"}
              className={`compact-chip-btn shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-[25px] px-2.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                orientation === "vertical"
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <BarChart3 size={11} strokeWidth={1.75} />
              Vertikal
            </button>
            <button
              type="button"
              onClick={() => setOrientation("horizontal")}
              aria-pressed={orientation === "horizontal"}
              className={`compact-chip-btn shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-[25px] px-2.5 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                orientation === "horizontal"
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <AlignLeft size={11} strokeWidth={1.75} />
              Horizontal
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Compact Summary Strip */}
      <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4">
        <div className="rounded-[18px] sm:rounded-[20px] border border-ink-black/25 bg-paper-white px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            Total Pengeluaran
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            -{formatMoney(stats.filteredTotal)}
          </p>
        </div>

        <div className="rounded-[18px] sm:rounded-[20px] border border-ink-black bg-eclipse-green px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
          <p className="font-ui text-[11px] font-medium opacity-80 truncate">
            Kategori Terbesar
          </p>
          <p className="mt-0.5 font-ui text-sm sm:text-lg font-bold leading-tight truncate">
            {stats.topCategory
              ? `${stats.topCategory.name} (${stats.topCategory.percentage}%)`
              : "Belum ada"}
          </p>
          {stats.topCategory && (
            <p className="font-ui text-[11px] opacity-80 truncate">
              {formatMoney(stats.topCategory.amount)}
            </p>
          )}
        </div>

        <div className="rounded-[18px] sm:rounded-[20px] border border-ink-black/25 bg-paper-white px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            Rata-rata / Kategori
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            {formatMoney(stats.avgPerCategory)}
          </p>
        </div>

        <div className="rounded-[18px] sm:rounded-[20px] border border-ink-black/25 bg-paper-white px-2.5 sm:px-3.5 py-2 sm:py-2.5 min-w-0">
          <p className="font-ui text-[11px] font-medium opacity-75 truncate">
            Kategori Terpakai
          </p>
          <p className="mt-0.5 font-ui text-[clamp(0.85rem,3.4vw,1.25rem)] font-bold leading-tight whitespace-nowrap truncate">
            {stats.activeCount} kategori
          </p>
          {stats.overBudgetCount > 0 && (
            <p className="font-ui text-[11px] opacity-75 truncate">
              {stats.overBudgetCount} melewati budget
            </p>
          )}
        </div>
      </div>

      {/* Row 3: Bar Chart Canvas */}
      {mergedRows.length === 0 ? (
        <div className="flex h-56 items-center justify-center rounded-[25px] border border-dashed border-ink-black p-6 text-center font-ui text-base">
          Belum ada pengeluaran kategori pada filter ini.
        </div>
      ) : orientation === "vertical" ? (
        <div className="h-64 sm:h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={mergedRows}
              margin={{
                top: showVerticalValueLabels ? 22 : 10,
                right: isCompact ? 4 : 12,
                left: isCompact ? -6 : 0,
                bottom: needsAngledLabels ? 38 : 8,
              }}
            >
              <CartesianGrid
                stroke="var(--color-ink-black)"
                strokeDasharray="3 3"
                strokeOpacity={0.18}
                vertical={false}
              />
              <XAxis
                dataKey="shortName"
                interval={0}
                angle={needsAngledLabels ? -32 : 0}
                textAnchor={needsAngledLabels ? "end" : "middle"}
                height={needsAngledLabels ? 58 : 30}
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 9 : 10,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
              />
              <YAxis
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 9 : 10,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                width={isCompact ? 42 : 54}
                tickFormatter={(v: number) => formatAxisCompact(v, privacyMode)}
              />
              <Tooltip
                cursor={{ fill: cursorFill, fillOpacity: 0.16 }}
                content={renderTooltip}
              />
              {stats.avgPerCategory > 0 && (
                <ReferenceLine
                  y={stats.avgPerCategory}
                  stroke="var(--color-ink-black)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.5}
                />
              )}
              <Bar
                dataKey="amount"
                name="Pengeluaran"
                radius={[8, 8, 0, 0]}
                maxBarSize={56}
                onClick={(_entry, index) => {
                  const row = mergedRows[index];
                  if (row) handleDrillDown(row);
                }}
                className="cursor-pointer"
              >
                {mergedRows.map((entry, idx) => (
                  <Cell
                    key={entry.categoryId}
                    fill={getBarFill(entry, idx)}
                    stroke={entry.amount > 0 ? barStroke : "var(--color-ink-black)"}
                    strokeWidth={entry.amount > 0 ? barStrokeWidth : 1}
                    strokeDasharray={entry.amount > 0 ? undefined : "3 3"}
                  />
                ))}
                {showVerticalValueLabels && (
                  <LabelList
                    dataKey="amount"
                    position="top"
                    formatter={(v) => {
                      const num = Number(v ?? 0);
                      return num > 0 ? formatAxisCompact(num, privacyMode) : "";
                    }}
                    style={{
                      fill: "var(--color-ink-black)",
                      fontSize: isCompact ? 9 : 10,
                      fontFamily: "var(--font-mono-label)",
                    }}
                  />
                )}
              </Bar>
              {effectiveCompareBudget && (
                <Bar
                  dataKey="budgetLimit"
                  name="Batas Budget"
                  fill={budgetBarFill}
                  stroke="var(--color-ink-black)"
                  strokeWidth={1.25}
                  strokeDasharray="4 2"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={42}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="w-full" style={{ height: horizontalHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={mergedRows}
              layout="vertical"
              margin={{ top: 6, right: isCompact ? 46 : 64, left: 0, bottom: 4 }}
            >
              <CartesianGrid
                stroke="var(--color-ink-black)"
                strokeDasharray="3 3"
                strokeOpacity={0.18}
                horizontal={false}
              />
              <XAxis
                type="number"
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 9 : 10,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                tickFormatter={(v: number) => formatAxisCompact(v, privacyMode)}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 10 : 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                width={isCompact ? 84 : 112}
              />
              <Tooltip
                cursor={{ fill: cursorFill, fillOpacity: 0.16 }}
                content={renderTooltip}
              />
              {stats.avgPerCategory > 0 && (
                <ReferenceLine
                  x={stats.avgPerCategory}
                  stroke="var(--color-ink-black)"
                  strokeDasharray="4 4"
                  strokeOpacity={0.5}
                />
              )}
              <Bar
                dataKey="amount"
                name="Pengeluaran"
                radius={[0, 8, 8, 0]}
                onClick={(_entry, index) => {
                  const row = mergedRows[index];
                  if (row) handleDrillDown(row);
                }}
                className="cursor-pointer"
              >
                {mergedRows.map((entry, idx) => (
                  <Cell
                    key={entry.categoryId}
                    fill={getBarFill(entry, idx)}
                    stroke={entry.amount > 0 ? barStroke : "var(--color-ink-black)"}
                    strokeWidth={entry.amount > 0 ? barStrokeWidth : 1}
                    strokeDasharray={entry.amount > 0 ? undefined : "3 3"}
                  />
                ))}
                <LabelList
                  dataKey="amount"
                  position="right"
                  formatter={(v) => {
                    const num = Number(v ?? 0);
                    return num > 0 ? formatAxisCompact(num, privacyMode) : "Rp 0";
                  }}
                  style={{
                    fill: "var(--color-ink-black)",
                    fontSize: 10,
                    fontFamily: "var(--font-mono-label)",
                  }}
                />
              </Bar>
              {effectiveCompareBudget && (
                <Bar
                  dataKey="budgetLimit"
                  name="Batas Budget"
                  fill={budgetBarFill}
                  stroke="var(--color-ink-black)"
                  strokeWidth={1.25}
                  strokeDasharray="4 2"
                  radius={[0, 8, 8, 0]}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Row 4: Legend & Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-black/15 pt-2.5 font-ui text-xs opacity-75">
        <div className="flex flex-wrap items-center gap-3.5">
          {stats.avgPerCategory > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-0 w-3.5 border-t border-dashed border-ink-black"
              />
              Rata-rata ({formatMoney(stats.avgPerCategory)})
            </span>
          )}
          {effectiveCompareBudget && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-sm border border-dashed border-ink-black"
                style={{ backgroundColor: budgetBarFill }}
              />
              Batas Budget
            </span>
          )}
        </div>
        <span>Klik batang untuk lihat transaksi</span>
      </div>
    </div>
  );
}

export function InvestmentPortfolioCharts({
  investments,
}: {
  investments: Investment[];
}) {
  const { formatMoney, privacyMode } = useWorkspace();
  const { palette } = useThemePalette();
  const isCompact = useIsCompactViewport();
  const isEmerald = palette === "emerald";
  const isFresh = palette === "fresh";
  const isModern = isEmerald || isFresh;
  const uid = useId().replace(/:/g, "");
  const invDiagId = `inv-diag-${uid}`;

  if (investments.length === 0) {
    return null;
  }

  const byTypeMap = new Map<string, number>();
  for (const inv of investments) {
    const label = ASSET_TYPE_LABELS[inv.asset_type];
    byTypeMap.set(label, (byTypeMap.get(label) ?? 0) + inv.current_value);
  }
  const pieData = Array.from(byTypeMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const barData = investments.map((inv) => ({
    name: inv.name.length > 14 ? `${inv.name.slice(0, 14)}…` : inv.name,
    modal: inv.cost_basis,
    nilai: inv.current_value,
  }));

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <section className="lg:col-span-5 rounded-[25px] border border-ink-black bg-paper-white p-5">
        <p className="font-ui text-xs opacity-65">
          Distribusi kelas aset
        </p>
        <h3 className="mt-1 mb-3 font-display text-xl font-bold tracking-tight">
          Alokasi Portofolio
        </h3>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <defs>
                <pattern
                  id={invDiagId}
                  width="8"
                  height="8"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="8" height="8" fill="var(--color-paper-white)" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--color-ink-black)"
                    strokeWidth="2.5"
                  />
                </pattern>
              </defs>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={42}
                outerRadius={74}
                stroke={isModern ? "var(--color-paper-white)" : "var(--color-ink-black)"}
                strokeWidth={isModern ? 2 : 1.5}
              >
                {pieData.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={
                      isEmerald
                        ? EMERALD_INCOME_PALETTE[idx % EMERALD_INCOME_PALETTE.length]
                        : isFresh
                          ? FRESH_INCOME_PALETTE[idx % FRESH_INCOME_PALETTE.length]
                          : idx === 0
                            ? "#a1fea0"
                            : idx === 1
                              ? "var(--color-ink-black)"
                              : idx === 2
                                ? `url(#${invDiagId})`
                                : "var(--color-paper-white)"
                    }
                  />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0]?.payload as { name: string; value: number };
                  return (
                    <div className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 text-ink-black">
                      <p className="font-ui text-xs font-medium opacity-75">{item.name}</p>
                      <p className="font-ui text-lg font-bold">{formatMoney(item.value)}</p>
                    </div>
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="lg:col-span-7 rounded-[25px] border border-ink-black bg-paper-white p-5">
        <p className="font-ui text-xs opacity-65">
          Modal disetor vs nilai pasar kini
        </p>
        <h3 className="mt-1 mb-3 font-display text-xl font-bold tracking-tight">
          Performa Instrumen
        </h3>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={barData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid
                stroke="var(--color-ink-black)"
                strokeDasharray="3 3"
                strokeOpacity={0.2}
                vertical={false}
              />
              <XAxis
                dataKey="name"
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 9 : 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
              />
              <YAxis
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: isCompact ? 9 : 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                width={isCompact ? 42 : 52}
                tickFormatter={(v: number) =>
                  privacyMode
                    ? "•••"
                    : v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(0)}jt`
                      : `${Math.round(v / 1_000)}rb`
                }
              />
              <Tooltip
                cursor={{ fill: "#a1fea0", fillOpacity: 0.22 }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const modal = Number(payload.find((p) => p.dataKey === "modal")?.value ?? 0);
                  const nilai = Number(payload.find((p) => p.dataKey === "nilai")?.value ?? 0);
                  return (
                    <div className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 text-ink-black">
                      <p className="font-ui text-xs font-medium opacity-75">{label}</p>
                      <p className="font-ui text-base">Modal: {formatMoney(modal)}</p>
                      <p className="font-ui text-base font-bold">Nilai Kini: {formatMoney(nilai)}</p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="modal"
                fill={
                  isEmerald
                    ? "#E06D53"
                    : isFresh
                      ? "#F5A25D"
                      : "var(--color-ink-black)"
                }
                radius={[8, 8, 0, 0]}
              />
              <Bar
                dataKey="nilai"
                fill={isEmerald ? "#00966B" : isFresh ? "#8BD646" : "#a1fea0"}
                stroke={isModern ? "transparent" : "var(--color-ink-black)"}
                strokeWidth={isModern ? 0 : 1.25}
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
