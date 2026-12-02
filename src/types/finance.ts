export type AccountType = "cash" | "bank" | "ewallet" | "savings" | "credit_card";
export type BudgetGroup = "needs" | "wants" | "savings";
export type CategoryType = "income" | "expense";
export type TransactionType = "income" | "expense" | "transfer";
export type TransactionSource =
  | "web"
  | "web_ai"
  | "telegram_text"
  | "telegram_receipt"
  | "recurring";

export type GoalStatus = "active" | "completed" | "cancelled";
export type WishlistPriority = "high" | "medium" | "low";
export type WishlistStatus = "planned" | "converted_to_goal" | "purchased";
export type AssetType =
  | "reksadana"
  | "saham"
  | "emas"
  | "deposito"
  | "sbn"
  | "kripto"
  | "lainnya";
export type InvestmentActionType = "buy" | "sell" | "valuation_update";
export type DebtDirection = "debt" | "receivable";
export type DebtStatus = "open" | "partial" | "paid";
export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface UserProfile {
  id: string;
  username: string;
  full_name: string;
  email: string;
  currency: string;
  timezone: string;
  payday: number;
  emergency_fund_months: number;
  emergency_fund_manual_target: number | null;
  target_needs_pct: number;
  target_wants_pct: number;
  target_savings_pct: number;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  balance: number;
  credit_limit: number | null;
  billing_day: number | null;
  due_day: number | null;
  is_emergency_fund: boolean;
  is_archived: boolean;
  sort_order: number;
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  budget_group: BudgetGroup | null;
  icon: string;
  is_default: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  amount: number;
  split_receivable_total: number;
  is_debt_settlement: boolean;
  is_investment_flow: boolean;
  merchant: string;
  note: string;
  receipt_path: string | null;
  source: TransactionSource;
  occurred_at: string;
}

export interface MonthlyBudget {
  id: string;
  category_id: string;
  period_month: string; // YYYY-MM-01
  limit_amount: number;
}

export interface Goal {
  id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  linked_account_id: string | null;
  status: GoalStatus;
  sort_order: number;
  created_at?: string;
}

export interface WishlistItem {
  id: string;
  title: string;
  estimated_price: number;
  priority: WishlistPriority;
  sort_order: number;
  product_url: string;
  notes: string;
  status: WishlistStatus;
  goal_id: string | null;
  transaction_id: string | null;
  created_at?: string;
}

export type MarketProvider =
  | "manual"
  | "yahoo"
  | "coingecko"
  | "indodax"
  | "gold_idr"
  | "n8n_custom";

export interface Investment {
  id: string;
  name: string;
  asset_type: AssetType;
  cost_basis: number;
  current_value: number;
  sort_order: number;
  notes: string;
  ticker?: string | null;
  market_provider?: MarketProvider;
  units?: number | null;
  updated_at?: string;
}

export interface Debt {
  id: string;
  direction: DebtDirection;
  counterparty: string;
  total_amount: number;
  remaining_amount: number;
  start_date: string;
  due_date: string | null;
  status: DebtStatus;
  origin_transaction_id: string | null;
  note: string;
  created_at?: string;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  amount: number;
  transaction_id: string | null;
  paid_at: string;
  note: string;
}

export interface RecurringRule {
  id: string;
  title: string;
  type: TransactionType;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  amount: number;
  frequency: RecurringFrequency;
  day_of_month: number | null;
  next_run_date: string;
  last_run_date: string | null;
  auto_create: boolean;
  is_active: boolean;
}

export interface SplitShareInput {
  counterparty: string;
  amount: number;
  due_date?: string | null;
}

export interface TelegramLinkInfo {
  telegram_username: string;
  notify_reminders: boolean;
  notify_weekly_digest: boolean;
  notify_monthly_digest: boolean;
  linked_at: string;
}

export interface TelegramLinkCode {
  code: string;
  expires_at: string;
}

export type WidgetSize = "sm" | "md" | "lg" | "full";

export type DashboardWidgetId =
  | "net_worth_kpi"
  | "quick_add_ai"
  | "top_spending"
  | "cashflow_chart"
  | "expense_category_bar"
  | "category_donut"
  | "health_score"
  | "accounts_strip"
  | "mini_calendar"
  | "emergency_fund"
  | "goals_progress"
  | "debts_summary"
  | "recent_transactions"
  | "finance_notes";

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  visible: boolean;
  size: WidgetSize;
  order: number;
}

export interface DashboardLayoutData {
  version: number;
  widgets: DashboardWidgetConfig[];
  quickNote: string;
}

export interface WorkspaceSnapshot {
  mode: "supabase" | "preview";
  profile: UserProfile;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: MonthlyBudget[];
  goals: Goal[];
  wishlist: WishlistItem[];
  investments: Investment[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  recurringRules: RecurringRule[];
  telegramLink: TelegramLinkInfo | null;
  dashboardLayout: DashboardLayoutData;
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: "Tunai",
  bank: "Rekening Bank",
  ewallet: "E-Wallet",
  savings: "Tabungan",
  credit_card: "Kartu Kredit",
};

export const BUDGET_GROUP_LABELS: Record<BudgetGroup, string> = {
  needs: "Kebutuhan (Needs)",
  wants: "Keinginan (Wants)",
  savings: "Tabungan & Investasi",
};

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  reksadana: "Reksa Dana",
  saham: "Saham",
  emas: "Emas",
  deposito: "Deposito",
  sbn: "SBN / Obligasi",
  kripto: "Kripto",
  lainnya: "Lainnya",
};

export const MARKET_PROVIDER_LABELS: Record<MarketProvider, string> = {
  manual: "Manual",
  yahoo: "Yahoo Finance (IDX/US)",
  coingecko: "CoinGecko (Kripto)",
  indodax: "Indodax (IDR)",
  gold_idr: "Emas Spot (IDR/gr)",
  n8n_custom: "Custom API (n8n)",
};

export const PRIORITY_LABELS: Record<WishlistPriority, string> = {
  high: "Prioritas Tinggi",
  medium: "Prioritas Sedang",
  low: "Prioritas Rendah",
};

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: "Harian",
  weekly: "Mingguan",
  monthly: "Bulanan",
  yearly: "Tahunan",
};
