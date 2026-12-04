import type {
  Account,
  BudgetGroup,
  Category,
  Debt,
  Investment,
  MonthlyBudget,
  Transaction,
  UserProfile,
} from "@/types/finance";

export function effectiveExpenseAmount(tx: Transaction): number {
  if (tx.type !== "expense" || tx.is_debt_settlement || tx.is_investment_flow) {
    return 0;
  }
  return Math.max(0, Number(tx.amount) - Number(tx.split_receivable_total ?? 0));
}

export function effectiveIncomeAmount(tx: Transaction): number {
  if (tx.type !== "income" || tx.is_debt_settlement || tx.is_investment_flow) {
    return 0;
  }
  return Number(tx.amount);
}

export function toLocalDateKey(iso: string, timeZone = "Asia/Jakarta"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export function getMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, "0")}`;
}

export function computeAccountTotals(
  accounts: Account[],
  investments: Investment[] = [],
  debts: Debt[] = []
) {
  const active = accounts.filter((a) => !a.is_archived);
  let liquidBalance = 0;
  let emergencyFundBalance = 0;
  let creditCardDebt = 0;
  let totalCreditLimit = 0;

  for (const acc of active) {
    const bal = Number(acc.balance);
    if (acc.type === "credit_card") {
      creditCardDebt += Math.max(0, bal);
      totalCreditLimit += Number(acc.credit_limit ?? 0);
    } else {
      liquidBalance += bal;
      if (acc.is_emergency_fund) {
        emergencyFundBalance += Math.max(0, bal);
      }
    }
  }

  let investmentValue = 0;
  let investmentCost = 0;
  for (const inv of investments) {
    investmentValue += Number(inv.current_value);
    investmentCost += Number(inv.cost_basis);
  }

  let activeDebtTotal = 0;
  let activeReceivableTotal = 0;
  for (const d of debts) {
    if (d.status === "paid") continue;
    if (d.direction === "debt") {
      activeDebtTotal += Number(d.remaining_amount);
    } else {
      activeReceivableTotal += Number(d.remaining_amount);
    }
  }

  const totalLiabilities = creditCardDebt + activeDebtTotal;
  const netWorth =
    liquidBalance + investmentValue + activeReceivableTotal - totalLiabilities;

  return {
    liquidBalance,
    emergencyFundBalance,
    creditCardDebt,
    totalCreditLimit,
    investmentValue,
    investmentCost,
    activeDebtTotal,
    activeReceivableTotal,
    totalLiabilities,
    netWorth,
  };
}

export interface CategorySpendSummary {
  categoryId: string;
  name: string;
  budgetGroup: BudgetGroup;
  amount: number;
  percentage: number;
  txCount: number;
}

export function computeMonthlyAnalytics(
  transactions: Transaction[],
  categories: Category[],
  budgets: MonthlyBudget[],
  accounts: Account[],
  profile: UserProfile,
  monthPrefix: string, // YYYY-MM
  debts: Debt[] = []
) {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const monthTxs = transactions.filter((tx) =>
    toLocalDateKey(tx.occurred_at, profile.timezone).startsWith(monthPrefix)
  );

  let totalIncome = 0;
  let totalExpense = 0;
  let investmentFlowOut = 0;
  const byCategory = new Map<string, { amount: number; count: number }>();
  const byIncomeCategory = new Map<string, { amount: number; count: number }>();
  const byDay = new Map<string, { income: number; expense: number }>();
  const groupTotals: Record<BudgetGroup, number> = {
    needs: 0,
    wants: 0,
    savings: 0,
  };

  for (const tx of monthTxs) {
    const dayKey = toLocalDateKey(tx.occurred_at, profile.timezone);
    const dayEntry = byDay.get(dayKey) ?? { income: 0, expense: 0 };

    if (tx.type === "expense" && tx.is_investment_flow) {
      investmentFlowOut += Number(tx.amount);
    }

    const inc = effectiveIncomeAmount(tx);
    const exp = effectiveExpenseAmount(tx);

    if (inc > 0) {
      totalIncome += inc;
      dayEntry.income += inc;

      const incCatId = tx.category_id ?? "uncategorized-income";
      const prevInc = byIncomeCategory.get(incCatId) ?? { amount: 0, count: 0 };
      byIncomeCategory.set(incCatId, {
        amount: prevInc.amount + inc,
        count: prevInc.count + 1,
      });
    }

    if (exp > 0) {
      totalExpense += exp;
      dayEntry.expense += exp;

      const catId = tx.category_id ?? "uncategorized";
      const prev = byCategory.get(catId) ?? { amount: 0, count: 0 };
      byCategory.set(catId, { amount: prev.amount + exp, count: prev.count + 1 });

      const cat = tx.category_id ? catMap.get(tx.category_id) : undefined;
      const grp: BudgetGroup = cat?.budget_group ?? "wants";
      groupTotals[grp] += exp;
    }

    byDay.set(dayKey, dayEntry);
  }

  // Savings = surplus income + explicit savings-group expenses + investment purchases
  const rawSurplus = Math.max(0, totalIncome - totalExpense - investmentFlowOut);
  const actualSavings = groupTotals.savings + investmentFlowOut + rawSurplus;
  const ratioBase = totalIncome > 0 ? totalIncome : totalExpense || 1;

  const actualNeedsPct = Math.round((groupTotals.needs / ratioBase) * 100);
  const actualWantsPct = Math.round((groupTotals.wants / ratioBase) * 100);
  const actualSavingsPct = Math.max(
    0,
    Math.min(100, Math.round((actualSavings / ratioBase) * 100))
  );

  const categoryBreakdown: CategorySpendSummary[] = Array.from(byCategory.entries())
    .map(([catId, stat]) => {
      const cat = catMap.get(catId);
      return {
        categoryId: catId,
        name: cat?.name ?? "Tanpa Kategori",
        budgetGroup: cat?.budget_group ?? "wants",
        amount: stat.amount,
        percentage: totalExpense > 0 ? Math.round((stat.amount / totalExpense) * 100) : 0,
        txCount: stat.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  const incomeCategoryBreakdown: CategorySpendSummary[] = Array.from(
    byIncomeCategory.entries()
  )
    .map(([catId, stat]) => {
      const cat = catMap.get(catId);
      return {
        categoryId: catId,
        name: cat?.name ?? "Pemasukan Lainnya",
        budgetGroup: "savings" as BudgetGroup,
        amount: stat.amount,
        percentage: totalIncome > 0 ? Math.round((stat.amount / totalIncome) * 100) : 0,
        txCount: stat.count,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Health Score (0-100, 4 pillars x 25 pts)
  const { emergencyFundBalance, totalLiabilities } = computeAccountTotals(
    accounts,
    [],
    debts
  );
  const targetSavingsPct = Math.max(1, profile.target_savings_pct);
  const savingsPillar =
    totalIncome > 0
      ? Math.min(25, Math.round((actualSavingsPct / targetSavingsPct) * 25))
      : 0;

  const efTarget =
    profile.emergency_fund_manual_target ??
    Math.max(1, totalExpense) * profile.emergency_fund_months;
  const efMonthsCovered =
    totalExpense > 0 ? Number((emergencyFundBalance / totalExpense).toFixed(1)) : 0;
  const efPillar = Math.min(25, Math.round((emergencyFundBalance / efTarget) * 25));

  const debtRatio = totalIncome > 0 ? (totalLiabilities / totalIncome) * 100 : 0;
  const debtPillar =
    totalLiabilities <= 0
      ? 25
      : totalIncome <= 0
        ? 0
        : debtRatio <= 30
          ? 25
          : debtRatio >= 60
            ? 0
            : Math.round(((60 - debtRatio) / 30) * 25);

  const periodFirst = `${monthPrefix}-01`;
  const monthBudgets = budgets.filter((b) => b.period_month === periodFirst);
  let budgetPillar = 15;
  if (monthBudgets.length > 0) {
    const withinCount = monthBudgets.filter((b) => {
      const spent = byCategory.get(b.category_id)?.amount ?? 0;
      return spent <= b.limit_amount;
    }).length;
    budgetPillar = Math.round((withinCount / monthBudgets.length) * 25);
  }

  const healthScore = Math.min(100, savingsPillar + efPillar + debtPillar + budgetPillar);

  const tips: string[] = [];
  if (categoryBreakdown[0]) {
    tips.push(
      `Pos terbesar bulan ini adalah ${categoryBreakdown[0].name} (${categoryBreakdown[0].percentage}% dari pengeluaran).`
    );
  }
  if (actualWantsPct > profile.target_wants_pct) {
    tips.push(
      `Porsi Keinginan (${actualWantsPct}%) melewati target ${profile.target_wants_pct}%.`
    );
  } else {
    tips.push(
      `Porsi Keinginan (${actualWantsPct}%) masih aman di bawah target ${profile.target_wants_pct}%.`
    );
  }
  if (efMonthsCovered < profile.emergency_fund_months) {
    tips.push(
      `Dana darurat saat ini cukup untuk ~${efMonthsCovered} bulan dari target ${profile.emergency_fund_months} bulan.`
    );
  }

  return {
    monthTxs,
    totalIncome,
    totalExpense,
    netCashflow: totalIncome - totalExpense,
    categoryBreakdown,
    incomeCategoryBreakdown,
    byDay,
    groupTotals,
    actualNeedsPct,
    actualWantsPct,
    actualSavingsPct,
    healthScore,
    efTarget,
    efMonthsCovered,
    pillars: {
      savingsPillar,
      efPillar,
      debtPillar,
      budgetPillar,
      hasBudgets: monthBudgets.length > 0,
    },
    tips,
  };
}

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
] as const;

const DAY_MS = 86_400_000;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function toUtcYmd(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export interface CashflowPoint {
  dateKey: string;
  label: string;
  fullLabel?: string;
  income: number;
  expense: number;
  net?: number;
  cumulativeNet?: number;
  txCount?: number;
}

/**
 * Full continuous daily cashflow series (day 01..daysInMonth) for an anchor YYYY-MM month.
 * Includes zero-activity days so Time Series (Area/Line) charts render an accurate timeline.
 */
export function computeDailyCashflowSeries(
  transactions: Transaction[],
  timeZone: string,
  anchorMonth: string // YYYY-MM
): CashflowPoint[] {
  const [yStr, mStr] = anchorMonth.split("-");
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonthIndex = (Number(mStr) || 1) - 1;
  const daysInMonth = new Date(Date.UTC(baseYear, baseMonthIndex + 1, 0)).getUTCDate();
  const monthShort = SHORT_MONTHS_ID[baseMonthIndex] ?? "JAN";

  const buckets = new Map<
    string,
    { label: string; fullLabel: string; income: number; expense: number; txCount: number }
  >();
  const orderedKeys: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = pad2(d);
    const key = `${baseYear}-${pad2(baseMonthIndex + 1)}-${dayStr}`;
    orderedKeys.push(key);
    buckets.set(key, {
      label: dayStr,
      fullLabel: `${dayStr} ${monthShort} ${baseYear}`,
      income: 0,
      expense: 0,
      txCount: 0,
    });
  }

  for (const tx of transactions) {
    const dKey = toLocalDateKey(tx.occurred_at, timeZone);
    const bucket = buckets.get(dKey);
    if (!bucket) continue;
    const inc = effectiveIncomeAmount(tx);
    const exp = effectiveExpenseAmount(tx);
    if (inc > 0 || exp > 0) {
      bucket.income += inc;
      bucket.expense += exp;
      bucket.txCount += 1;
    }
  }

  let runningNet = 0;
  return orderedKeys.map((dateKey) => {
    const b = buckets.get(dateKey)!;
    const net = b.income - b.expense;
    runningNet += net;
    return {
      dateKey,
      label: b.label,
      fullLabel: b.fullLabel,
      income: b.income,
      expense: b.expense,
      net,
      cumulativeNet: runningNet,
      txCount: b.txCount,
    };
  });
}

/**
 * Rolling Mon–Sun weekly cashflow series ending on the week containing the end of anchorMonth.
 */
export function computeWeeklyCashflowTrend(
  transactions: Transaction[],
  timeZone: string,
  anchorMonth: string, // YYYY-MM
  weeksCount = 12
): CashflowPoint[] {
  const [yStr, mStr] = anchorMonth.split("-");
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonthIndex = (Number(mStr) || 1) - 1;

  const endOfMonthUtc = new Date(Date.UTC(baseYear, baseMonthIndex + 1, 0));
  const endDow = (endOfMonthUtc.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  const lastWeekMondayMs = endOfMonthUtc.getTime() - endDow * DAY_MS;

  const buckets = new Map<
    string,
    { label: string; fullLabel: string; income: number; expense: number; txCount: number }
  >();
  const orderedKeys: string[] = [];

  for (let offset = weeksCount - 1; offset >= 0; offset--) {
    const startUtc = new Date(lastWeekMondayMs - offset * 7 * DAY_MS);
    const endUtc = new Date(startUtc.getTime() + 6 * DAY_MS);
    const key = toUtcYmd(startUtc);
    const sDay = pad2(startUtc.getUTCDate());
    const sMon = SHORT_MONTHS_ID[startUtc.getUTCMonth()];
    const eDay = pad2(endUtc.getUTCDate());
    const eMon = SHORT_MONTHS_ID[endUtc.getUTCMonth()];
    orderedKeys.push(key);
    buckets.set(key, {
      label: `${sDay} ${sMon}`,
      fullLabel: `${sDay} ${sMon} – ${eDay} ${eMon} ${endUtc.getUTCFullYear()}`,
      income: 0,
      expense: 0,
      txCount: 0,
    });
  }

  for (const tx of transactions) {
    const dKey = toLocalDateKey(tx.occurred_at, timeZone);
    const [ty, tm, td] = dKey.split("-").map(Number);
    if (!ty || !tm || !td) continue;
    const txUtc = new Date(Date.UTC(ty, tm - 1, td));
    const dow = (txUtc.getUTCDay() + 6) % 7;
    const mondayKey = toUtcYmd(new Date(txUtc.getTime() - dow * DAY_MS));
    const bucket = buckets.get(mondayKey);
    if (!bucket) continue;
    const inc = effectiveIncomeAmount(tx);
    const exp = effectiveExpenseAmount(tx);
    if (inc > 0 || exp > 0) {
      bucket.income += inc;
      bucket.expense += exp;
      bucket.txCount += 1;
    }
  }

  let runningNet = 0;
  return orderedKeys.map((dateKey) => {
    const b = buckets.get(dateKey)!;
    const net = b.income - b.expense;
    runningNet += net;
    return {
      dateKey,
      label: b.label,
      fullLabel: b.fullLabel,
      income: b.income,
      expense: b.expense,
      net,
      cumulativeNet: runningNet,
      txCount: b.txCount,
    };
  });
}

export function computeMonthlyCashflowTrend(
  transactions: Transaction[],
  timeZone: string,
  anchorMonth: string, // YYYY-MM
  monthsCount = 6
): CashflowPoint[] {
  const [yStr, mStr] = anchorMonth.split("-");
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonthIndex = (Number(mStr) || 1) - 1;

  const buckets = new Map<
    string,
    { label: string; fullLabel: string; income: number; expense: number; txCount: number }
  >();
  const orderedKeys: string[] = [];

  for (let offset = monthsCount - 1; offset >= 0; offset--) {
    const d = new Date(Date.UTC(baseYear, baseMonthIndex - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const key = getMonthKey(y, m);
    const mShort = SHORT_MONTHS_ID[m];
    const label = monthsCount > 6 ? `${mShort} '${String(y).slice(2)}` : mShort;
    orderedKeys.push(key);
    buckets.set(key, {
      label,
      fullLabel: `${mShort} ${y}`,
      income: 0,
      expense: 0,
      txCount: 0,
    });
  }

  for (const tx of transactions) {
    const mKey = toLocalDateKey(tx.occurred_at, timeZone).slice(0, 7);
    const bucket = buckets.get(mKey);
    if (!bucket) continue;
    const inc = effectiveIncomeAmount(tx);
    const exp = effectiveExpenseAmount(tx);
    if (inc > 0 || exp > 0) {
      bucket.income += inc;
      bucket.expense += exp;
      bucket.txCount += 1;
    }
  }

  let runningNet = 0;
  return orderedKeys.map((dateKey) => {
    const b = buckets.get(dateKey)!;
    const net = b.income - b.expense;
    runningNet += net;
    return {
      dateKey,
      label: b.label,
      fullLabel: b.fullLabel,
      income: b.income,
      expense: b.expense,
      net,
      cumulativeNet: runningNet,
      txCount: b.txCount,
    };
  });
}
