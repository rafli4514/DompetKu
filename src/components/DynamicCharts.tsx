"use client";

import dynamic from "next/dynamic";

function ChartSkeleton({ heightClass }: { heightClass: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat grafik..."
      className={`${heightClass} w-full rounded-[25px] border border-ink-black/20 bg-paper-white p-4 sm:p-5 flex flex-col justify-between animate-pulse`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="h-6 w-36 rounded-[25px] bg-ink-black/10" />
        <div className="h-6 w-28 rounded-[25px] bg-ink-black/10" />
      </div>
      <div className="flex-1 mt-4 grid grid-cols-6 items-end gap-2 sm:gap-3">
        <div className="h-[45%] rounded-t-[10px] bg-ink-black/10" />
        <div className="h-[75%] rounded-t-[10px] bg-eclipse-green/40" />
        <div className="h-[55%] rounded-t-[10px] bg-ink-black/10" />
        <div className="h-[88%] rounded-t-[10px] bg-eclipse-green/40" />
        <div className="h-[62%] rounded-t-[10px] bg-ink-black/10" />
        <div className="h-[70%] rounded-t-[10px] bg-eclipse-green/40" />
      </div>
    </div>
  );
}

export const DynamicCashflowBarChart = dynamic(
  () => import("./EclipseCharts").then((m) => m.CashflowBarChart),
  {
    ssr: false,
    loading: () => <ChartSkeleton heightClass="h-80 sm:h-96" />,
  }
);

export const DynamicIncomeExpenseBreakdownChart = dynamic(
  () => import("./EclipseCharts").then((m) => m.IncomeExpenseBreakdownChart),
  {
    ssr: false,
    loading: () => <ChartSkeleton heightClass="h-64 sm:h-72" />,
  }
);

export const DynamicExpenseByCategoryBarChart = dynamic(
  () => import("./EclipseCharts").then((m) => m.ExpenseByCategoryBarChart),
  {
    ssr: false,
    loading: () => <ChartSkeleton heightClass="h-72 sm:h-80" />,
  }
);

export const DynamicInvestmentPortfolioCharts = dynamic(
  () => import("./EclipseCharts").then((m) => m.InvestmentPortfolioCharts),
  {
    ssr: false,
    loading: () => <ChartSkeleton heightClass="h-56 sm:h-64" />,
  }
);
