"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CreditCard,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  computeAccountTotals,
  computeDailyCashflowSeries,
  computeMonthlyAnalytics,
  computeMonthlyCashflowTrend,
  computeWeeklyCashflowTrend,
  toLocalDateKey,
} from "@/lib/analytics";
import {
  WIDGET_CATALOG,
  WIDGET_MAP,
  sizeToColSpan,
} from "@/lib/dashboard-layout";
import { formatShortDate } from "@/lib/format";
import {
  ACCOUNT_TYPE_LABELS,
  type DashboardWidgetConfig,
  type DashboardWidgetId,
} from "@/types/finance";
import {
  DynamicCashflowBarChart,
  DynamicExpenseByCategoryBarChart,
  DynamicIncomeExpenseBreakdownChart,
} from "./DynamicCharts";
import { SmartAiInput } from "./SmartAiInput";
import { useWorkspace } from "./WorkspaceProvider";

function SortableWidgetShell({
  config,
  editMode,
  onCycleSize,
  onHide,
  children,
}: {
  config: DashboardWidgetConfig;
  editMode: boolean;
  onCycleSize: (id: DashboardWidgetId) => void;
  onHide: (id: DashboardWidgetId) => void;
  children: React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: config.id, disabled: !editMode });

  const meta = WIDGET_MAP.get(config.id);
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 40 : undefined,
  };

  const hideOnMobile = config.id === "quick_add_ai" && !editMode;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${sizeToColSpan(config.size)} ${
        hideOnMobile ? "hidden md:block" : ""
      } min-w-0 relative transition-opacity ${
        isDragging ? "opacity-85" : "opacity-100"
      }`}
    >
      {editMode && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-[25px] border-2 border-dashed border-ink-black bg-eclipse-green px-3 py-1.5">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Geser widget ${meta?.title ?? config.id}`}
            className="inline-flex items-center gap-1.5 font-ui text-xs font-semibold text-ink-black cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={15} strokeWidth={1.75} />
            {meta?.title ?? config.id}
          </button>

          <div className="flex items-center gap-1.5">
            {meta && meta.allowedSizes.length > 1 && (
              <button
                type="button"
                onClick={() => onCycleSize(config.id)}
                title="Ubah lebar blok"
                className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-0.5 font-mono-label text-[10px] hover:bg-ink-black hover:text-paper-white cursor-pointer"
              >
                <Maximize2 size={11} strokeWidth={1.5} />
                {config.size}
              </button>
            )}
            <button
              type="button"
              onClick={() => onHide(config.id)}
              aria-label={`Sembunyikan widget ${meta?.title ?? config.id}`}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-ink-black bg-paper-white hover:bg-ink-black hover:text-paper-white cursor-pointer"
            >
              <X size={12} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      <div
        className={
          editMode
            ? "min-w-0 rounded-[25px] ring-2 ring-dashed ring-ink-black/60 ring-offset-2 ring-offset-paper-white"
            : "min-w-0"
        }
      >
        {children}
      </div>
    </div>
  );
}

export function DashboardCanvas() {
  const {
    profile,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    investments,
    debts,
    dashboardLayout,
    formatMoney,
    updateDashboardLayout,
    resetDashboardLayout,
  } = useWorkspace();

  const [editMode, setEditMode] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);

  // Derive active month from latest transaction or current date
  const activeMonth = useMemo(() => {
    if (transactions.length > 0) {
      return toLocalDateKey(transactions[0].occurred_at, profile.timezone).slice(0, 7);
    }
    return new Date().toISOString().slice(0, 7);
  }, [transactions, profile.timezone]);

  const totals = useMemo(
    () => computeAccountTotals(accounts, investments, debts),
    [accounts, investments, debts]
  );
  const analytics = useMemo(
    () =>
      computeMonthlyAnalytics(
        transactions,
        categories,
        budgets,
        accounts,
        profile,
        activeMonth,
        debts
      ),
    [transactions, categories, budgets, accounts, profile, activeMonth, debts]
  );

  const accMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );
  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const dailySeries = useMemo(
    () => computeDailyCashflowSeries(transactions, profile.timezone, activeMonth),
    [transactions, profile.timezone, activeMonth]
  );

  const weeklyTrend = useMemo(
    () => computeWeeklyCashflowTrend(transactions, profile.timezone, activeMonth, 12),
    [transactions, profile.timezone, activeMonth]
  );

  const monthlyTrend = useMemo(
    () => computeMonthlyCashflowTrend(transactions, profile.timezone, activeMonth, 6),
    [transactions, profile.timezone, activeMonth]
  );

  const yearlyMonthlyTrend = useMemo(
    () => computeMonthlyCashflowTrend(transactions, profile.timezone, activeMonth, 12),
    [transactions, profile.timezone, activeMonth]
  );

  const activeMonthBudgets = useMemo(
    () => budgets.filter((b) => b.period_month === `${activeMonth}-01`),
    [budgets, activeMonth]
  );

  const visibleWidgets = useMemo(
    () =>
      [...dashboardLayout.widgets]
        .filter((w) => w.visible)
        .sort((a, b) => a.order - b.order),
    [dashboardLayout.widgets]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const visibleIds = visibleWidgets.map((w) => w.id);
    const oldIndex = visibleIds.indexOf(active.id as DashboardWidgetId);
    const newIndex = visibleIds.indexOf(over.id as DashboardWidgetId);
    if (oldIndex < 0 || newIndex < 0) return;

    const reorderedVisible = arrayMove(visibleWidgets, oldIndex, newIndex);
    const hidden = dashboardLayout.widgets.filter((w) => !w.visible);
    const merged = [...reorderedVisible, ...hidden].map((w, idx) => ({
      ...w,
      order: idx,
    }));

    updateDashboardLayout({ ...dashboardLayout, widgets: merged });
  };

  const cycleSize = (id: DashboardWidgetId) => {
    const meta = WIDGET_MAP.get(id);
    if (!meta) return;
    const nextWidgets = dashboardLayout.widgets.map((w) => {
      if (w.id !== id) return w;
      const idx = meta.allowedSizes.indexOf(w.size);
      const nextSize = meta.allowedSizes[(idx + 1) % meta.allowedSizes.length];
      return { ...w, size: nextSize };
    });
    updateDashboardLayout({ ...dashboardLayout, widgets: nextWidgets });
  };

  const toggleWidgetVisibility = (id: DashboardWidgetId, nextVisible?: boolean) => {
    const nextWidgets = dashboardLayout.widgets.map((w) =>
      w.id === id
        ? { ...w, visible: nextVisible !== undefined ? nextVisible : !w.visible }
        : w
    );
    updateDashboardLayout({ ...dashboardLayout, widgets: nextWidgets });
  };

  const activeCreditCards = accounts.filter(
    (a) => !a.is_archived && a.type === "credit_card"
  );

  const renderWidget = (config: DashboardWidgetConfig) => {
    const id = config.id;
    switch (id) {
      case "net_worth_kpi":
        return (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
            <article className="col-span-2 lg:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 shadow-[0_0_24px_4px_rgba(161,254,160,0.35)] min-w-0">
              <div className="flex items-center justify-between gap-2 lg:block">
                <p className="font-ui text-xs font-medium opacity-85">
                  Kekayaan Bersih
                </p>
                <p className="font-ui text-[11px] opacity-80 truncate lg:hidden">
                  Likuid {formatMoney(totals.liquidBalance)}
                </p>
              </div>
              <p className="mt-1.5 sm:mt-2 font-ui text-[clamp(1.45rem,5.8vw,1.9rem)] font-bold leading-tight whitespace-nowrap truncate">
                {formatMoney(totals.netWorth)}
              </p>
              <p className="mt-1.5 hidden lg:block font-ui text-xs opacity-80 truncate">
                Likuid {formatMoney(totals.liquidBalance)}
              </p>
            </article>

            <article className="col-span-1 rounded-[25px] border border-ink-black bg-paper-white p-3 sm:p-5 min-w-0">
              <p className="font-ui text-xs font-medium opacity-70">
                Pemasukan
              </p>
              <p className="mt-1.5 sm:mt-2 font-ui text-[clamp(0.875rem,3.6vw,1.65rem)] font-bold leading-tight whitespace-nowrap truncate">
                +{formatMoney(analytics.totalIncome)}
              </p>
              <p className="mt-1 font-ui text-xs opacity-65 truncate">
                {analytics.incomeCategoryBreakdown.length} sumber masuk
              </p>
            </article>

            <article className="col-span-1 rounded-[25px] border border-ink-black bg-paper-white p-3 sm:p-5 min-w-0">
              <p className="font-ui text-xs font-medium opacity-70">
                Pengeluaran
              </p>
              <p className="mt-1.5 sm:mt-2 font-ui text-[clamp(0.875rem,3.6vw,1.65rem)] font-bold leading-tight whitespace-nowrap truncate">
                -{formatMoney(analytics.totalExpense)}
              </p>
              <p className="mt-1 font-ui text-xs opacity-65 truncate">
                {analytics.categoryBreakdown.length} pos belanja
              </p>
            </article>

            <article className="col-span-2 lg:col-span-1 rounded-[25px] border border-ink-black bg-ink-black p-3.5 sm:p-5 text-paper-white min-w-0">
              <div className="flex items-center justify-between gap-3 lg:block">
                <div className="min-w-0">
                  <p className="font-ui text-xs font-medium opacity-75">
                    Kewajiban
                  </p>
                  <p className="mt-1 lg:mt-2 font-ui text-[clamp(1.1rem,4.2vw,1.65rem)] font-bold leading-tight whitespace-nowrap truncate">
                    {formatMoney(totals.totalLiabilities)}
                  </p>
                </div>
                <div className="text-right lg:text-left lg:mt-1.5 min-w-0">
                  <p className="font-ui text-[11px] opacity-70 lg:hidden">
                    Investasi
                  </p>
                  <p className="font-ui text-base font-bold leading-tight whitespace-nowrap truncate lg:hidden">
                    {formatMoney(totals.investmentValue)}
                  </p>
                  <p className="hidden lg:block font-ui text-xs opacity-75 truncate">
                    Investasi {formatMoney(totals.investmentValue)}
                  </p>
                </div>
              </div>
            </article>
          </div>
        );

      case "quick_add_ai":
        return (
          <>
            <div className="hidden md:block">
              <SmartAiInput compact />
            </div>
            {editMode ? (
              <div className="md:hidden rounded-[25px] border border-dashed border-ink-black bg-paper-white px-4 py-3 font-ui text-xs opacity-80">
                Quick-Add AI inline — tersembunyi di layar HP (gunakan tombol + Catat di navigasi bawah).
              </div>
            ) : null}
          </>
        );

      case "cashflow_chart":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-6 h-full min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <p className="font-ui text-xs font-medium opacity-65">
                  Grafik arus kas · {activeMonth}
                </p>
                <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Pemasukan vs Pengeluaran
                </h2>
              </div>
              <Link
                href="/calendar"
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black px-3.5 py-1.5 font-ui text-xs font-medium hover:bg-eclipse-green shrink-0"
              >
                Kalender <ArrowRight size={12} strokeWidth={1.5} />
              </Link>
            </div>
            <DynamicCashflowBarChart
              data={dailySeries}
              weeklyData={weeklyTrend}
              monthlyData={monthlyTrend}
              yearlyMonthlyData={yearlyMonthlyTrend}
              totalIncome={analytics.totalIncome}
              totalExpense={analytics.totalExpense}
              defaultChartType="area"
              defaultRange="daily"
            />
          </section>
        );

      case "expense_category_bar":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-6 h-full space-y-4 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-ui text-xs font-medium opacity-65">
                  Diagram batang pengeluaran · {activeMonth}
                </p>
                <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight">
                  Pengeluaran per Kategori
                </h2>
              </div>
              <Link
                href="/budgets"
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black px-3.5 py-1.5 font-ui text-xs font-medium hover:bg-eclipse-green shrink-0"
              >
                Budget &amp; Kategori <ArrowRight size={12} strokeWidth={1.5} />
              </Link>
            </div>
            <DynamicExpenseByCategoryBarChart
              data={analytics.categoryBreakdown}
              allExpenseCategories={categories}
              budgets={activeMonthBudgets}
              totalExpense={analytics.totalExpense}
              defaultOrientation="vertical"
            />
          </section>
        );

      case "category_donut":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-6 h-full space-y-4 min-w-0">
            <div>
              <p className="font-ui text-xs font-medium opacity-65">
                Rincian kategori · {activeMonth}
              </p>
              <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight">
                Pengeluaran &amp; Pemasukan
              </h2>
            </div>
            <DynamicIncomeExpenseBreakdownChart
              expenseData={analytics.categoryBreakdown}
              incomeData={analytics.incomeCategoryBreakdown}
              totalExpense={analytics.totalExpense}
              totalIncome={analytics.totalIncome}
              defaultMode={config.size === "full" ? "both" : "expense"}
            />
          </section>
        );

      case "top_spending":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full">
            <p className="font-ui text-xs font-medium opacity-65">
              Pengeluaran terbesar
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Pos Paling Berpengaruh
            </h2>
            {analytics.categoryBreakdown.length === 0 ? (
              <p className="mt-6 font-ui text-base opacity-75">Belum ada pengeluaran bulan ini.</p>
            ) : (
              <div className="mt-6 space-y-4">
                {analytics.categoryBreakdown.slice(0, 3).map((item, idx) => (
                  <Link
                    key={item.categoryId}
                    href={`/transactions?categoryId=${item.categoryId}`}
                    className={`block rounded-[25px] border border-ink-black p-4 transition-colors ${
                      idx === 0 ? "bg-eclipse-green" : "bg-paper-white hover:bg-eclipse-green/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-ui text-lg font-bold">
                        #{idx + 1} {item.name}
                      </span>
                      <span className="font-ui text-xs font-medium opacity-80">
                        {item.percentage}% dampak
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between font-ui text-base">
                      <span>{item.txCount} transaksi</span>
                      <span className="font-bold">{formatMoney(item.amount)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );

      case "health_score":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-ui text-xs font-medium opacity-65">
                    Kesehatan keuangan
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    Analisis 50 / 30 / 20
                  </h2>
                </div>
                <div className="rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2 text-center">
                  <p className="font-ui text-[11px] font-medium">Skor</p>
                  <p className="font-ui text-3xl font-bold leading-none">
                    {analytics.healthScore}
                  </p>
                </div>
              </div>

              {/* 50/30/20 Bars */}
              <div className="mt-6 space-y-3">
                {[
                  {
                    label: "Kebutuhan (Needs)",
                    actual: analytics.actualNeedsPct,
                    target: profile.target_needs_pct,
                  },
                  {
                    label: "Keinginan (Wants)",
                    actual: analytics.actualWantsPct,
                    target: profile.target_wants_pct,
                  },
                  {
                    label: "Tabungan & Surplus",
                    actual: analytics.actualSavingsPct,
                    target: profile.target_savings_pct,
                  },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="flex justify-between font-ui text-xs font-medium">
                      <span>{row.label}</span>
                      <span className="opacity-80">
                        {row.actual}% / target {row.target}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-4 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
                      <div
                        className={`h-full transition-all ${
                          row.label.includes("Tabungan")
                            ? "bg-eclipse-green border-r border-ink-black"
                            : "bg-ink-black"
                        }`}
                        style={{ width: `${Math.min(100, row.actual)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <ul className="mt-6 space-y-1.5 border-t border-ink-black pt-4 font-ui text-sm sm:text-base">
              {analytics.tips.slice(0, 2).map((tip) => (
                <li key={tip}>• {tip}</li>
              ))}
            </ul>
          </section>
        );

      case "emergency_fund": {
        const efPct = Math.min(
          100,
          Math.round(
            (totals.emergencyFundBalance / Math.max(1, analytics.efTarget)) * 100
          )
        );
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full flex flex-col justify-between">
            <div>
              <p className="font-ui text-xs font-medium opacity-65">
                Proteksi darurat
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Dana Darurat ({efPct}%)
              </h2>
              <p className="mt-3 font-display text-3xl font-light">
                Aman ~{analytics.efMonthsCovered} / {profile.emergency_fund_months} bln
              </p>
              <div className="mt-3 h-4 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
                <div
                  className="h-full bg-eclipse-green border-r border-ink-black"
                  style={{ width: `${efPct}%` }}
                />
              </div>
              <p className="mt-2 font-ui text-base">
                {formatMoney(totals.emergencyFundBalance)} /{" "}
                {formatMoney(analytics.efTarget)}
              </p>
            </div>
            <Link
              href="/planning"
              className="mt-4 inline-flex items-center gap-1.5 font-ui text-xs font-semibold underline underline-offset-4"
            >
              Atur Dana Darurat <ArrowRight size={13} strokeWidth={1.5} />
            </Link>
          </section>
        );
      }

      case "goals_progress":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-ui text-xs font-medium opacity-65">
                    Target tabungan
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    Goal Menabung
                  </h2>
                </div>
                <Link
                  href="/planning"
                  className="rounded-[25px] border border-ink-black px-3.5 py-1 font-ui text-xs font-medium hover:bg-eclipse-green"
                >
                  Kelola
                </Link>
              </div>

              <div className="mt-4 space-y-3">
                {goals.length === 0 ? (
                  <p className="font-ui text-base opacity-75">Belum ada goal menabung.</p>
                ) : (
                  goals.slice(0, 3).map((g) => {
                    const pct = Math.min(
                      100,
                      Math.round(
                        (g.current_amount / Math.max(1, g.target_amount)) * 100
                      )
                    );
                    return (
                      <div key={g.id} className="space-y-1">
                        <div className="flex justify-between font-ui text-base font-bold">
                          <span className="truncate">{g.title}</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
                          <div
                            className="h-full bg-eclipse-green border-r border-ink-black"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        );

      case "debts_summary": {
        const openDebts = debts.filter((d) => d.status !== "paid");
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full flex flex-col justify-between">
            <div>
              <p className="font-ui text-xs font-medium opacity-65">
                Kewajiban &amp; tagihan
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Utang &amp; Piutang
              </h2>
              <div className="mt-3 space-y-1 font-ui text-base sm:text-lg">
                <p>
                  Piutang Aktif:{" "}
                  <strong>{formatMoney(totals.activeReceivableTotal)}</strong>
                </p>
                <p>
                  Utang Saya: <strong>{formatMoney(totals.activeDebtTotal)}</strong>
                </p>
                <p className="font-ui text-xs opacity-70 pt-1">
                  {openDebts.length} item belum lunas
                </p>
              </div>
            </div>
            <Link
              href="/debts"
              className="mt-4 inline-flex items-center gap-1.5 font-ui text-xs font-semibold underline underline-offset-4"
            >
              Buka Utang &amp; Piutang <ArrowRight size={13} strokeWidth={1.5} />
            </Link>
          </section>
        );
      }

      case "accounts_strip":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 h-full min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="min-w-0">
                <p className="font-ui text-xs font-medium opacity-65">
                  Dompet aktif
                </p>
                <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight truncate">
                  Akun &amp; CC
                </h2>
              </div>
              <Link
                href="/accounts"
                className="inline-flex shrink-0 items-center gap-1 rounded-[25px] border border-ink-black px-3 py-1 font-ui text-xs font-medium hover:bg-eclipse-green"
              >
                Semua <ArrowRight size={12} strokeWidth={1.5} />
              </Link>
            </div>

            <div
              className={`grid grid-cols-1 gap-2.5 sm:gap-3 ${
                config.size === "sm"
                  ? ""
                  : config.size === "md"
                    ? "sm:grid-cols-2"
                    : "sm:grid-cols-2 lg:grid-cols-4"
              }`}
            >
              {accounts
                .filter((a) => !a.is_archived)
                .slice(0, config.size === "sm" ? 5 : 8)
                .map((acc) => {
                  const isCC = acc.type === "credit_card";
                  const utilPct =
                    isCC && acc.credit_limit
                      ? Math.min(
                          100,
                          Math.round((Math.max(0, acc.balance) / acc.credit_limit) * 100)
                        )
                      : 0;
                  return (
                    <div
                      key={acc.id}
                      className={`rounded-[22px] border border-ink-black px-3.5 py-2.5 flex items-center justify-between gap-2 min-w-0 ${
                        isCC ? "bg-ink-black text-paper-white" : "bg-paper-white text-ink-black"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-ui text-[11px] opacity-70 flex items-center gap-1 truncate">
                          {ACCOUNT_TYPE_LABELS[acc.type]}
                          {isCC && <CreditCard size={11} strokeWidth={1.5} className="shrink-0" />}
                        </p>
                        <p className="font-ui text-sm sm:text-base font-bold truncate">{acc.name}</p>
                        {isCC && acc.credit_limit && (
                          <p className="font-ui text-[11px] opacity-75 truncate">
                            {utilPct}% · Tgl {acc.due_day ?? "-"}
                          </p>
                        )}
                      </div>
                      <p className="font-ui text-sm sm:text-base font-bold whitespace-nowrap shrink-0">
                        {formatMoney(acc.balance)}
                      </p>
                    </div>
                  );
                })}
            </div>
          </section>
        );

      case "recent_transactions":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-6 h-full min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-ink-black">
              <div>
                <p className="font-ui text-xs font-medium opacity-65">
                  Riwayat mutasi
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold tracking-tight">
                  Transaksi Terbaru
                </h2>
              </div>
              <Link
                href="/transactions"
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black px-3.5 py-1.5 font-ui text-xs font-medium hover:bg-eclipse-green"
              >
                Buku Kas <ArrowRight size={12} strokeWidth={1.5} />
              </Link>
            </div>

            <ul className="divide-y divide-ink-black/20">
              {transactions.slice(0, 6).map((tx) => (
                <li
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[25px] border border-ink-black ${
                        tx.type === "income"
                          ? "bg-eclipse-green text-ink-black"
                          : tx.type === "transfer"
                            ? "bg-paper-white text-ink-black"
                            : "bg-ink-black text-paper-white"
                      }`}
                    >
                      {tx.type === "income" ? (
                        <ArrowDownLeft size={16} strokeWidth={1.5} />
                      ) : (
                        <ArrowUpRight size={16} strokeWidth={1.5} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="font-ui text-base font-bold truncate">
                        {tx.merchant ||
                          (tx.category_id ? catMap.get(tx.category_id) : "Transfer")}
                      </p>
                      <p className="font-ui text-xs opacity-70">
                        {accMap.get(tx.account_id) ?? "Akun"}
                        {tx.type === "transfer" && tx.to_account_id
                          ? ` → ${accMap.get(tx.to_account_id) ?? "Tujuan"}`
                          : tx.category_id
                            ? ` · ${catMap.get(tx.category_id) ?? ""}`
                            : ""}{" "}
                        · {formatShortDate(tx.occurred_at)}
                      </p>
                    </div>
                  </div>
                  <span className="font-ui text-lg font-bold">
                    {tx.type === "income" ? "+" : tx.type === "expense" ? "-" : "⇄ "}
                    {formatMoney(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );

      case "finance_notes":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full flex flex-col">
            <p className="font-ui text-xs font-medium opacity-65">
              Catatan bebas · Tersimpan otomatis
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Catatan Keuangan
            </h2>
            <textarea
              value={dashboardLayout.quickNote}
              onChange={(e) =>
                updateDashboardLayout({
                  ...dashboardLayout,
                  quickNote: e.target.value,
                })
              }
              rows={7}
              placeholder="Tulis pengingat belanja, target minggu ini, atau evaluasi cepat..."
              className="mt-4 flex-1 w-full resize-none rounded-[25px] border border-ink-black bg-paper-white p-4 font-ui text-base leading-[1.5] text-ink-black focus:outline-none focus:ring-2 focus:ring-ink-black"
            />
          </section>
        );

      case "mini_calendar":
        return (
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 h-full">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-ui text-xs font-medium opacity-65">
                  Jatuh tempo kartu kredit
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Jadwal Bulan Ini
                </h2>
              </div>
              <Calendar size={20} strokeWidth={1.25} />
            </div>

            <div className="mt-5 space-y-3">
              {activeCreditCards.length === 0 ? (
                <p className="font-ui text-base opacity-75">Belum ada kartu kredit terdaftar.</p>
              ) : (
                activeCreditCards.map((cc) => (
                  <div
                    key={cc.id}
                    className="flex items-center justify-between rounded-[25px] border border-ink-black px-4 py-3"
                  >
                    <div>
                      <p className="font-ui text-lg font-bold">{cc.name}</p>
                      <p className="font-ui text-xs opacity-70">
                        Jatuh tempo tanggal {cc.due_day ?? "-"}
                      </p>
                    </div>
                    <span className="font-ui text-xl font-bold">
                      {formatMoney(cc.balance)}
                    </span>
                  </div>
                ))
              )}
              <Link
                href="/calendar"
                className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2 font-ui text-sm font-medium"
              >
                Buka Kalender Penuh <ArrowRight size={14} strokeWidth={1.5} />
              </Link>
            </div>
          </section>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact Minimalist Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Ringkasan keuangan · {activeMonth}
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Halo, {profile.full_name || profile.username}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode((prev) => !prev)}
            aria-pressed={editMode}
            className={`inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black px-4 py-2 font-ui text-xs font-medium transition-colors cursor-pointer ${
              editMode
                ? "bg-ink-black text-paper-white"
                : "bg-paper-white text-ink-black hover:bg-eclipse-green"
            }`}
          >
            <SlidersHorizontal size={14} strokeWidth={1.5} />
            {editMode ? "Selesai" : "Atur Layout"}
          </button>

          {editMode && (
            <>
              <button
                type="button"
                onClick={() => setCatalogOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2 font-ui text-xs font-medium text-ink-black cursor-pointer"
              >
                <LayoutGrid size={14} strokeWidth={1.5} /> + Widget
              </button>
              <button
                type="button"
                onClick={resetDashboardLayout}
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-xs font-medium hover:bg-eclipse-green cursor-pointer"
              >
                <RotateCcw size={13} strokeWidth={1.5} /> Reset
              </button>
            </>
          )}

          <Link
            href="/transactions?action=new"
            className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2 font-ui text-sm font-semibold text-ink-black hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            <Plus size={15} strokeWidth={1.75} /> Catat
          </Link>
        </div>
      </div>

      {editMode && (
        <div className="rounded-[25px] border-2 border-dashed border-ink-black bg-paper-white px-5 py-3 font-ui text-xs sm:text-sm">
          <strong>Mode Edit</strong> — Seret gagang (⋮⋮) untuk ubah urutan, klik ukuran untuk resize, atau + Widget untuk tampilkan blok lainnya.
        </div>
      )}

      {/* Draggable Modular 12-Column Grid */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={visibleWidgets.map((w) => w.id)}
          strategy={rectSortingStrategy}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch">
            {visibleWidgets.map((widget) => (
              <SortableWidgetShell
                key={widget.id}
                config={widget}
                editMode={editMode}
                onCycleSize={cycleSize}
                onHide={(id) => toggleWidgetVisibility(id, false)}
              >
                {renderWidget(widget)}
              </SortableWidgetShell>
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* Widget Catalog Modal */}
      {catalogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Katalog Widget Dashboard"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/60 p-0 sm:p-4"
          onClick={() => setCatalogOpen(false)}
        >
          <div
            className="w-full sm:max-w-2xl rounded-t-[25px] sm:rounded-[25px] border-t-2 sm:border-2 border-ink-black bg-paper-white p-5 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-7 max-h-[86dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-ink-black">
              <div className="min-w-0">
                <p className="font-ui text-xs font-medium opacity-65">
                  Katalog blok modular
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  Pilih Widget Dashboard
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCatalogOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {WIDGET_CATALOG.map((meta) => {
                const current = dashboardLayout.widgets.find((w) => w.id === meta.id);
                const isVisible = current?.visible ?? false;
                return (
                  <button
                    key={meta.id}
                    type="button"
                    onClick={() => toggleWidgetVisibility(meta.id)}
                    aria-pressed={isVisible}
                    className={`rounded-[25px] border border-ink-black p-4 text-left transition-colors cursor-pointer ${
                      isVisible ? "bg-eclipse-green" : "bg-paper-white hover:bg-eclipse-green/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-ui text-xs font-medium opacity-75">
                        {meta.eyebrow}
                      </span>
                      <span className="rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-0.5 font-ui text-[11px] font-medium">
                        {isVisible ? "Aktif" : "Tersembunyi"}
                      </span>
                    </div>
                    <p className="mt-2 font-ui text-xl font-bold">{meta.title}</p>
                    <p className="mt-1 font-ui text-sm">{meta.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
