import { describe, expect, it } from "vitest";
import {
  computeAccountTotals,
  computeDailyCashflowSeries,
  computeMonthlyAnalytics,
  computeMonthlyCashflowTrend,
  computeWeeklyCashflowTrend,
  effectiveExpenseAmount,
  effectiveIncomeAmount,
  toLocalDateKey,
} from "./analytics";
import type {
  Account,
  Category,
  Debt,
  Investment,
  MonthlyBudget,
  Transaction,
  UserProfile,
} from "@/types/finance";

const BASE_PROFILE: UserProfile = {
  id: "user_test_1",
  username: "tester",
  full_name: "Tester DompetKu",
  email: "tester@dompetku.local",
  currency: "IDR",
  timezone: "Asia/Jakarta",
  payday: 25,
  emergency_fund_months: 6,
  emergency_fund_manual_target: null,
  target_needs_pct: 50,
  target_wants_pct: 30,
  target_savings_pct: 20,
};

const BASE_ACCOUNTS: Account[] = [
  {
    id: "acc-bank",
    name: "BCA",
    type: "bank",
    balance: 10_000_000,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: false,
    is_archived: false,
    sort_order: 0,
  },
  {
    id: "acc-ef",
    name: "Dana Darurat",
    type: "savings",
    balance: 12_000_000,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: true,
    is_archived: false,
    sort_order: 1,
  },
  {
    id: "acc-cc",
    name: "BCA Visa",
    type: "credit_card",
    balance: 2_000_000,
    credit_limit: 10_000_000,
    billing_day: 10,
    due_day: 25,
    is_emergency_fund: false,
    is_archived: false,
    sort_order: 2,
  },
  {
    id: "acc-archived",
    name: "Dompet Lama",
    type: "cash",
    balance: 5_000_000,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: false,
    is_archived: true,
    sort_order: 3,
  },
];

const BASE_CATEGORIES: Category[] = [
  {
    id: "cat-food",
    name: "Makan & Minum",
    type: "expense",
    budget_group: "needs",
    icon: "utensils",
    is_default: true,
  },
  {
    id: "cat-fun",
    name: "Hiburan",
    type: "expense",
    budget_group: "wants",
    icon: "sparkles",
    is_default: true,
  },
  {
    id: "cat-save",
    name: "Tabungan",
    type: "expense",
    budget_group: "savings",
    icon: "piggy-bank",
    is_default: true,
  },
  {
    id: "cat-salary",
    name: "Gaji",
    type: "income",
    budget_group: null,
    icon: "briefcase",
    is_default: true,
  },
];

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: "tx-1",
    type: "expense",
    account_id: "acc-bank",
    to_account_id: null,
    category_id: "cat-food",
    amount: 100_000,
    split_receivable_total: 0,
    is_debt_settlement: false,
    is_investment_flow: false,
    merchant: "Warung",
    note: "",
    receipt_path: null,
    source: "web",
    occurred_at: "2026-12-05T05:00:00.000Z",
    ...overrides,
  };
}

describe("effectiveExpenseAmount & effectiveIncomeAmount", () => {
  it("subtracts split-bill receivable portion from personal expense", () => {
    const tx = makeTx({ amount: 300_000, split_receivable_total: 200_000 });
    expect(effectiveExpenseAmount(tx)).toBe(100_000);
  });

  it("excludes transfers, debt settlements, and investment flows from expense & income", () => {
    expect(effectiveExpenseAmount(makeTx({ type: "transfer", amount: 500_000 }))).toBe(0);
    expect(effectiveExpenseAmount(makeTx({ is_debt_settlement: true, amount: 500_000 }))).toBe(0);
    expect(effectiveExpenseAmount(makeTx({ is_investment_flow: true, amount: 500_000 }))).toBe(0);

    expect(effectiveIncomeAmount(makeTx({ type: "income", is_debt_settlement: true, amount: 400_000 }))).toBe(0);
    expect(effectiveIncomeAmount(makeTx({ type: "income", is_investment_flow: true, amount: 400_000 }))).toBe(0);
    expect(effectiveIncomeAmount(makeTx({ type: "income", amount: 8_000_000 }))).toBe(8_000_000);
  });
});

describe("toLocalDateKey", () => {
  it("converts UTC timestamp near midnight into Asia/Jakarta local date", () => {
    // 2026-11-30 18:30 UTC is 2026-12-01 01:30 WIB (UTC+7)
    expect(toLocalDateKey("2026-11-30T18:30:00.000Z", "Asia/Jakarta")).toBe("2026-12-01");
  });
});

describe("computeAccountTotals", () => {
  it("calculates net worth excluding archived accounts and paid debts", () => {
    const investments: Investment[] = [
      {
        id: "inv-1",
        name: "BBCA",
        asset_type: "saham",
        cost_basis: 4_000_000,
        current_value: 5_000_000,
        ticker: "BBCA.JK",
        market_provider: "yahoo",
        units: 500,
        sort_order: 0,
        notes: "",
        updated_at: "2026-12-01T00:00:00.000Z",
      },
    ];
    const debts: Debt[] = [
      {
        id: "d-1",
        direction: "debt",
        counterparty: "Budi",
        total_amount: 1_500_000,
        remaining_amount: 1_000_000,
        start_date: "2026-11-01",
        due_date: "2026-12-20",
        status: "partial",
        origin_transaction_id: null,
        note: "",
      },
      {
        id: "d-2",
        direction: "receivable",
        counterparty: "Ani",
        total_amount: 500_000,
        remaining_amount: 500_000,
        start_date: "2026-12-01",
        due_date: "2026-12-15",
        status: "open",
        origin_transaction_id: null,
        note: "",
      },
      {
        id: "d-3",
        direction: "debt",
        counterparty: "Paid",
        total_amount: 9_000_000,
        remaining_amount: 0,
        start_date: "2026-01-01",
        due_date: null,
        status: "paid",
        origin_transaction_id: null,
        note: "",
      },
    ];

    const totals = computeAccountTotals(BASE_ACCOUNTS, investments, debts);
    // Liquid = 10M + 12M = 22M (archived 5M excluded, CC 2M excluded)
    expect(totals.liquidBalance).toBe(22_000_000);
    expect(totals.emergencyFundBalance).toBe(12_000_000);
    expect(totals.creditCardDebt).toBe(2_000_000);
    expect(totals.totalCreditLimit).toBe(10_000_000);
    expect(totals.investmentValue).toBe(5_000_000);
    expect(totals.activeDebtTotal).toBe(1_000_000);
    expect(totals.activeReceivableTotal).toBe(500_000);
    expect(totals.totalLiabilities).toBe(3_000_000);
    // Net worth = 22M + 5M + 0.5M - 3M = 24.5M
    expect(totals.netWorth).toBe(24_500_000);
  });
});

describe("computeMonthlyAnalytics", () => {
  it("computes category breakdown, 50/30/20 ratios, and budget health pillar accurately", () => {
    const txs: Transaction[] = [
      makeTx({
        id: "t-inc",
        type: "income",
        category_id: "cat-salary",
        amount: 10_000_000,
        occurred_at: "2026-12-01T02:00:00.000Z",
      }),
      makeTx({
        id: "t-food",
        type: "expense",
        category_id: "cat-food",
        amount: 3_000_000,
        occurred_at: "2026-12-02T05:00:00.000Z",
      }),
      makeTx({
        id: "t-fun",
        type: "expense",
        category_id: "cat-fun",
        amount: 1_000_000,
        occurred_at: "2026-12-03T05:00:00.000Z",
      }),
      // Previous month transaction must be ignored
      makeTx({
        id: "t-old",
        type: "expense",
        category_id: "cat-fun",
        amount: 9_000_000,
        occurred_at: "2026-11-15T05:00:00.000Z",
      }),
    ];

    const budgets: MonthlyBudget[] = [
      { id: "b1", category_id: "cat-food", period_month: "2026-12-01", limit_amount: 3_500_000 },
      { id: "b2", category_id: "cat-fun", period_month: "2026-12-01", limit_amount: 500_000 }, // over budget
    ];

    const result = computeMonthlyAnalytics(
      txs,
      BASE_CATEGORIES,
      budgets,
      BASE_ACCOUNTS,
      BASE_PROFILE,
      "2026-12"
    );

    expect(result.totalIncome).toBe(10_000_000);
    expect(result.totalExpense).toBe(4_000_000);
    expect(result.netCashflow).toBe(6_000_000);
    expect(result.actualNeedsPct).toBe(30);
    expect(result.actualWantsPct).toBe(10);
    expect(result.actualSavingsPct).toBe(60);
    expect(result.categoryBreakdown.map((c) => [c.categoryId, c.amount, c.percentage])).toEqual([
      ["cat-food", 3_000_000, 75],
      ["cat-fun", 1_000_000, 25],
    ]);
    // 1 of 2 budgets within limit -> round(0.5 * 25) = 13
    expect(result.pillars.budgetPillar).toBe(13);
    expect(result.healthScore).toBeGreaterThanOrEqual(0);
    expect(result.healthScore).toBeLessThanOrEqual(100);
  });

  it("does not award a full debt health score when user has active liabilities and zero income", () => {
    const result = computeMonthlyAnalytics(
      [],
      BASE_CATEGORIES,
      [],
      BASE_ACCOUNTS, // has 2M credit card debt
      BASE_PROFILE,
      "2026-12"
    );

    expect(result.pillars.debtPillar).toBe(0);
  });
});

describe("cashflow time series", () => {
  it("builds a complete 31-day series with cumulative net for December", () => {
    const txs = [
      makeTx({
        id: "t1",
        type: "income",
        amount: 5_000_000,
        occurred_at: "2026-12-01T03:00:00.000Z",
      }),
      makeTx({
        id: "t2",
        type: "expense",
        amount: 1_200_000,
        occurred_at: "2026-12-03T03:00:00.000Z",
      }),
    ];

    const daily = computeDailyCashflowSeries(txs, "Asia/Jakarta", "2026-12");
    expect(daily).toHaveLength(31);
    expect(daily[0]).toMatchObject({ dateKey: "2026-12-01", income: 5_000_000, cumulativeNet: 5_000_000 });
    expect(daily[2]).toMatchObject({ dateKey: "2026-12-03", expense: 1_200_000, cumulativeNet: 3_800_000 });
    expect(daily[30].cumulativeNet).toBe(3_800_000);
  });

  it("rolls monthly trend cleanly across year boundary (Jan -> previous Aug..Jan)", () => {
    const txs = [
      makeTx({ id: "t-dec", type: "expense", amount: 500_000, occurred_at: "2025-12-10T03:00:00.000Z" }),
      makeTx({ id: "t-jan", type: "income", amount: 2_000_000, occurred_at: "2026-01-05T03:00:00.000Z" }),
    ];

    const trend = computeMonthlyCashflowTrend(txs, "Asia/Jakarta", "2026-01", 6);
    expect(trend.map((p) => p.dateKey)).toEqual([
      "2025-08",
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
    ]);
    expect(trend[4].expense).toBe(500_000);
    expect(trend[5].income).toBe(2_000_000);
    expect(trend[5].cumulativeNet).toBe(1_500_000);
  });

  it("groups weekly trend buckets Monday-to-Sunday with exact week count", () => {
    // 2026-12-10 falls inside the 4-week window ending on the week of 2026-12-31 (Dec 7..Dec 28 Mondays)
    const weekly = computeWeeklyCashflowTrend(
      [makeTx({ id: "t-w", type: "expense", amount: 250_000, occurred_at: "2026-12-10T05:00:00.000Z" })],
      "Asia/Jakarta",
      "2026-12",
      4
    );
    expect(weekly).toHaveLength(4);
    expect(weekly.map((w) => w.dateKey)).toEqual([
      "2026-12-07",
      "2026-12-14",
      "2026-12-21",
      "2026-12-28",
    ]);
    expect(weekly[0].expense).toBe(250_000);
    expect(weekly.reduce((s, p) => s + p.expense, 0)).toBe(250_000);
  });
});
