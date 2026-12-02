"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Flame,
  Plus,
} from "lucide-react";
import {
  computeDailyCashflowSeries,
  computeMonthlyAnalytics,
  computeMonthlyCashflowTrend,
  computeWeeklyCashflowTrend,
  effectiveExpenseAmount,
  effectiveIncomeAmount,
  getMonthKey,
  toLocalDateKey,
} from "@/lib/analytics";
import {
  DynamicCashflowBarChart,
  DynamicExpenseByCategoryBarChart,
  DynamicIncomeExpenseBreakdownChart,
} from "./DynamicCharts";
import { useWorkspace } from "./WorkspaceProvider";

const DAY_HEADERS = ["SEN", "SEL", "RAB", "KAM", "JUM", "SAB", "MIN"];
const SHORT_MONTHS_ID = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MEI",
  "JUN",
  "JUL",
  "AGU",
  "SEP",
  "OKT",
  "NOV",
  "DES",
];

type HeatmapMetric = "expense" | "income" | "activity";
type HeatLevel = 0 | 1 | 2 | 3 | 4;

interface DayMetricEntry {
  expense: number;
  income: number;
  count: number;
}

function formatMonthLabel(year: number, monthIndex0: number): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  })
    .format(new Date(year, monthIndex0, 1))
    .toUpperCase();
}

function toYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMetricValue(entry: DayMetricEntry | undefined, metric: HeatmapMetric): number {
  if (!entry) return 0;
  if (metric === "expense") return entry.expense;
  if (metric === "income") return entry.income;
  return entry.count;
}

function getHeatLevel(value: number, max: number): HeatLevel {
  if (value <= 0 || max <= 0) return 0;
  const ratio = value / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

function heatCellTone(level: HeatLevel): string {
  switch (level) {
    case 1:
      return "border-ink-black/50 bg-eclipse-green/20 text-ink-black hover:border-ink-black";
    case 2:
      return "border-ink-black bg-eclipse-green/45 text-ink-black hover:bg-eclipse-green/65";
    case 3:
      return "border-ink-black bg-eclipse-green text-ink-black";
    case 4:
      return "border-ink-black bg-ink-black text-paper-white";
    default:
      return "border-ink-black/20 bg-paper-white text-ink-black hover:border-ink-black";
  }
}

function heatLegendSwatch(level: HeatLevel): string {
  switch (level) {
    case 1:
      return "border-ink-black/50 bg-eclipse-green/20";
    case 2:
      return "border-ink-black bg-eclipse-green/45";
    case 3:
      return "border-ink-black bg-eclipse-green";
    case 4:
      return "border-ink-black bg-ink-black";
    default:
      return "border-ink-black/25 bg-paper-white";
  }
}

export function CalendarView() {
  const {
    profile,
    accounts,
    categories,
    transactions,
    budgets,
    debts,
    recurringRules,
    formatMoney,
  } = useWorkspace();

  const initialDate = useMemo(() => {
    if (transactions.length > 0) {
      const k = toLocalDateKey(transactions[0].occurred_at, profile.timezone);
      const [y, m] = k.split("-").map(Number);
      return { year: y || 2026, month: (m || 11) - 1, selected: k };
    }
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      selected: toYmd(now),
    };
  }, [transactions, profile.timezone]);

  const [year, setYear] = useState(initialDate.year);
  const [month, setMonth] = useState(initialDate.month);
  const [selectedDay, setSelectedDay] = useState(initialDate.selected);
  const [heatmapMetric, setHeatmapMetric] = useState<HeatmapMetric>("expense");

  const monthKey = getMonthKey(year, month);

  const analytics = useMemo(
    () =>
      computeMonthlyAnalytics(
        transactions,
        categories,
        budgets,
        accounts,
        profile,
        monthKey
      ),
    [transactions, categories, budgets, accounts, profile, monthKey]
  );

  const weeklyTrend = useMemo(
    () => computeWeeklyCashflowTrend(transactions, profile.timezone, monthKey, 12),
    [transactions, profile.timezone, monthKey]
  );

  const monthlyTrend = useMemo(
    () => computeMonthlyCashflowTrend(transactions, profile.timezone, monthKey, 6),
    [transactions, profile.timezone, monthKey]
  );

  const yearlyMonthlyTrend = useMemo(
    () => computeMonthlyCashflowTrend(transactions, profile.timezone, monthKey, 12),
    [transactions, profile.timezone, monthKey]
  );

  // Full all-time daily map for both monthly & 16-week heatmaps
  const allDaysMap = useMemo(() => {
    const map = new Map<string, DayMetricEntry>();
    for (const tx of transactions) {
      const dateKey = toLocalDateKey(tx.occurred_at, profile.timezone);
      const prev = map.get(dateKey) ?? { expense: 0, income: 0, count: 0 };
      prev.expense += effectiveExpenseAmount(tx);
      prev.income += effectiveIncomeAmount(tx);
      prev.count += 1;
      map.set(dateKey, prev);
    }
    return map;
  }, [transactions, profile.timezone]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7;

  const ccDueByDay = useMemo(() => {
    const map = new Map<number, string[]>();
    accounts
      .filter((a) => !a.is_archived && a.type === "credit_card" && a.due_day)
      .forEach((cc) => {
        const clamped = Math.min(daysInMonth, cc.due_day ?? 1);
        const list = map.get(clamped) ?? [];
        list.push(`CC: ${cc.name}`);
        map.set(clamped, list);
      });
    debts
      .filter((d) => d.status !== "paid" && d.due_date?.startsWith(monthKey))
      .forEach((d) => {
        const dayNum = Number(d.due_date!.slice(8, 10));
        const list = map.get(dayNum) ?? [];
        list.push(
          `${d.direction === "debt" ? "Utang" : "Piutang"}: ${d.counterparty}`
        );
        map.set(dayNum, list);
      });
    recurringRules
      .filter((r) => r.is_active && r.next_run_date.startsWith(monthKey))
      .forEach((r) => {
        const dayNum = Number(r.next_run_date.slice(8, 10));
        const list = map.get(dayNum) ?? [];
        list.push(`Rutin: ${r.title}`);
        map.set(dayNum, list);
      });
    return map;
  }, [accounts, debts, recurringRules, daysInMonth, monthKey]);

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, dateKey: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateKey: `${monthKey}-${String(d).padStart(2, "0")}`,
      });
    }
    return cells;
  }, [firstDayOfWeek, daysInMonth, monthKey]);

  // Monthly heatmap peak & stats
  const monthHeatStats = useMemo(() => {
    let maxVal = 0;
    let peakDate: string | null = null;
    let activeDays = 0;
    let noSpendDays = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${monthKey}-${String(d).padStart(2, "0")}`;
      const entry = allDaysMap.get(dateKey);
      const val = getMetricValue(entry, heatmapMetric);
      if (val > 0) activeDays++;
      if ((entry?.expense ?? 0) === 0) noSpendDays++;
      if (val > maxVal) {
        maxVal = val;
        peakDate = dateKey;
      }
    }

    return { maxVal, peakDate, activeDays, noSpendDays };
  }, [allDaysMap, daysInMonth, monthKey, heatmapMetric]);

  // 16-week (112-day) GitHub-style rolling heatmap ending at end of viewed month
  const rollingHeatmap = useMemo(() => {
    const endOfViewedMonth = new Date(year, month + 1, 0);
    // Snap end date forward to Sunday so all 16 columns are full Mon..Sun weeks
    const endDow = (endOfViewedMonth.getDay() + 6) % 7; // Mon=0..Sun=6
    const gridEnd = new Date(endOfViewedMonth);
    gridEnd.setDate(endOfViewedMonth.getDate() + (6 - endDow));

    const totalWeeks = 16;
    const gridStart = new Date(gridEnd);
    gridStart.setDate(gridEnd.getDate() - (totalWeeks * 7 - 1));

    const weeks: Array<{
      monthLabel: string | null;
      days: Array<{
        dateKey: string;
        dayNum: number;
        monthIdx: number;
        yearNum: number;
        inViewedMonth: boolean;
        value: number;
        entry: DayMetricEntry | undefined;
      }>;
    }> = [];

    let maxVal = 0;
    let totalMetric = 0;
    let activeCount = 0;
    let noSpendCount = 0;
    let prevMonthLabeled = -1;

    for (let w = 0; w < totalWeeks; w++) {
      const days = [];
      let labelForWeek: string | null = null;

      for (let dow = 0; dow < 7; dow++) {
        const dt = new Date(gridStart);
        dt.setDate(gridStart.getDate() + w * 7 + dow);
        const dateKey = toYmd(dt);
        const entry = allDaysMap.get(dateKey);
        const value = getMetricValue(entry, heatmapMetric);
        const inViewedMonth = dt.getFullYear() === year && dt.getMonth() === month;

        if (dow === 0 && dt.getMonth() !== prevMonthLabeled) {
          labelForWeek = SHORT_MONTHS_ID[dt.getMonth()];
          prevMonthLabeled = dt.getMonth();
        }

        if (value > maxVal) maxVal = value;
        totalMetric += value;
        if (value > 0) activeCount++;
        if ((entry?.expense ?? 0) === 0) noSpendCount++;

        days.push({
          dateKey,
          dayNum: dt.getDate(),
          monthIdx: dt.getMonth(),
          yearNum: dt.getFullYear(),
          inViewedMonth,
          value,
          entry,
        });
      }

      weeks.push({ monthLabel: labelForWeek, days });
    }

    return {
      weeks,
      maxVal,
      totalMetric,
      activeCount,
      noSpendCount,
      avgActive: activeCount > 0 ? Math.round(totalMetric / activeCount) : 0,
    };
  }, [year, month, allDaysMap, heatmapMetric]);

  const chartDays = useMemo(
    () => computeDailyCashflowSeries(transactions, profile.timezone, monthKey),
    [transactions, profile.timezone, monthKey]
  );

  const selectedDayTxs = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          toLocalDateKey(tx.occurred_at, profile.timezone) === selectedDay
      ),
    [transactions, profile.timezone, selectedDay]
  );

  const selectedDayNumber = Number(selectedDay.slice(8, 10));
  const selectedDayCCs = selectedDay.startsWith(monthKey)
    ? ccDueByDay.get(selectedDayNumber) ?? []
    : [];

  const accMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );
  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month + delta, 1);
    setYear(d.getFullYear());
    setMonth(d.getMonth());
    setSelectedDay(`${getMonthKey(d.getFullYear(), d.getMonth())}-01`);
  };

  const jumpToDate = (dateKey: string, y: number, m: number) => {
    setYear(y);
    setMonth(m);
    setSelectedDay(dateKey);
  };

  const formatMetricSummary = (val: number) =>
    heatmapMetric === "activity" ? `${val} transaksi` : formatMoney(val);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Kalender, heatmap &amp; analitik arus kas
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Kalender &amp; Grafik
          </h1>
        </div>

        <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Bulan sebelumnya"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white hover:bg-eclipse-green cursor-pointer"
          >
            <ChevronLeft size={17} strokeWidth={1.5} />
          </button>
          <span className="flex-1 sm:flex-none text-center rounded-[25px] border border-ink-black bg-eclipse-green px-4 sm:px-5 py-2 font-ui text-xs font-semibold truncate">
            {formatMonthLabel(year, month)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Bulan berikutnya"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white hover:bg-eclipse-green cursor-pointer"
          >
            <ChevronRight size={17} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Compact Monthly Summary Strip */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-80">
            Total Pemasukan
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            +{formatMoney(analytics.totalIncome)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-ui text-xs font-medium opacity-75">
            Pengeluaran
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            -{formatMoney(analytics.totalExpense)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-70">
            Selisih Bersih
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {analytics.netCashflow >= 0 ? "+" : ""}
            {formatMoney(analytics.netCashflow)}
          </p>
        </div>
      </section>

      {/* Monthly Calendar Heatmap + Day Detail Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <section className="lg:col-span-8 rounded-[25px] border border-ink-black bg-paper-white p-3.5 sm:p-5 min-w-0 space-y-3">
          {/* Heatmap Mode Switcher & Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2 border-b border-ink-black">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Mode heatmap kalender">
              <span className="inline-flex items-center gap-1 font-ui text-xs font-medium opacity-75 mr-1">
                <Flame size={13} strokeWidth={1.6} aria-hidden="true" /> Heatmap:
              </span>
              {(
                [
                  { id: "expense", label: "Pengeluaran" },
                  { id: "income", label: "Pemasukan" },
                  { id: "activity", label: "Aktivitas" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setHeatmapMetric(m.id)}
                  aria-pressed={heatmapMetric === m.id}
                  className={`compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-ui text-xs font-medium transition-colors cursor-pointer ${
                    heatmapMetric === m.id
                      ? "bg-ink-black text-paper-white"
                      : "bg-paper-white text-ink-black hover:bg-eclipse-green"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 font-ui text-[11px] opacity-75">
              <span>Rendah</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  aria-hidden="true"
                  className={`inline-block h-3.5 w-3.5 rounded-[5px] border ${heatLegendSwatch(lvl)}`}
                />
              ))}
              <span>Puncak</span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {DAY_HEADERS.map((d) => (
              <div
                key={d}
                className="text-center font-ui text-[11px] font-medium opacity-70"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-12 sm:h-20" />;
              }

              const entry = allDaysMap.get(cell.dateKey);
              const stat = analytics.byDay.get(cell.dateKey);
              const dueCCs = ccDueByDay.get(cell.day) ?? [];
              const isSelected = selectedDay === cell.dateKey;
              const metricVal = getMetricValue(entry, heatmapMetric);
              const level = getHeatLevel(metricVal, monthHeatStats.maxVal);

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDay(cell.dateKey!)}
                  title={`${cell.dateKey} · ${
                    heatmapMetric === "expense"
                      ? `Pengeluaran ${formatMoney(entry?.expense ?? 0)}`
                      : heatmapMetric === "income"
                        ? `Pemasukan ${formatMoney(entry?.income ?? 0)}`
                        : `${entry?.count ?? 0} transaksi`
                  }`}
                  className={`calendar-day-cell min-w-0 h-12 sm:h-20 rounded-[14px] sm:rounded-[20px] border p-1 sm:p-2 text-left flex flex-col justify-between transition-all cursor-pointer ${heatCellTone(level)} ${
                    isSelected
                      ? "ring-2 ring-ink-black ring-offset-2 ring-offset-paper-white shadow-[0_0_16px_2px_rgba(161,254,160,0.45)]"
                      : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-0.5">
                    <span className="font-mono-label text-[10px] sm:text-[11px] font-bold leading-none">
                      {cell.day}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {level === 4 && (
                        <span
                          aria-hidden="true"
                          className="inline-block h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0 rounded-full bg-eclipse-green border border-paper-white"
                        />
                      )}
                      {dueCCs.length > 0 && (
                        <span
                          title={`Jatuh tempo: ${dueCCs.join(", ")}`}
                          className={`inline-block h-1.5 w-1.5 sm:h-2 sm:w-2 shrink-0 rounded-full ${
                            level === 4 ? "bg-paper-white" : "bg-ink-black"
                          }`}
                        />
                      )}
                    </div>
                  </div>

                  {/* Mobile intensity dots (< sm) */}
                  <div className="flex sm:hidden items-center gap-1">
                    {entry && entry.count > 0 && (
                      <span className="font-mono-label text-[8px] font-bold leading-none truncate">
                        {heatmapMetric === "activity"
                          ? `${entry.count}x`
                          : metricVal >= 1_000_000
                            ? `${(metricVal / 1_000_000).toFixed(1)}jt`
                            : metricVal > 0
                              ? `${Math.round(metricVal / 1000)}rb`
                              : ""}
                      </span>
                    )}
                  </div>

                  {/* Desktop values (sm+) */}
                  <div className="hidden sm:block space-y-0.5 overflow-hidden">
                    {heatmapMetric === "activity" ? (
                      entry && entry.count > 0 ? (
                        <p className="font-mono-label text-[10px] font-bold truncate">
                          {entry.count} tx
                        </p>
                      ) : null
                    ) : (
                      <>
                        {stat && stat.income > 0 && (
                          <p className="font-mono-label text-[9px] truncate">
                            +{Math.round(stat.income / 1000)}rb
                          </p>
                        )}
                        {stat && stat.expense > 0 && (
                          <p className="font-mono-label text-[9px] font-bold truncate">
                            -{Math.round(stat.expense / 1000)}rb
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Monthly Heatmap Insights Footer */}
          <div className="pt-2.5 border-t border-ink-black flex flex-wrap items-center justify-between gap-2 font-ui text-xs opacity-80">
            <span>
              Puncak:{" "}
              <strong>
                {monthHeatStats.peakDate
                  ? `${monthHeatStats.peakDate.slice(8, 10)} ${SHORT_MONTHS_ID[month]} (${formatMetricSummary(monthHeatStats.maxVal)})`
                  : "Belum ada"}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Aktif: <strong>{monthHeatStats.activeDays}/{daysInMonth} hari</strong>
              </span>
              <span>
                Tanpa belanja: <strong>{monthHeatStats.noSpendDays} hari</strong>
              </span>
            </div>
          </div>
        </section>

        {/* Selected Day Details */}
        <section className="lg:col-span-4 rounded-[25px] border border-ink-black bg-paper-white p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-ink-black">
            <div>
              <p className="font-ui text-xs opacity-65">
                Detail tanggal · {selectedDayTxs.length} transaksi
              </p>
              <h2 className="mt-0.5 font-ui text-2xl font-bold">{selectedDay}</h2>
            </div>
            <Link
              href={`/transactions?date=${selectedDay}&action=new`}
              className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-1.5 font-ui text-xs font-semibold"
            >
              <Plus size={12} strokeWidth={1.75} /> Catat
            </Link>
          </div>

          {selectedDayCCs.length > 0 && (
            <div className="rounded-[25px] border border-ink-black bg-ink-black p-3.5 text-paper-white">
              <p className="font-ui text-xs font-medium opacity-80 flex items-center gap-1.5">
                <CreditCard size={12} strokeWidth={1.5} /> Jatuh tempo
              </p>
              <p className="mt-1 font-ui text-base font-bold">
                {selectedDayCCs.join(", ")}
              </p>
            </div>
          )}

          {selectedDayTxs.length === 0 ? (
            <p className="py-6 text-center font-ui text-base opacity-75">
              Tidak ada transaksi pada tanggal ini.
            </p>
          ) : (
            <ul className="max-h-[420px] overflow-y-auto pr-3.5 [scrollbar-width:thin] [scrollbar-gutter:stable] divide-y divide-ink-black/20">
              {selectedDayTxs.map((tx) => (
                <li key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-ui text-base font-bold truncate">
                      {tx.merchant ||
                        (tx.category_id ? catMap.get(tx.category_id) : "Transfer")}
                    </p>
                    <p className="font-ui text-xs opacity-70 truncate">
                      {accMap.get(tx.account_id) ?? "Akun"}
                      {tx.type === "transfer" && tx.to_account_id
                        ? ` → ${accMap.get(tx.to_account_id) ?? "Tujuan"}`
                        : tx.category_id && catMap.get(tx.category_id)
                          ? ` · ${catMap.get(tx.category_id)}`
                          : ""}
                    </p>
                  </div>
                  <span className="font-ui text-base font-bold shrink-0">
                    {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : "⇄ "}
                    {formatMoney(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 16-Week Contribution-Style Activity Heatmap */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-ui text-xs font-medium opacity-65">
              Pola 16 minggu terakhir — klik kotak untuk buka tanggal
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
              Heatmap Aktivitas{" "}
              {heatmapMetric === "expense"
                ? "Pengeluaran"
                : heatmapMetric === "income"
                  ? "Pemasukan"
                  : "Transaksi"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-ui text-xs">
            <span className="rounded-[25px] border border-ink-black px-3 py-1">
              Rata-rata hari aktif: <strong>{formatMetricSummary(rollingHeatmap.avgActive)}</strong>
            </span>
            <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-3 py-1 text-ink-black">
              Tanpa belanja: <strong>{rollingHeatmap.noSpendCount}/112 hari</strong>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex min-w-full flex-col gap-1.5">
            {/* Month labels row */}
            <div className="grid grid-cols-[28px_repeat(16,minmax(20px,1fr))] gap-1.5 items-end">
              <span />
              {rollingHeatmap.weeks.map((wk, wIdx) => (
                <span
                  key={`wk-lbl-${wIdx}`}
                  className="font-ui text-[10px] opacity-70 text-center"
                >
                  {wk.monthLabel ?? ""}
                </span>
              ))}
            </div>

            {/* 7 weekday rows (Mon..Sun) x 16 week columns */}
            {DAY_HEADERS.map((dayLabel, dowIdx) => (
              <div
                key={`hm-row-${dayLabel}`}
                className="grid grid-cols-[28px_repeat(16,minmax(20px,1fr))] gap-1.5 items-center"
              >
                <span className="font-ui text-[10px] opacity-70">
                  {dowIdx % 2 === 0 ? dayLabel : ""}
                </span>
                {rollingHeatmap.weeks.map((wk, wIdx) => {
                  const cell = wk.days[dowIdx];
                  const lvl = getHeatLevel(cell.value, rollingHeatmap.maxVal);
                  const isSel = selectedDay === cell.dateKey;
                  return (
                    <button
                      key={`${wIdx}-${cell.dateKey}`}
                      type="button"
                      onClick={() =>
                        jumpToDate(cell.dateKey, cell.yearNum, cell.monthIdx)
                      }
                      aria-label={`${cell.dateKey}: ${formatMetricSummary(cell.value)}`}
                      title={`${cell.dateKey} · ${formatMetricSummary(cell.value)}${
                        cell.entry && heatmapMetric !== "activity"
                          ? ` (${cell.entry.count} transaksi)`
                          : ""
                      }`}
                      className={`compact-chip-btn aspect-square w-full min-h-[18px] max-h-7 rounded-[6px] border transition-transform hover:scale-105 cursor-pointer ${heatCellTone(lvl)} ${
                        isSel
                          ? "ring-2 ring-ink-black ring-offset-1 ring-offset-paper-white"
                          : !cell.inViewedMonth
                            ? "opacity-75"
                            : ""
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Cashflow Chart */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Arus kas — klik batang harian untuk pindah tanggal
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
            Grafik Pemasukan vs Pengeluaran
          </h2>
        </div>
        <DynamicCashflowBarChart
          data={chartDays}
          weeklyData={weeklyTrend}
          monthlyData={monthlyTrend}
          yearlyMonthlyData={yearlyMonthlyTrend}
          totalIncome={analytics.totalIncome}
          totalExpense={analytics.totalExpense}
          defaultChartType="bar"
          defaultRange="daily"
          onSelectDate={(dateKey) => setSelectedDay(dateKey)}
        />
      </section>

      {/* Expense by Category Bar Chart */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Diagram batang pengeluaran — {formatMonthLabel(year, month)}
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
            Pengeluaran Setiap Kategori
          </h2>
        </div>
        <DynamicExpenseByCategoryBarChart
          data={analytics.categoryBreakdown}
          allExpenseCategories={categories}
          budgets={budgets.filter((b) => b.period_month === `${monthKey}-01`)}
          totalExpense={analytics.totalExpense}
          defaultOrientation="vertical"
        />
      </section>

      {/* Income & Expense Category Breakdown */}
      <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Rincian kategori — {formatMonthLabel(year, month)}
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
            Pengeluaran &amp; Pemasukan
          </h2>
        </div>
        <DynamicIncomeExpenseBreakdownChart
          expenseData={analytics.categoryBreakdown}
          incomeData={analytics.incomeCategoryBreakdown}
          totalExpense={analytics.totalExpense}
          totalIncome={analytics.totalIncome}
          defaultMode="both"
        />
      </section>
    </div>
  );
}
