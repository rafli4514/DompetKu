"use client";

import { useId, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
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
import { ASSET_TYPE_LABELS, type Investment } from "@/types/finance";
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

export type CashflowRange = "daily" | "weekly" | "monthly";
export type CashflowChartType = "area" | "bar" | "line" | "composed";
export type CashflowSeriesFilter = "both" | "income" | "expense" | "net";

interface NormalizedCashflowPoint extends CashflowPoint {
  net: number;
  cumulativeNet: number;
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
  const isFresh = palette === "fresh";
  const uid = useId().replace(/:/g, "");

  const incColor = isFresh ? "#8BD646" : "#a1fea0";
  const expColor = isFresh ? "#F5A25D" : "var(--color-ink-black)";
  const incStroke = isFresh ? "#6FB92C" : "var(--color-ink-black)";
  const expStroke = isFresh ? "#E3843A" : "var(--color-ink-black)";
  const barStroke = isFresh ? "transparent" : "var(--color-ink-black)";
  const barStrokeWidth = isFresh ? 0 : 1.25;
  const cursorFill = isFresh ? "#8BD646" : "#a1fea0";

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
      ? 2
      : effectiveRange === "weekly" && activeData.length > 8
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
          isFresh ? "shadow-lg" : ""
        }`}
      >
        <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] opacity-80">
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

        <div className="mt-1.5 border-t border-ink-black/25 pt-1.5 space-y-0.5 font-mono-label text-[10px] uppercase">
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
        fontSize: 10,
        fontFamily: "var(--font-mono-label)",
      }}
      tickLine={false}
      width={54}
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
      ? `RATA-RATA MASUK / ${unitLabel.toUpperCase()}`
      : series === "net"
        ? `RATA-RATA SELISIH / ${unitLabel.toUpperCase()}`
        : `RATA-RATA KELUAR / ${unitLabel.toUpperCase()}`;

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
    { id: "daily", label: "HARIAN" },
    ...(hasWeekly ? [{ id: "weekly" as const, label: "MINGGUAN" }] : []),
    ...(hasMonthly ? [{ id: "monthly" as const, label: "BULANAN" }] : []),
  ];

  const chartTypeOptions: Array<{
    id: CashflowChartType;
    label: string;
    icon: typeof Activity;
  }> = [
    { id: "area", label: "TIME SERIES", icon: Activity },
    { id: "bar", label: "BATANG", icon: BarChart3 },
    { id: "line", label: "GARIS", icon: TrendingUp },
    { id: "composed", label: "KOMBINASI", icon: Layers },
  ];

  const seriesOptions: Array<{ id: CashflowSeriesFilter; label: string }> = [
    { id: "both", label: "KEDUANYA" },
    { id: "income", label: "PEMASUKAN" },
    { id: "expense", label: "PENGELUARAN" },
    { id: "net", label: "SELISIH" },
  ];

  return (
    <div className="space-y-4">
      {/* Row 1: Timeframe + Chart Type */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {rangeOptions.length > 1 && (
            <div
              className="inline-flex rounded-[25px] border border-ink-black p-0.5"
              role="group"
              aria-label="Rentang waktu grafik"
            >
              {rangeOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  aria-pressed={effectiveRange === opt.id}
                  className={`compact-chip-btn rounded-[25px] px-3 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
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
              className="inline-flex rounded-[25px] border border-ink-black/60 p-0.5"
              role="group"
              aria-label="Jumlah bulan ditampilkan"
            >
              {(
                [
                  { id: "6m", label: "6 BLN" },
                  { id: "12m", label: "12 BLN" },
                ] as const
              ).map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setMonthlySpan(sp.id)}
                  aria-pressed={monthlySpan === sp.id}
                  className={`compact-chip-btn rounded-[25px] px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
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

        <div
          className="grid w-full sm:w-auto grid-cols-2 sm:inline-flex rounded-[25px] border border-ink-black p-0.5 gap-0.5"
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
                className={`compact-chip-btn inline-flex items-center justify-center gap-1.5 rounded-[25px] px-2.5 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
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

      {/* Row 2: Series Filter (Pemasukan / Pengeluaran / Selisih) + Dynamic Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-y border-ink-black/15 py-2.5">
        <div
          className="grid w-full sm:w-auto grid-cols-2 sm:inline-flex rounded-[25px] border border-ink-black/70 p-0.5 gap-0.5"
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
                className={`compact-chip-btn rounded-[25px] px-2.5 py-1 font-mono-label text-[10px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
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

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 font-mono-label text-[10px] uppercase tracking-[0.12em]">
          {(series === "both" || series === "income") && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-ink-black/40"
                style={{ backgroundColor: incColor }}
              />
              PEMASUKAN
            </span>
          )}
          {(series === "both" || series === "expense") && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full border border-ink-black/40"
                style={{ backgroundColor: expColor }}
              />
              PENGELUARAN
            </span>
          )}
          {(series === "net" || (chartType === "composed" && series === "both")) && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block h-0 w-4 border-t-2 border-dashed border-ink-black"
              />
              KUMULATIF BERSIH
            </span>
          )}
          {(series === "income" || series === "expense") && (
            <span className="inline-flex items-center gap-1.5 opacity-75">
              <span
                aria-hidden="true"
                className="inline-block h-0 w-3.5 border-t border-dashed border-ink-black"
              />
              GARIS RATA-RATA
            </span>
          )}
        </div>
      </div>

      {/* Row 3: Dynamic Summary Strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div
          className={`rounded-[20px] border px-3.5 py-2.5 min-w-0 ${
            series === "income"
              ? "border-ink-black bg-eclipse-green"
              : "border-ink-black/25 bg-paper-white"
          }`}
        >
          <p className="font-mono-label text-[9px] uppercase tracking-[0.14em] opacity-80">
            TOTAL MASUK
          </p>
          <p className="mt-0.5 font-ui text-lg sm:text-xl font-bold leading-tight truncate">
            +{formatMoney(stats.sumIncome)}
          </p>
        </div>

        <div
          className={`rounded-[20px] border px-3.5 py-2.5 min-w-0 ${
            series === "expense"
              ? "border-ink-black bg-ink-black text-paper-white"
              : "border-ink-black/25 bg-paper-white"
          }`}
        >
          <p className="font-mono-label text-[9px] uppercase tracking-[0.14em] opacity-80">
            TOTAL KELUAR
          </p>
          <p className="mt-0.5 font-ui text-lg sm:text-xl font-bold leading-tight truncate">
            -{formatMoney(stats.sumExpense)}
          </p>
        </div>

        <div
          className={`rounded-[20px] border px-3.5 py-2.5 min-w-0 ${
            series === "net"
              ? "border-ink-black bg-eclipse-green"
              : "border-ink-black/25 bg-paper-white"
          }`}
        >
          <p className="font-mono-label text-[9px] uppercase tracking-[0.14em] opacity-80">
            SELISIH {stats.savingsRate !== null ? `· SAVING ${stats.savingsRate}%` : ""}
          </p>
          <p className="mt-0.5 font-ui text-lg sm:text-xl font-bold leading-tight truncate">
            {stats.net >= 0 ? "+" : ""}
            {formatMoney(stats.net)}
          </p>
        </div>

        <div className="rounded-[20px] border border-ink-black/25 bg-paper-white px-3.5 py-2.5 min-w-0">
          <p className="font-mono-label text-[9px] uppercase tracking-[0.14em] opacity-80 truncate">
            {insightAvgLabel}
          </p>
          <p className="mt-0.5 font-ui text-lg sm:text-xl font-bold leading-tight truncate">
            {series === "net" && insightAvgValue >= 0 ? "+" : ""}
            {formatMoney(Math.round(insightAvgValue))}
          </p>
          {insightPeak && (
            <p className="font-mono-label text-[9px] uppercase opacity-70 truncate">
              PUNCAK {insightPeak.label}: {formatMoney(insightPeak.amount)}
            </p>
          )}
        </div>
      </div>

      {/* Row 4: Chart Canvas */}
      {isEmptyForSelection ? (
        <div className="flex h-60 items-center justify-center rounded-[25px] border border-dashed border-ink-black p-6 text-center font-ui text-base">
          {emptyMessage}
        </div>
      ) : (
        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === "area" ? (
              <AreaChart
                data={activeData}
                margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
                onClick={handleChartClick}
              >
                <defs>
                  <linearGradient id={incGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={incColor} stopOpacity={isFresh ? 0.55 : 0.78} />
                    <stop offset="95%" stopColor={incColor} stopOpacity={0.05} />
                  </linearGradient>
                  <linearGradient id={expGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={expColor} stopOpacity={isFresh ? 0.48 : 0.22} />
                    <stop offset="95%" stopColor={expColor} stopOpacity={0.03} />
                  </linearGradient>
                  <linearGradient id={netGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={incColor} stopOpacity={isFresh ? 0.55 : 0.7} />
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
                    strokeWidth={isFresh ? 2.25 : 1.75}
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
                    strokeDasharray={!isFresh && series === "both" ? "6 3" : undefined}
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
                    strokeWidth={isFresh ? 3 : 2.25}
                    strokeDasharray={!isFresh && series === "both" ? "6 3" : undefined}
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
                      stroke={isFresh ? "var(--color-ink-black)" : incColor}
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
  const isFresh = palette === "fresh";
  const uid = useId().replace(/:/g, "");
  const topItems = data.slice(0, 6);

  const diagId = `ecl-diag-${uid}`;
  const dotsId = `ecl-dots-${uid}`;
  const horizId = `ecl-horiz-${uid}`;

  const fills = isFresh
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

  const horizontalBarData = topItems.map((item) => ({
    ...item,
    shortName: item.name.length > 14 ? `${item.name.slice(0, 14)}…` : item.name,
  }));

  return (
    <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
            {flowType === "income" ? "SUMBER MASUK" : "POS KELUAR"} · {data.length} KATEGORI
          </p>
          <h3 className="mt-0.5 font-ui text-lg sm:text-xl font-bold uppercase">{title}</h3>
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
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={horizontalBarData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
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
                  fontSize: 10,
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
                  fontSize: 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                width={108}
              />
              <Tooltip
                cursor={{ fill: "#a1fea0", fillOpacity: 0.22 }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0]?.payload as CategorySpendSummary;
                  return (
                    <div className="rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 text-ink-black">
                      <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                        {item.name} ({item.percentage}%)
                      </p>
                      <p className="mt-0.5 font-ui text-base font-bold">
                        {formatMoney(item.amount)}
                      </p>
                      <p className="font-mono-label text-[9px] uppercase">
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
                  const item = topItems[index];
                  if (item) handleDrillDown(item);
                }}
                className="cursor-pointer"
              >
                {topItems.map((entry, idx) => (
                  <Cell
                    key={entry.categoryId}
                    fill={
                      isFresh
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
                    stroke={isFresh ? "transparent" : "var(--color-ink-black)"}
                    strokeWidth={isFresh ? 0 : 1.25}
                  />
                ))}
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
                  stroke={isFresh ? "var(--color-paper-white)" : "var(--color-ink-black)"}
                  strokeWidth={isFresh ? 2 : 1.5}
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
                        <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                          {item.name} ({item.percentage}%)
                        </p>
                        <p className="mt-0.5 font-ui text-base font-bold">
                          {formatMoney(item.amount)}
                        </p>
                        <p className="font-mono-label text-[9px] uppercase">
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
                          backgroundColor: isFresh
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
                        isFresh
                          ? "h-full rounded-[25px]"
                          : flowType === "income"
                            ? "h-full bg-eclipse-green border-r border-ink-black"
                            : idx === 0
                              ? "h-full bg-ink-black"
                              : "h-full bg-eclipse-green border-r border-ink-black"
                      }
                      style={{
                        width: `${Math.max(4, item.percentage)}%`,
                        ...(isFresh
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
}: {
  expenseData: CategorySpendSummary[];
  incomeData: CategorySpendSummary[];
  totalExpense: number;
  totalIncome: number;
  defaultMode?: "both" | "expense" | "income";
}) {
  const [mode, setMode] = useState<"both" | "expense" | "income">(defaultMode);
  const [chartStyle, setChartStyle] = useState<"donut" | "bar">("donut");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
          KLIK KATEGORI UNTUK LIHAT TRANSAKSI
        </p>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div
            className="inline-flex rounded-[25px] border border-ink-black p-0.5"
            role="group"
            aria-label="Jenis grafik kategori"
          >
            <button
              type="button"
              onClick={() => setChartStyle("donut")}
              aria-pressed={chartStyle === "donut"}
              className={`compact-chip-btn inline-flex items-center gap-1 rounded-[25px] px-2.5 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
                chartStyle === "donut"
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <PieChartIcon size={11} strokeWidth={1.75} />
              DONUT
            </button>
            <button
              type="button"
              onClick={() => setChartStyle("bar")}
              aria-pressed={chartStyle === "bar"}
              className={`compact-chip-btn inline-flex items-center gap-1 rounded-[25px] px-2.5 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
                chartStyle === "bar"
                  ? "bg-ink-black text-paper-white font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <BarChart3 size={11} strokeWidth={1.75} />
              BATANG
            </button>
          </div>

          <div
            className="grid flex-1 sm:flex-none sm:w-auto grid-cols-3 sm:inline-flex rounded-[25px] border border-ink-black p-0.5"
            role="group"
            aria-label="Filter tampilan kategori"
          >
            {(
              [
                { id: "both", label: "KEDUANYA" },
                { id: "expense", label: "KELUAR" },
                { id: "income", label: "MASUK" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                aria-pressed={mode === t.id}
                className={`compact-chip-btn rounded-[25px] px-2.5 sm:px-3 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.08em] sm:tracking-[0.12em] cursor-pointer transition-colors ${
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

export function InvestmentPortfolioCharts({
  investments,
}: {
  investments: Investment[];
}) {
  const { formatMoney, privacyMode } = useWorkspace();
  const { palette } = useThemePalette();
  const isFresh = palette === "fresh";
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
        <p className="font-mono-label text-[10px] uppercase tracking-[0.18em]">
          DISTRIBUSI KELAS ASET
        </p>
        <h3 className="mt-1 mb-3 font-ui text-xl font-bold uppercase">
          ALOKASI PORTOFOLIO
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
                stroke={isFresh ? "var(--color-paper-white)" : "var(--color-ink-black)"}
                strokeWidth={isFresh ? 2 : 1.5}
              >
                {pieData.map((entry, idx) => (
                  <Cell
                    key={entry.name}
                    fill={
                      isFresh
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
                      <p className="font-mono-label text-[11px] uppercase">{item.name}</p>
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
        <p className="font-mono-label text-[10px] uppercase tracking-[0.18em]">
          MODAL DISETOR VS NILAI PASAR KINI
        </p>
        <h3 className="mt-1 mb-3 font-ui text-xl font-bold uppercase">
          PERFORMA INSTRUMEN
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
                  fontSize: 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
              />
              <YAxis
                stroke="var(--color-ink-black)"
                tick={{
                  fill: "var(--color-ink-black)",
                  fontSize: 11,
                  fontFamily: "var(--font-mono-label)",
                }}
                tickLine={false}
                width={52}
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
                      <p className="font-mono-label text-[11px] uppercase">{label}</p>
                      <p className="font-ui text-base">Modal: {formatMoney(modal)}</p>
                      <p className="font-ui text-base font-bold">Nilai Kini: {formatMoney(nilai)}</p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="modal"
                fill={isFresh ? "#F5A25D" : "var(--color-ink-black)"}
                radius={[8, 8, 0, 0]}
              />
              <Bar
                dataKey="nilai"
                fill={isFresh ? "#8BD646" : "#a1fea0"}
                stroke={isFresh ? "transparent" : "var(--color-ink-black)"}
                strokeWidth={isFresh ? 0 : 1.25}
                radius={[8, 8, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
