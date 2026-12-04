"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@clerk/nextjs";
import {
  archiveAccountAction,
  contributeGoalAction,
  convertWishlistToGoalAction,
  createAccountAction,
  createCategoryAction,
  createDebtAction,
  createGoalAction,
  createInvestmentAction,
  createRecurringRuleAction,
  createWishlistAction,
  deleteAccountAction,
  deleteBudgetAction,
  deleteCategoryAction,
  deleteDebtAction,
  deleteGoalAction,
  deleteInvestmentAction,
  deleteRecurringRuleAction,
  deleteTransactionAction,
  deleteUserAccountAction,
  deleteWishlistAction,
  discardReceiptDraftAction,
  executeRecurringNowAction,
  fetchLiveSyncSnapshotAction,
  generateTelegramLinkCodeAction,
  getReceiptSignedUrlAction,
  moveWishlistAction,
  payDebtAction,
  purchaseWishlistAction,
  recordInvestmentTxAction,
  recordSplitBillAction,
  recordTransactionAction,
  reorderAccountsAction,
  reorderGoalsAction,
  saveDashboardLayoutAction,
  toggleRecurringRuleAction,
  unlinkTelegramAction,
  updateAccountAction,
  updateCategoryAction,
  updateDebtAction,
  updateGoalAction,
  updateInvestmentMarketAction,
  updateProfileAction,
  updateRecurringRuleAction,
  updateTelegramPrefsAction,
  updateTransactionAction,
  updateWishlistAction,
  upsertBudgetAction,
} from "@/app/(app)/actions";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_DASHBOARD_LAYOUT,
  sanitizeDashboardLayout,
} from "@/lib/dashboard-layout";
import { formatIDR } from "@/lib/format";
import type {
  Account,
  AccountType,
  AssetType,
  BudgetGroup,
  Category,
  CategoryType,
  DashboardLayoutData,
  Debt,
  DebtDirection,
  DebtPayment,
  Goal,
  Investment,
  InvestmentActionType,
  MarketProvider,
  MonthlyBudget,
  RecurringFrequency,
  RecurringRule,
  SplitShareInput,
  TelegramLinkCode,
  TelegramLinkInfo,
  Transaction,
  TransactionSource,
  TransactionType,
  UserProfile,
  WishlistItem,
  WishlistPriority,
  WorkspaceSnapshot,
} from "@/types/finance";

const PREVIEW_STORAGE_KEY = "dompetku_preview_workspace_v2";
const PRIVACY_STORAGE_KEY = "dompetku_privacy_mode_v1";

function applyBalanceLocally(
  accounts: Account[],
  type: TransactionType,
  accountId: string,
  toAccountId: string | null,
  amount: number,
  sign: 1 | -1
): Account[] {
  const delta = amount * sign;
  return accounts.map((acc) => {
    if (type === "income" && acc.id === accountId) {
      return {
        ...acc,
        balance: acc.type === "credit_card" ? acc.balance - delta : acc.balance + delta,
      };
    }
    if (type === "expense" && acc.id === accountId) {
      return {
        ...acc,
        balance: acc.type === "credit_card" ? acc.balance + delta : acc.balance - delta,
      };
    }
    if (type === "transfer") {
      if (acc.id === accountId) {
        return { ...acc, balance: acc.balance - delta };
      }
      if (acc.id === toAccountId) {
        return {
          ...acc,
          balance: acc.type === "credit_card" ? acc.balance - delta : acc.balance + delta,
        };
      }
    }
    return acc;
  });
}

function advanceDate(dateStr: string, freq: RecurringFrequency, dayOfMonth: number | null): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (freq === "daily") dt.setDate(dt.getDate() + 1);
  else if (freq === "weekly") dt.setDate(dt.getDate() + 7);
  else if (freq === "yearly") dt.setFullYear(dt.getFullYear() + 1);
  else {
    const targetMonth = m; // next month (0-indexed)
    const targetYear = targetMonth > 11 ? y + 1 : y;
    const normMonth = targetMonth % 12;
    const maxDay = new Date(targetYear, normMonth + 1, 0).getDate();
    const clampedDay = Math.min(dayOfMonth ?? d, maxDay);
    return `${targetYear}-${String(normMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
  }
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, "0");
  const nd = String(dt.getDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

interface WorkspaceContextValue {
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
  privacyMode: boolean;
  togglePrivacyMode: () => void;
  formatMoney: (amount: number) => string;
  notify: (msg: string) => void;

  // Fase 1 Mutations
  addAccount: (input: {
    name: string;
    type: AccountType;
    initial_balance: number;
    credit_limit: number | null;
    billing_day: number | null;
    due_day: number | null;
    is_emergency_fund: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  editAccount: (input: {
    id: string;
    name: string;
    credit_limit: number | null;
    billing_day: number | null;
    due_day: number | null;
    is_emergency_fund: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleArchiveAccount: (id: string, archived: boolean) => Promise<void>;
  removeAccount: (
    id: string,
    force?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  reorderAccounts: (orderedIds: string[]) => Promise<void>;

  addTransaction: (input: {
    type: TransactionType;
    account_id: string;
    to_account_id: string | null;
    category_id: string | null;
    amount: number;
    merchant: string;
    note: string;
    occurred_at: string;
    receipt_path?: string | null;
    source?: TransactionSource;
    metadata?: Record<string, unknown>;
  }) => Promise<{ ok: boolean; error?: string }>;
  discardReceiptDraft: (receiptPath: string) => Promise<void>;
  getReceiptImageUrl: (
    receiptPath: string
  ) => Promise<{ ok: boolean; url?: string; error?: string }>;
  openReceiptImage: (receiptPath: string) => Promise<void>;
  generateTelegramCode: () => Promise<TelegramLinkCode | null>;
  updateTelegramPrefs: (prefs: {
    notify_reminders: boolean;
    notify_weekly_digest: boolean;
    notify_monthly_digest: boolean;
  }) => Promise<void>;
  unlinkTelegram: () => Promise<void>;
  simulatePreviewTelegramLink: (username: string) => void;
  addSplitBill: (input: {
    account_id: string;
    category_id: string | null;
    total_amount: number;
    merchant: string;
    note: string;
    occurred_at: string;
    shares: SplitShareInput[];
  }) => Promise<{ ok: boolean; error?: string }>;
  editTransaction: (input: {
    id: string;
    type: TransactionType;
    account_id: string;
    to_account_id: string | null;
    category_id: string | null;
    amount: number;
    merchant: string;
    note: string;
    occurred_at: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  removeTransaction: (id: string) => Promise<void>;

  addCategory: (input: {
    name: string;
    type: CategoryType;
    budget_group: BudgetGroup | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  editCategory: (input: {
    id: string;
    name: string;
    budget_group: BudgetGroup | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  removeCategory: (id: string) => Promise<void>;
  saveBudget: (input: {
    category_id: string;
    period_month: string;
    limit_amount: number;
  }) => Promise<void>;
  removeBudget: (id: string) => Promise<void>;
  saveProfile: (input: Partial<UserProfile>) => Promise<{ ok: boolean; error?: string }>;
  deleteUserAccount: (confirmText: string) => Promise<{ ok: boolean; error?: string }>;
  updateDashboardLayout: (next: DashboardLayoutData) => void;
  resetDashboardLayout: () => void;

  // Fase 2 Mutations
  addGoal: (input: {
    title: string;
    target_amount: number;
    deadline: string | null;
    linked_account_id: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  editGoal: (input: {
    id: string;
    title: string;
    target_amount: number;
    deadline: string | null;
    linked_account_id: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  contributeGoal: (input: {
    goal_id: string;
    amount: number;
    source_account_id: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  removeGoal: (id: string) => Promise<void>;
  reorderGoals: (orderedIds: string[]) => Promise<void>;

  addWishlistItem: (input: {
    title: string;
    estimated_price: number;
    priority: WishlistPriority;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  editWishlistItem: (input: {
    id: string;
    title: string;
    estimated_price: number;
    priority: WishlistPriority;
    notes: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  moveWishlistItems: (
    nextList: WishlistItem[]
  ) => Promise<void>;
  convertWishlistToGoal: (
    wishlistId: string,
    deadline: string | null
  ) => Promise<void>;
  purchaseWishlistItem: (
    wishlistId: string,
    accountId: string,
    categoryId: string | null
  ) => Promise<void>;
  removeWishlistItem: (id: string) => Promise<void>;

  addInvestment: (input: {
    name: string;
    asset_type: AssetType;
    initial_amount: number;
    account_id: string | null;
    notes: string;
    ticker?: string | null;
    market_provider?: MarketProvider;
    units?: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateInvestmentMarket: (input: {
    id: string;
    ticker: string | null;
    market_provider: MarketProvider;
    units: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  recordInvestmentTx: (input: {
    investment_id: string;
    action: InvestmentActionType;
    amount: number;
    account_id: string | null;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  removeInvestment: (id: string) => Promise<void>;

  addDebt: (input: {
    direction: DebtDirection;
    counterparty: string;
    amount: number;
    start_date: string;
    due_date: string | null;
    note: string;
    account_id: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  editDebt: (input: {
    id: string;
    counterparty: string;
    due_date: string | null;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  payDebt: (input: {
    debt_id: string;
    amount: number;
    account_id: string | null;
    create_tx: boolean;
    note: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  removeDebt: (id: string) => Promise<void>;

  addRecurringRule: (input: {
    title: string;
    type: TransactionType;
    account_id: string;
    to_account_id: string | null;
    category_id: string | null;
    amount: number;
    frequency: RecurringFrequency;
    day_of_month: number | null;
    next_run_date: string;
    auto_create: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  editRecurringRule: (input: {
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
    auto_create: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleRecurringRule: (
    id: string,
    patch: { is_active?: boolean; auto_create?: boolean }
  ) => Promise<void>;
  executeRecurringNow: (id: string) => Promise<void>;
  removeRecurringRule: (id: string) => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
const WorkspaceToastContext = createContext<string | null>(null);

export function WorkspaceProvider({
  initial,
  children,
}: {
  initial: WorkspaceSnapshot;
  children: ReactNode;
}) {
  const [profile, setProfile] = useState<UserProfile>(initial.profile);
  const [accounts, setAccounts] = useState<Account[]>(initial.accounts);
  const [categories, setCategories] = useState<Category[]>(initial.categories);
  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [budgets, setBudgets] = useState<MonthlyBudget[]>(initial.budgets);
  const [goals, setGoals] = useState<Goal[]>(initial.goals);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(initial.wishlist);
  const [investments, setInvestments] = useState<Investment[]>(initial.investments);
  const [debts, setDebts] = useState<Debt[]>(initial.debts);
  const [debtPayments, setDebtPayments] = useState<DebtPayment[]>(initial.debtPayments);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>(
    initial.recurringRules
  );
  const [telegramLink, setTelegramLink] = useState<TelegramLinkInfo | null>(
    initial.telegramLink
  );
  const [dashboardLayout, setDashboardLayout] = useState<DashboardLayoutData>(
    initial.dashboardLayout
  );
  const [privacyMode, setPrivacyMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [hydratedPreview, setHydratedPreview] = useState(initial.mode !== "preview");

  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const layoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncInFlightRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const lastSyncAtRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (syncDebounceRef.current) {
        clearTimeout(syncDebounceRef.current);
        syncDebounceRef.current = null;
      }
    };
  }, []);

  const runLiveSync = useCallback(async () => {
    if (initial.mode !== "supabase") return;
    if (syncInFlightRef.current) {
      syncQueuedRef.current = true;
      return;
    }
    syncInFlightRef.current = true;
    try {
      do {
        syncQueuedRef.current = false;
        const res = await fetchLiveSyncSnapshotAction();
        if (!isMountedRef.current) return;
        if (res.ok) {
          lastSyncAtRef.current = Date.now();
          setAccounts(res.data.accounts);
          setCategories(res.data.categories);
          setTransactions(res.data.transactions);
          setBudgets(res.data.budgets);
          setGoals(res.data.goals);
          setWishlist(res.data.wishlist);
          setInvestments(res.data.investments);
          setDebts(res.data.debts);
          setDebtPayments(res.data.debtPayments);
          setRecurringRules(res.data.recurringRules);
          setTelegramLink(res.data.telegramLink);
        }
      } while (syncQueuedRef.current && isMountedRef.current);
    } catch {
      // Ignore transient sync errors so UI remains responsive
    } finally {
      syncInFlightRef.current = false;
    }
  }, [initial.mode]);

  useEffect(() => {
    if (initial.mode !== "supabase" || !profile.id) return;

    let cancelled = false;
    let supabaseClient: ReturnType<typeof createClient> | null = null;
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;

    const scheduleSync = () => {
      if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
      syncDebounceRef.current = setTimeout(() => {
        syncDebounceRef.current = null;
        void runLiveSync();
      }, 450);
    };

    const setupRealtime = async () => {
      try {
        const client = createClient(() => getTokenRef.current());
        if (cancelled) return;
        supabaseClient = client;
        try {
          await client.realtime.setAuth();
        } catch {
          // Continue even if initial setAuth fails transiently
        }
        if (cancelled) return;

        const filter = `user_id=eq.${profile.id}`;
        channel = client
          .channel(`dompetku-live-sync-${profile.id}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "transactions", filter },
            scheduleSync
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "accounts", filter },
            scheduleSync
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "recurring_rules", filter },
            scheduleSync
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "telegram_links", filter },
            scheduleSync
          )
          .subscribe();
      } catch {
        // Missing or unavailable Realtime configuration must never crash the app
      }
    };

    void setupRealtime();

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastSyncAtRef.current < 5000) return;
      lastSyncAtRef.current = now;
      void runLiveSync();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (syncDebounceRef.current) {
        clearTimeout(syncDebounceRef.current);
        syncDebounceRef.current = null;
      }
      if (supabaseClient && channel) {
        try {
          void supabaseClient.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [initial.mode, profile.id, runLiveSync]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const savedPrivacy = localStorage.getItem(PRIVACY_STORAGE_KEY);
        if (savedPrivacy === "1") setPrivacyMode(true);

        if (initial.mode === "preview") {
          const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<WorkspaceSnapshot>;
            if (parsed.profile) {
              const savedProfile = parsed.profile;
              setProfile((prev) => ({
                ...prev,
                ...savedProfile,
                username: savedProfile.username || prev.username,
              }));
            }
            if (Array.isArray(parsed.accounts)) setAccounts(parsed.accounts);
            if (Array.isArray(parsed.categories)) setCategories(parsed.categories);
            if (Array.isArray(parsed.transactions)) setTransactions(parsed.transactions);
            if (Array.isArray(parsed.budgets)) setBudgets(parsed.budgets);
            if (Array.isArray(parsed.goals)) setGoals(parsed.goals);
            if (Array.isArray(parsed.wishlist)) setWishlist(parsed.wishlist);
            if (Array.isArray(parsed.investments)) setInvestments(parsed.investments);
            if (Array.isArray(parsed.debts)) setDebts(parsed.debts);
            if (Array.isArray(parsed.debtPayments)) setDebtPayments(parsed.debtPayments);
            if (Array.isArray(parsed.recurringRules)) setRecurringRules(parsed.recurringRules);
            if (parsed.telegramLink !== undefined) setTelegramLink(parsed.telegramLink);
            if (parsed.dashboardLayout) {
              setDashboardLayout(sanitizeDashboardLayout(parsed.dashboardLayout));
            }
          }
          setHydratedPreview(true);
        }
      } catch {
        setHydratedPreview(true);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [initial.mode]);

  useEffect(() => {
    if (initial.mode !== "preview" || !hydratedPreview) return;
    try {
      const snapshot: WorkspaceSnapshot = {
        mode: "preview",
        profile,
        accounts,
        categories,
        transactions,
        budgets,
        goals,
        wishlist,
        investments,
        debts,
        debtPayments,
        recurringRules,
        telegramLink,
        dashboardLayout,
      };
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
  }, [
    initial.mode,
    hydratedPreview,
    profile,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    wishlist,
    investments,
    debts,
    debtPayments,
    recurringRules,
    telegramLink,
    dashboardLayout,
  ]);

  const togglePrivacyMode = useCallback(() => {
    setPrivacyMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const formatMoney = useCallback(
    (amount: number) => (privacyMode ? "Rp ••••••" : formatIDR(amount)),
    [privacyMode]
  );

  // Fase 1 Mutations
  const addAccount: WorkspaceContextValue["addAccount"] = async (input) => {
    if (initial.mode === "supabase") {
      const res = await createAccountAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setAccounts((prev) => [...prev, res.data]);
      notify(`Akun "${res.data.name}" ditambahkan.`);
      return { ok: true };
    }

    const created: Account = {
      id: `acc-${Date.now()}`,
      name: input.name.trim(),
      type: input.type,
      balance: Math.round(input.initial_balance),
      credit_limit: input.type === "credit_card" ? input.credit_limit : null,
      billing_day: input.type === "credit_card" ? input.billing_day : null,
      due_day: input.type === "credit_card" ? input.due_day : null,
      is_emergency_fund:
        input.type === "credit_card" ? false : input.is_emergency_fund,
      is_archived: false,
      sort_order: accounts.length,
    };
    setAccounts((prev) => [...prev, created]);
    notify(`Akun "${created.name}" ditambahkan.`);
    return { ok: true };
  };

  const editAccount: WorkspaceContextValue["editAccount"] = async (input) => {
    const target = accounts.find((a) => a.id === input.id);
    if (!target) return { ok: false, error: "Akun tidak ditemukan." };

    const cleanName = input.name.trim();
    if (!cleanName) return { ok: false, error: "Nama akun wajib diisi." };

    const isCC = target.type === "credit_card";
    const nextCreditLimit =
      isCC && input.credit_limit !== null ? Math.round(input.credit_limit) : null;
    if (isCC && (!nextCreditLimit || nextCreditLimit <= 0)) {
      return { ok: false, error: "Limit kartu kredit harus lebih dari 0." };
    }

    if (initial.mode === "supabase") {
      const res = await updateAccountAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setAccounts((prev) => prev.map((a) => (a.id === input.id ? res.data : a)));
      notify(`Akun "${res.data.name}" diperbarui.`);
      return { ok: true };
    }

    const clampDay = (v: number | null) =>
      v !== null && Number.isFinite(v) ? Math.min(31, Math.max(1, Math.round(v))) : null;

    setAccounts((prev) =>
      prev.map((a) =>
        a.id === input.id
          ? {
              ...a,
              name: cleanName,
              credit_limit: isCC ? nextCreditLimit : null,
              billing_day: isCC ? clampDay(input.billing_day) : null,
              due_day: isCC ? clampDay(input.due_day) : null,
              is_emergency_fund: isCC ? false : Boolean(input.is_emergency_fund),
            }
          : a
      )
    );
    notify(`Akun "${cleanName}" diperbarui.`);
    return { ok: true };
  };

  const toggleArchiveAccount = async (id: string, archived: boolean) => {
    setAccounts((prev) =>
      prev.map((a) => (a.id === id ? { ...a, is_archived: archived } : a))
    );
    if (initial.mode === "supabase") {
      const res = await archiveAccountAction(id, archived);
      if (!res.ok) notify(res.error);
    }
    notify(archived ? "Akun diarsipkan." : "Akun diaktifkan kembali.");
  };

  const removeAccount: WorkspaceContextValue["removeAccount"] = async (
    id,
    force = false
  ) => {
    const targetAcc = accounts.find((a) => a.id === id);
    if (!targetAcc) return { ok: false, error: "Akun tidak ditemukan." };

    const relatedTxs = transactions.filter(
      (t) => t.account_id === id || t.to_account_id === id
    );
    const relatedRules = recurringRules.filter(
      (r) => r.account_id === id || r.to_account_id === id
    );

    if (initial.mode === "supabase") {
      const res = await deleteAccountAction(id, force);
      if (!res.ok) return { ok: false, error: res.error };
    } else if ((relatedTxs.length > 0 || relatedRules.length > 0) && !force) {
      return {
        ok: false,
        error: `Akun ini masih dipakai oleh ${relatedTxs.length} transaksi dan ${relatedRules.length} aturan rutin.`,
      };
    }

    setAccounts((prev) => {
      let next = prev;
      for (const tx of relatedTxs) {
        if (tx.type === "transfer") {
          next = applyBalanceLocally(
            next,
            tx.type,
            tx.account_id,
            tx.to_account_id,
            tx.amount,
            -1
          );
        }
      }
      return next.filter((a) => a.id !== id);
    });
    if (relatedTxs.length > 0) {
      const removedIds = new Set(relatedTxs.map((t) => t.id));
      setTransactions((prev) => prev.filter((t) => !removedIds.has(t.id)));
    }
    if (relatedRules.length > 0) {
      const removedRuleIds = new Set(relatedRules.map((r) => r.id));
      setRecurringRules((prev) => prev.filter((r) => !removedRuleIds.has(r.id)));
    }
    setGoals((prev) =>
      prev.map((g) => (g.linked_account_id === id ? { ...g, linked_account_id: null } : g))
    );

    notify(`Akun "${targetAcc.name}" dihapus permanen.`);
    return { ok: true };
  };

  const deleteUserAccount: WorkspaceContextValue["deleteUserAccount"] = async (
    confirmText
  ) => {
    const expected = (profile.username ?? "").trim().toLowerCase() || "hapus";
    if (confirmText.trim().toLowerCase() !== expected) {
      return {
        ok: false,
        error: `Konfirmasi tidak cocok. Ketik "${expected}" untuk melanjutkan.`,
      };
    }

    if (initial.mode === "supabase") {
      const res = await deleteUserAccountAction(confirmText);
      if (!res.ok) return { ok: false, error: res.error };
    }

    try {
      localStorage.removeItem(PREVIEW_STORAGE_KEY);
      localStorage.removeItem(PRIVACY_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    return { ok: true };
  };

  const reorderAccounts = async (orderedIds: string[]) => {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    setAccounts((prev) =>
      [...prev]
        .map((a) => ({
          ...a,
          sort_order: orderMap.has(a.id) ? orderMap.get(a.id)! : a.sort_order,
        }))
        .sort((a, b) => a.sort_order - b.sort_order)
    );
    if (initial.mode === "supabase") {
      await reorderAccountsAction(orderedIds);
    }
  };

  const addTransaction: WorkspaceContextValue["addTransaction"] = async (input) => {
    if (input.type === "transfer") {
      const src = accounts.find((a) => a.id === input.account_id);
      if (src?.type === "credit_card") {
        return { ok: false, error: "Transfer tidak boleh bersumber dari kartu kredit." };
      }
      if (!input.to_account_id || input.to_account_id === input.account_id) {
        return { ok: false, error: "Pilih akun tujuan transfer yang berbeda." };
      }
    }

    if (initial.mode === "supabase") {
      const res = await recordTransactionAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setTransactions((prev) => [res.data, ...prev]);
      setAccounts((prev) =>
        applyBalanceLocally(
          prev,
          input.type,
          input.account_id,
          input.to_account_id,
          input.amount,
          1
        )
      );
      notify("Transaksi tersimpan ke Supabase.");
      return { ok: true };
    }

    const created: Transaction = {
      id: `tx-${Date.now()}`,
      type: input.type,
      account_id: input.account_id,
      to_account_id: input.type === "transfer" ? input.to_account_id : null,
      category_id: input.type === "transfer" ? null : input.category_id,
      amount: Math.round(input.amount),
      split_receivable_total: 0,
      is_debt_settlement: false,
      is_investment_flow: false,
      merchant: input.merchant.trim(),
      note: input.note.trim(),
      receipt_path: input.receipt_path ?? null,
      source: input.source ?? "web",
      occurred_at: input.occurred_at,
    };

    setTransactions((prev) => [created, ...prev]);
    setAccounts((prev) =>
      applyBalanceLocally(
        prev,
        created.type,
        created.account_id,
        created.to_account_id,
        created.amount,
        1
      )
    );
    notify("Transaksi berhasil dicatat.");
    return { ok: true };
  };

  const addSplitBill: WorkspaceContextValue["addSplitBill"] = async (input) => {
    const shareSum = input.shares.reduce((s, item) => s + Math.round(item.amount), 0);
    if (input.shares.length === 0 || shareSum <= 0 || shareSum >= input.total_amount) {
      return {
        ok: false,
        error: "Total porsi teman harus > 0 dan lebih kecil dari total tagihan.",
      };
    }

    if (initial.mode === "supabase") {
      const res = await recordSplitBillAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setTransactions((prev) => [res.data.tx, ...prev]);
      setDebts((prev) => [...res.data.debts, ...prev]);
      setAccounts((prev) =>
        applyBalanceLocally(prev, "expense", input.account_id, null, input.total_amount, 1)
      );
      notify(`Split bill dicatat + ${res.data.debts.length} piutang dibuat.`);
      return { ok: true };
    }

    const txId = `tx-split-${Date.now()}`;
    const createdTx: Transaction = {
      id: txId,
      type: "expense",
      account_id: input.account_id,
      to_account_id: null,
      category_id: input.category_id,
      amount: Math.round(input.total_amount),
      split_receivable_total: shareSum,
      is_debt_settlement: false,
      is_investment_flow: false,
      merchant: input.merchant.trim(),
      note: input.note.trim(),
      receipt_path: null,
      source: "web",
      occurred_at: input.occurred_at,
    };

    const newDebts: Debt[] = input.shares.map((s, idx) => ({
      id: `debt-split-${Date.now()}-${idx}`,
      direction: "receivable",
      counterparty: s.counterparty.trim() || "Teman",
      total_amount: Math.round(s.amount),
      remaining_amount: Math.round(s.amount),
      start_date: input.occurred_at.slice(0, 10),
      due_date: s.due_date || null,
      status: "open",
      origin_transaction_id: txId,
      note: `Split bill: ${input.merchant.trim() || input.note.trim()}`,
    }));

    setTransactions((prev) => [createdTx, ...prev]);
    setDebts((prev) => [...newDebts, ...prev]);
    setAccounts((prev) =>
      applyBalanceLocally(prev, "expense", input.account_id, null, createdTx.amount, 1)
    );
    notify(`Split bill dicatat + ${newDebts.length} piutang otomatis dibuat!`);
    return { ok: true };
  };

  const editTransaction: WorkspaceContextValue["editTransaction"] = async (input) => {
    const oldTx = transactions.find((t) => t.id === input.id);
    if (!oldTx) return { ok: false, error: "Transaksi tidak ditemukan." };

    if (input.type === "transfer") {
      const src = accounts.find((a) => a.id === input.account_id);
      if (src?.type === "credit_card") {
        return { ok: false, error: "Transfer tidak boleh bersumber dari kartu kredit." };
      }
      if (!input.to_account_id || input.to_account_id === input.account_id) {
        return { ok: false, error: "Pilih akun tujuan transfer yang berbeda." };
      }
    }

    if (initial.mode === "supabase") {
      const res = await updateTransactionAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setTransactions((prev) =>
        prev.map((t) => (t.id === input.id ? res.data : t))
      );
      setAccounts((prev) => {
        const reverted = applyBalanceLocally(
          prev,
          oldTx.type,
          oldTx.account_id,
          oldTx.to_account_id,
          oldTx.amount,
          -1
        );
        return applyBalanceLocally(
          reverted,
          res.data.type,
          res.data.account_id,
          res.data.to_account_id,
          res.data.amount,
          1
        );
      });
      notify("Transaksi diperbarui.");
      return { ok: true };
    }

    const updated: Transaction = {
      ...oldTx,
      type: input.type,
      account_id: input.account_id,
      to_account_id: input.type === "transfer" ? input.to_account_id : null,
      category_id: input.type === "transfer" ? null : input.category_id,
      amount: Math.round(input.amount),
      merchant: input.merchant.trim(),
      note: input.note.trim(),
      occurred_at: input.occurred_at,
    };

    setTransactions((prev) => prev.map((t) => (t.id === input.id ? updated : t)));
    setAccounts((prev) => {
      const reverted = applyBalanceLocally(
        prev,
        oldTx.type,
        oldTx.account_id,
        oldTx.to_account_id,
        oldTx.amount,
        -1
      );
      return applyBalanceLocally(
        reverted,
        updated.type,
        updated.account_id,
        updated.to_account_id,
        updated.amount,
        1
      );
    });
    notify("Transaksi diperbarui.");
    return { ok: true };
  };

  const removeTransaction = async (id: string) => {
    const target = transactions.find((t) => t.id === id);
    if (!target) return;

    if (initial.mode === "supabase") {
      const res = await deleteTransactionAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    setDebts((prev) => prev.filter((d) => d.origin_transaction_id !== id));
    setAccounts((prev) =>
      applyBalanceLocally(
        prev,
        target.type,
        target.account_id,
        target.to_account_id,
        target.amount,
        -1
      )
    );
    notify("Transaksi dihapus & saldo dikembalikan.");
  };

  const addCategory: WorkspaceContextValue["addCategory"] = async (input) => {
    if (initial.mode === "supabase") {
      const res = await createCategoryAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setCategories((prev) => [...prev, res.data]);
      notify(`Kategori "${res.data.name}" ditambahkan.`);
      return { ok: true };
    }

    const created: Category = {
      id: `cat-${Date.now()}`,
      name: input.name.trim(),
      type: input.type,
      budget_group: input.type === "expense" ? input.budget_group ?? "wants" : null,
      icon: "tag",
      is_default: false,
    };
    setCategories((prev) => [...prev, created]);
    notify(`Kategori "${created.name}" ditambahkan.`);
    return { ok: true };
  };

  const editCategory: WorkspaceContextValue["editCategory"] = async (input) => {
    const target = categories.find((c) => c.id === input.id);
    if (!target) return { ok: false, error: "Kategori tidak ditemukan." };

    const cleanName = input.name.trim();
    if (!cleanName) return { ok: false, error: "Nama kategori wajib diisi." };

    if (initial.mode === "supabase") {
      const res = await updateCategoryAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setCategories((prev) => prev.map((c) => (c.id === input.id ? res.data : c)));
      notify(`Kategori "${res.data.name}" diperbarui.`);
      return { ok: true };
    }

    const duplicate = categories.some(
      (c) =>
        c.id !== input.id &&
        c.type === target.type &&
        c.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: "Nama kategori tersebut sudah ada." };
    }

    setCategories((prev) =>
      prev.map((c) =>
        c.id === input.id
          ? {
              ...c,
              name: cleanName,
              budget_group: target.type === "expense" ? input.budget_group ?? "wants" : null,
            }
          : c
      )
    );
    notify(`Kategori "${cleanName}" diperbarui.`);
    return { ok: true };
  };

  const removeCategory = async (id: string) => {
    if (initial.mode === "supabase") {
      const res = await deleteCategoryAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setCategories((prev) => prev.filter((c) => c.id !== id));
    setBudgets((prev) => prev.filter((b) => b.category_id !== id));
    notify("Kategori dihapus.");
  };

  const saveBudget: WorkspaceContextValue["saveBudget"] = async (input) => {
    if (initial.mode === "supabase") {
      const res = await upsertBudgetAction(input);
      if (!res.ok) {
        notify(res.error);
        return;
      }
      setBudgets((prev) => {
        const exists = prev.some((b) => b.id === res.data.id);
        return exists
          ? prev.map((b) => (b.id === res.data.id ? res.data : b))
          : [...prev, res.data];
      });
      notify("Budget bulanan tersimpan.");
      return;
    }

    setBudgets((prev) => {
      const existing = prev.find(
        (b) =>
          b.category_id === input.category_id &&
          b.period_month === input.period_month
      );
      if (existing) {
        return prev.map((b) =>
          b.id === existing.id
            ? { ...b, limit_amount: Math.round(input.limit_amount) }
            : b
        );
      }
      return [
        ...prev,
        {
          id: `b-${Date.now()}`,
          category_id: input.category_id,
          period_month: input.period_month,
          limit_amount: Math.round(input.limit_amount),
        },
      ];
    });
    notify("Budget bulanan tersimpan.");
  };

  const removeBudget = async (id: string) => {
    if (initial.mode === "supabase") {
      const res = await deleteBudgetAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setBudgets((prev) => prev.filter((b) => b.id !== id));
    notify("Budget dihapus.");
  };

  const saveProfile: WorkspaceContextValue["saveProfile"] = async (input) => {
    const merged: UserProfile = { ...profile, ...input };
    if (
      merged.target_needs_pct +
        merged.target_wants_pct +
        merged.target_savings_pct !==
      100
    ) {
      return {
        ok: false,
        error: "Total rasio Needs + Wants + Savings harus tepat 100%.",
      };
    }

    if (initial.mode === "supabase") {
      const res = await updateProfileAction(merged);
      if (!res.ok) return { ok: false, error: res.error };
    }

    setProfile(merged);
    notify("Pengaturan profil tersimpan.");
    return { ok: true };
  };

  const updateDashboardLayout = useCallback(
    (next: DashboardLayoutData) => {
      const safe = sanitizeDashboardLayout(next);
      setDashboardLayout(safe);

      if (initial.mode === "supabase") {
        if (layoutTimerRef.current) clearTimeout(layoutTimerRef.current);
        layoutTimerRef.current = setTimeout(() => {
          void saveDashboardLayoutAction(safe);
        }, 450);
      }
    },
    [initial.mode]
  );

  const resetDashboardLayout = useCallback(() => {
    updateDashboardLayout(DEFAULT_DASHBOARD_LAYOUT);
    notify("Layout dashboard dikembalikan ke default.");
  }, [notify, updateDashboardLayout]);

  // ============================================================
  // Fase 2 Mutations
  // ============================================================

  const addGoal: WorkspaceContextValue["addGoal"] = async (input) => {
    if (initial.mode === "supabase") {
      const res = await createGoalAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setGoals((prev) => [...prev, res.data]);
      notify(`Goal "${res.data.title}" dibuat.`);
      return { ok: true };
    }

    const created: Goal = {
      id: `goal-${Date.now()}`,
      title: input.title.trim(),
      target_amount: Math.round(input.target_amount),
      current_amount: 0,
      deadline: input.deadline || null,
      linked_account_id: input.linked_account_id || null,
      status: "active",
      sort_order: goals.length,
    };
    setGoals((prev) => [...prev, created]);
    notify(`Goal "${created.title}" dibuat.`);
    return { ok: true };
  };

  const editGoal: WorkspaceContextValue["editGoal"] = async (input) => {
    const target = goals.find((g) => g.id === input.id);
    if (!target) return { ok: false, error: "Goal tidak ditemukan." };

    const cleanTitle = input.title.trim();
    const nextTarget = Math.round(input.target_amount);
    if (!cleanTitle) return { ok: false, error: "Nama goal wajib diisi." };
    if (!Number.isFinite(nextTarget) || nextTarget <= 0) {
      return { ok: false, error: "Target dana harus lebih dari 0." };
    }

    if (initial.mode === "supabase") {
      const res = await updateGoalAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setGoals((prev) => prev.map((g) => (g.id === input.id ? res.data : g)));
      notify(`Goal "${res.data.title}" diperbarui.`);
      return { ok: true };
    }

    setGoals((prev) =>
      prev.map((g) =>
        g.id === input.id
          ? {
              ...g,
              title: cleanTitle,
              target_amount: nextTarget,
              deadline: input.deadline || null,
              linked_account_id: input.linked_account_id || null,
              status:
                g.status === "cancelled"
                  ? "cancelled"
                  : g.current_amount >= nextTarget
                    ? "completed"
                    : "active",
            }
          : g
      )
    );
    notify(`Goal "${cleanTitle}" diperbarui.`);
    return { ok: true };
  };

  const contributeGoal: WorkspaceContextValue["contributeGoal"] = async (input) => {
    const goal = goals.find((g) => g.id === input.goal_id);
    if (!goal) return { ok: false, error: "Goal tidak ditemukan." };
    const amt = Math.round(input.amount);

    if (initial.mode === "supabase") {
      const res = await contributeGoalAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setGoals((prev) => prev.map((g) => (g.id === goal.id ? res.data : g)));
      if (
        input.source_account_id &&
        goal.linked_account_id &&
        input.source_account_id !== goal.linked_account_id
      ) {
        setAccounts((prev) =>
          applyBalanceLocally(
            prev,
            "transfer",
            input.source_account_id!,
            goal.linked_account_id,
            amt,
            1
          )
        );
      }
      notify("Setoran goal berhasil dicatat.");
      return { ok: true };
    }

    const nextAmt = goal.current_amount + amt;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goal.id
          ? {
              ...g,
              current_amount: nextAmt,
              status: nextAmt >= g.target_amount ? "completed" : g.status,
            }
          : g
      )
    );
    if (
      input.source_account_id &&
      goal.linked_account_id &&
      input.source_account_id !== goal.linked_account_id
    ) {
      setAccounts((prev) =>
        applyBalanceLocally(
          prev,
          "transfer",
          input.source_account_id!,
          goal.linked_account_id,
          amt,
          1
        )
      );
    }
    notify("Setoran goal berhasil dicatat.");
    return { ok: true };
  };

  const removeGoal = async (id: string) => {
    if (initial.mode === "supabase") {
      const res = await deleteGoalAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setGoals((prev) => prev.filter((g) => g.id !== id));
    notify("Goal dihapus.");
  };

  const reorderGoals = async (orderedIds: string[]) => {
    const orderMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    setGoals((prev) =>
      [...prev]
        .map((g) => ({
          ...g,
          sort_order: orderMap.has(g.id) ? orderMap.get(g.id)! : g.sort_order,
        }))
        .sort((a, b) => a.sort_order - b.sort_order)
    );
    if (initial.mode === "supabase") {
      await reorderGoalsAction(orderedIds);
    }
  };

  const addWishlistItem: WorkspaceContextValue["addWishlistItem"] = async (input) => {
    if (initial.mode === "supabase") {
      const res = await createWishlistAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setWishlist((prev) => [...prev, res.data]);
      notify(`Wishlist "${res.data.title}" ditambahkan.`);
      return { ok: true };
    }

    const created: WishlistItem = {
      id: `w-${Date.now()}`,
      title: input.title.trim(),
      estimated_price: Math.round(input.estimated_price),
      priority: input.priority,
      sort_order: wishlist.length,
      product_url: "",
      notes: input.notes.trim(),
      status: "planned",
      goal_id: null,
      transaction_id: null,
    };
    setWishlist((prev) => [...prev, created]);
    notify(`Wishlist "${created.title}" ditambahkan.`);
    return { ok: true };
  };

  const editWishlistItem: WorkspaceContextValue["editWishlistItem"] = async (input) => {
    const target = wishlist.find((w) => w.id === input.id);
    if (!target) return { ok: false, error: "Wishlist tidak ditemukan." };

    const cleanTitle = input.title.trim();
    const nextPrice = Math.round(input.estimated_price);
    if (!cleanTitle) return { ok: false, error: "Nama barang wishlist wajib diisi." };
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      return { ok: false, error: "Estimasi harga harus lebih dari 0." };
    }

    if (initial.mode === "supabase") {
      const res = await updateWishlistAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setWishlist((prev) => prev.map((w) => (w.id === input.id ? res.data : w)));
      notify(`Wishlist "${res.data.title}" diperbarui.`);
      return { ok: true };
    }

    setWishlist((prev) =>
      prev.map((w) =>
        w.id === input.id
          ? {
              ...w,
              title: cleanTitle,
              estimated_price: nextPrice,
              priority: input.priority,
              notes: input.notes.trim(),
            }
          : w
      )
    );
    notify(`Wishlist "${cleanTitle}" diperbarui.`);
    return { ok: true };
  };

  const moveWishlistItems = async (nextList: WishlistItem[]) => {
    setWishlist(nextList);
    if (initial.mode === "supabase") {
      await moveWishlistAction(
        nextList.map((w) => ({
          id: w.id,
          priority: w.priority,
          sort_order: w.sort_order,
        }))
      );
    }
  };

  const convertWishlistToGoal = async (wishlistId: string, deadline: string | null) => {
    const item = wishlist.find((w) => w.id === wishlistId);
    if (!item) return;

    if (initial.mode === "supabase") {
      const res = await convertWishlistToGoalAction({
        wishlist_id: wishlistId,
        deadline,
      });
      if (!res.ok) {
        notify(res.error);
        return;
      }
      setGoals((prev) => [...prev, res.data]);
      setWishlist((prev) =>
        prev.map((w) =>
          w.id === wishlistId
            ? { ...w, status: "converted_to_goal", goal_id: res.data.id }
            : w
        )
      );
      notify(`"${item.title}" dikonversi menjadi Goal Menabung!`);
      return;
    }

    const newGoal: Goal = {
      id: `goal-w-${Date.now()}`,
      title: item.title,
      target_amount: item.estimated_price,
      current_amount: 0,
      deadline,
      linked_account_id: null,
      status: "active",
      sort_order: goals.length,
    };
    setGoals((prev) => [...prev, newGoal]);
    setWishlist((prev) =>
      prev.map((w) =>
        w.id === wishlistId
          ? { ...w, status: "converted_to_goal", goal_id: newGoal.id }
          : w
      )
    );
    notify(`"${item.title}" dikonversi menjadi Goal Menabung!`);
  };

  const purchaseWishlistItem = async (
    wishlistId: string,
    accountId: string,
    categoryId: string | null
  ) => {
    const item = wishlist.find((w) => w.id === wishlistId);
    if (!item) return;

    if (initial.mode === "supabase") {
      const res = await purchaseWishlistAction({
        wishlist_id: wishlistId,
        account_id: accountId,
        category_id: categoryId,
      });
      if (!res.ok) {
        notify(res.error);
        return;
      }
      setTransactions((prev) => [res.data, ...prev]);
      setAccounts((prev) =>
        applyBalanceLocally(prev, "expense", accountId, null, res.data.amount, 1)
      );
      setWishlist((prev) =>
        prev.map((w) =>
          w.id === wishlistId
            ? { ...w, status: "purchased", transaction_id: res.data.id }
            : w
        )
      );
      notify(`"${item.title}" ditandai sudah dibeli & tercatat di Buku Kas!`);
      return;
    }

    const newTx: Transaction = {
      id: `tx-w-${Date.now()}`,
      type: "expense",
      account_id: accountId,
      to_account_id: null,
      category_id: categoryId,
      amount: item.estimated_price,
      split_receivable_total: 0,
      is_debt_settlement: false,
      is_investment_flow: false,
      merchant: item.title,
      note: "Pembelian dari Wishlist",
      receipt_path: null,
      source: "web",
      occurred_at: new Date().toISOString(),
    };
    setTransactions((prev) => [newTx, ...prev]);
    setAccounts((prev) =>
      applyBalanceLocally(prev, "expense", accountId, null, newTx.amount, 1)
    );
    setWishlist((prev) =>
      prev.map((w) =>
        w.id === wishlistId
          ? { ...w, status: "purchased", transaction_id: newTx.id }
          : w
      )
    );
    notify(`"${item.title}" ditandai sudah dibeli & tercatat di Buku Kas!`);
  };

  const removeWishlistItem = async (id: string) => {
    if (initial.mode === "supabase") {
      const res = await deleteWishlistAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setWishlist((prev) => prev.filter((w) => w.id !== id));
    notify("Wishlist dihapus.");
  };

  const addInvestment: WorkspaceContextValue["addInvestment"] = async (input) => {
    const amt = Math.round(input.initial_amount);
    if (initial.mode === "supabase") {
      const res = await createInvestmentAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setInvestments((prev) => [...prev, res.data]);
      if (amt > 0 && input.account_id) {
        setAccounts((prev) =>
          applyBalanceLocally(prev, "expense", input.account_id!, null, amt, 1)
        );
      }
      notify(`Investasi "${res.data.name}" ditambahkan.`);
      return { ok: true };
    }

    const created: Investment = {
      id: `inv-${Date.now()}`,
      name: input.name.trim(),
      asset_type: input.asset_type,
      cost_basis: amt,
      current_value: amt,
      ticker: input.ticker?.trim() || null,
      market_provider: input.market_provider ?? "manual",
      units: input.units && input.units > 0 ? input.units : null,
      sort_order: investments.length,
      notes: input.notes.trim(),
    };
    setInvestments((prev) => [...prev, created]);
    if (amt > 0 && input.account_id) {
      setAccounts((prev) =>
        applyBalanceLocally(prev, "expense", input.account_id!, null, amt, 1)
      );
      setTransactions((prev) => [
        {
          id: `tx-inv-${Date.now()}`,
          type: "expense",
          account_id: input.account_id!,
          to_account_id: null,
          category_id: null,
          amount: amt,
          split_receivable_total: 0,
          is_debt_settlement: false,
          is_investment_flow: true,
          merchant: `Beli Investasi: ${created.name}`,
          note: "Setoran awal investasi",
          receipt_path: null,
          source: "web",
          occurred_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    notify(`Investasi "${created.name}" ditambahkan.`);
    return { ok: true };
  };

  const updateInvestmentMarket: WorkspaceContextValue["updateInvestmentMarket"] = async (
    input
  ) => {
    if (initial.mode === "supabase") {
      const res = await updateInvestmentMarketAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setInvestments((prev) => prev.map((i) => (i.id === input.id ? res.data : i)));
      notify("Pengaturan API pasar aset disimpan.");
      return { ok: true };
    }

    setInvestments((prev) =>
      prev.map((i) =>
        i.id === input.id
          ? {
              ...i,
              ticker: input.ticker?.trim() || null,
              market_provider: input.market_provider,
              units: input.units && input.units > 0 ? input.units : null,
            }
          : i
      )
    );
    notify("Pengaturan API pasar aset disimpan.");
    return { ok: true };
  };

  const recordInvestmentTx: WorkspaceContextValue["recordInvestmentTx"] = async (
    input
  ) => {
    const inv = investments.find((i) => i.id === input.investment_id);
    if (!inv) return { ok: false, error: "Instrumen tidak ditemukan." };
    const amt = Math.round(input.amount);

    if (input.action === "sell" && amt > inv.current_value) {
      return { ok: false, error: "Nominal jual melebihi nilai pasar saat ini." };
    }

    if (initial.mode === "supabase") {
      const res = await recordInvestmentTxAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setInvestments((prev) => prev.map((i) => (i.id === inv.id ? res.data : i)));
      if (input.account_id && input.action !== "valuation_update") {
        setAccounts((prev) =>
          applyBalanceLocally(
            prev,
            input.action === "buy" ? "expense" : "income",
            input.account_id!,
            null,
            amt,
            1
          )
        );
      }
      notify("Portofolio investasi diperbarui.");
      return { ok: true };
    }

    let nextCost = inv.cost_basis;
    let nextVal = inv.current_value;
    if (input.action === "buy") {
      nextCost += amt;
      nextVal += amt;
    } else if (input.action === "sell") {
      nextVal = Math.max(0, inv.current_value - amt);
      nextCost =
        inv.current_value <= 0 || nextVal === 0
          ? 0
          : Math.max(0, Math.round(inv.cost_basis * (1 - amt / inv.current_value)));
    } else {
      nextVal = amt;
    }

    setInvestments((prev) =>
      prev.map((i) =>
        i.id === inv.id
          ? { ...i, cost_basis: nextCost, current_value: nextVal }
          : i
      )
    );

    if (input.account_id && input.action !== "valuation_update") {
      const txType: TransactionType = input.action === "buy" ? "expense" : "income";
      setAccounts((prev) =>
        applyBalanceLocally(prev, txType, input.account_id!, null, amt, 1)
      );
      setTransactions((prev) => [
        {
          id: `tx-inv-${Date.now()}`,
          type: txType,
          account_id: input.account_id!,
          to_account_id: null,
          category_id: null,
          amount: amt,
          split_receivable_total: 0,
          is_debt_settlement: false,
          is_investment_flow: true,
          merchant: `${input.action === "buy" ? "Beli" : "Jual"} Investasi: ${inv.name}`,
          note: input.note.trim(),
          receipt_path: null,
          source: "web",
          occurred_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    notify("Portofolio investasi diperbarui.");
    return { ok: true };
  };

  const removeInvestment = async (id: string) => {
    if (initial.mode === "supabase") {
      const res = await deleteInvestmentAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setInvestments((prev) => prev.filter((i) => i.id !== id));
    notify("Instrumen investasi dihapus.");
  };

  const addDebt: WorkspaceContextValue["addDebt"] = async (input) => {
    const amt = Math.round(input.amount);
    if (initial.mode === "supabase") {
      const res = await createDebtAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setDebts((prev) => [res.data, ...prev]);
      if (input.account_id) {
        setAccounts((prev) =>
          applyBalanceLocally(
            prev,
            input.direction === "debt" ? "income" : "expense",
            input.account_id!,
            null,
            amt,
            1
          )
        );
      }
      notify("Catatan utang/piutang tersimpan.");
      return { ok: true };
    }

    const created: Debt = {
      id: `debt-${Date.now()}`,
      direction: input.direction,
      counterparty: input.counterparty.trim(),
      total_amount: amt,
      remaining_amount: amt,
      start_date: input.start_date,
      due_date: input.due_date || null,
      status: "open",
      origin_transaction_id: null,
      note: input.note.trim(),
    };
    setDebts((prev) => [created, ...prev]);
    if (input.account_id) {
      const txType: TransactionType =
        input.direction === "debt" ? "income" : "expense";
      setAccounts((prev) =>
        applyBalanceLocally(prev, txType, input.account_id!, null, amt, 1)
      );
      setTransactions((prev) => [
        {
          id: `tx-debt-${Date.now()}`,
          type: txType,
          account_id: input.account_id!,
          to_account_id: null,
          category_id: null,
          amount: amt,
          split_receivable_total: 0,
          is_debt_settlement: true,
          is_investment_flow: false,
          merchant: created.counterparty,
          note:
            input.direction === "debt"
              ? "Pencairan pinjaman"
              : "Pemberian piutang",
          receipt_path: null,
          source: "web",
          occurred_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    notify("Catatan utang/piutang tersimpan.");
    return { ok: true };
  };

  const editDebt: WorkspaceContextValue["editDebt"] = async (input) => {
    const target = debts.find((d) => d.id === input.id);
    if (!target) return { ok: false, error: "Data utang/piutang tidak ditemukan." };

    const cleanCounterparty = input.counterparty.trim();
    if (!cleanCounterparty) return { ok: false, error: "Nama pihak wajib diisi." };

    if (initial.mode === "supabase") {
      const res = await updateDebtAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setDebts((prev) => prev.map((d) => (d.id === input.id ? res.data : d)));
      notify(`Catatan "${res.data.counterparty}" diperbarui.`);
      return { ok: true };
    }

    setDebts((prev) =>
      prev.map((d) =>
        d.id === input.id
          ? {
              ...d,
              counterparty: cleanCounterparty,
              due_date: input.due_date || null,
              note: input.note.trim(),
            }
          : d
      )
    );
    notify(`Catatan "${cleanCounterparty}" diperbarui.`);
    return { ok: true };
  };

  const payDebt: WorkspaceContextValue["payDebt"] = async (input) => {
    const target = debts.find((d) => d.id === input.debt_id);
    if (!target) return { ok: false, error: "Data tidak ditemukan." };
    const amt = Math.round(input.amount);
    if (amt <= 0 || amt > target.remaining_amount) {
      return { ok: false, error: "Nominal melebihi sisa kewajiban." };
    }

    if (initial.mode === "supabase") {
      const res = await payDebtAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setDebts((prev) => prev.map((d) => (d.id === target.id ? res.data : d)));
      setDebtPayments((prev) => [
        {
          id: `dp-${Date.now()}`,
          debt_id: target.id,
          amount: amt,
          transaction_id: null,
          paid_at: new Date().toISOString(),
          note: input.note.trim(),
        },
        ...prev,
      ]);
      if (input.create_tx && input.account_id) {
        setAccounts((prev) =>
          applyBalanceLocally(
            prev,
            target.direction === "debt" ? "expense" : "income",
            input.account_id!,
            null,
            amt,
            1
          )
        );
      }
      notify("Pembayaran cicilan/pelunasan dicatat.");
      return { ok: true };
    }

    const nextRem = target.remaining_amount - amt;
    setDebts((prev) =>
      prev.map((d) =>
        d.id === target.id
          ? {
              ...d,
              remaining_amount: nextRem,
              status: nextRem === 0 ? "paid" : "partial",
            }
          : d
      )
    );
    setDebtPayments((prev) => [
      {
        id: `dp-${Date.now()}`,
        debt_id: target.id,
        amount: amt,
        transaction_id: null,
        paid_at: new Date().toISOString(),
        note: input.note.trim(),
      },
      ...prev,
    ]);

    if (input.create_tx && input.account_id) {
      const txType: TransactionType =
        target.direction === "debt" ? "expense" : "income";
      setAccounts((prev) =>
        applyBalanceLocally(prev, txType, input.account_id!, null, amt, 1)
      );
      setTransactions((prev) => [
        {
          id: `tx-dp-${Date.now()}`,
          type: txType,
          account_id: input.account_id!,
          to_account_id: null,
          category_id: null,
          amount: amt,
          split_receivable_total: 0,
          is_debt_settlement: true,
          is_investment_flow: false,
          merchant: target.counterparty,
          note: input.note.trim() || `Pembayaran ${target.counterparty}`,
          receipt_path: null,
          source: "web",
          occurred_at: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
    notify("Pembayaran cicilan/pelunasan dicatat.");
    return { ok: true };
  };

  const removeDebt = async (id: string) => {
    if (debtPayments.some((p) => p.debt_id === id)) {
      notify("Tidak bisa menghapus item yang sudah memiliki riwayat cicilan.");
      return;
    }
    if (initial.mode === "supabase") {
      const res = await deleteDebtAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setDebts((prev) => prev.filter((d) => d.id !== id));
    notify("Data utang/piutang dihapus.");
  };

  const addRecurringRule: WorkspaceContextValue["addRecurringRule"] = async (
    input
  ) => {
    if (initial.mode === "supabase") {
      const res = await createRecurringRuleAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setRecurringRules((prev) => [...prev, res.data]);
      notify(`Jadwal "${res.data.title}" ditambahkan.`);
      return { ok: true };
    }

    const created: RecurringRule = {
      id: `rec-${Date.now()}`,
      title: input.title.trim(),
      type: input.type,
      account_id: input.account_id,
      to_account_id: input.type === "transfer" ? input.to_account_id : null,
      category_id: input.type === "transfer" ? null : input.category_id,
      amount: Math.round(input.amount),
      frequency: input.frequency,
      day_of_month: input.frequency === "monthly" ? input.day_of_month : null,
      next_run_date: input.next_run_date,
      last_run_date: null,
      auto_create: input.auto_create,
      is_active: true,
    };
    setRecurringRules((prev) => [...prev, created]);
    notify(`Jadwal "${created.title}" ditambahkan.`);
    return { ok: true };
  };

  const editRecurringRule: WorkspaceContextValue["editRecurringRule"] = async (input) => {
    const target = recurringRules.find((r) => r.id === input.id);
    if (!target) return { ok: false, error: "Jadwal berulang tidak ditemukan." };

    const cleanTitle = input.title.trim();
    const nextAmount = Math.round(input.amount);
    if (!cleanTitle) return { ok: false, error: "Judul jadwal berulang wajib diisi." };
    if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
      return { ok: false, error: "Nominal jadwal harus lebih dari 0." };
    }

    if (input.type === "transfer") {
      const src = accounts.find((a) => a.id === input.account_id);
      if (src?.type === "credit_card") {
        return { ok: false, error: "Transfer tidak boleh bersumber dari kartu kredit." };
      }
      if (!input.to_account_id || input.to_account_id === input.account_id) {
        return { ok: false, error: "Pilih akun tujuan transfer yang berbeda." };
      }
    }

    if (initial.mode === "supabase") {
      const res = await updateRecurringRuleAction(input);
      if (!res.ok) return { ok: false, error: res.error };
      setRecurringRules((prev) => prev.map((r) => (r.id === input.id ? res.data : r)));
      notify(`Jadwal "${res.data.title}" diperbarui.`);
      return { ok: true };
    }

    const nextDayOfMonth =
      input.frequency === "monthly" && input.day_of_month !== null
        ? Math.min(31, Math.max(1, Math.round(input.day_of_month)))
        : null;

    setRecurringRules((prev) =>
      prev.map((r) =>
        r.id === input.id
          ? {
              ...r,
              title: cleanTitle,
              type: input.type,
              account_id: input.account_id,
              to_account_id: input.type === "transfer" ? input.to_account_id : null,
              category_id: input.type === "transfer" ? null : input.category_id,
              amount: nextAmount,
              frequency: input.frequency,
              day_of_month: nextDayOfMonth,
              next_run_date: input.next_run_date,
              auto_create: input.auto_create,
            }
          : r
      )
    );
    notify(`Jadwal "${cleanTitle}" diperbarui.`);
    return { ok: true };
  };

  const toggleRecurringRule = async (
    id: string,
    patch: { is_active?: boolean; auto_create?: boolean }
  ) => {
    setRecurringRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
    if (initial.mode === "supabase") {
      await toggleRecurringRuleAction(id, patch);
    }
    notify("Pengaturan jadwal diperbarui.");
  };

  const executeRecurringNow = async (id: string) => {
    const rule = recurringRules.find((r) => r.id === id);
    if (!rule) return;
    const today = new Date().toISOString().slice(0, 10);

    if (initial.mode === "supabase") {
      const res = await executeRecurringNowAction(id, today);
      if (!res.ok) {
        notify(res.error);
        return;
      }
      setRecurringRules((prev) =>
        prev.map((r) => (r.id === id ? res.data : r))
      );
      setAccounts((prev) =>
        applyBalanceLocally(
          prev,
          rule.type,
          rule.account_id,
          rule.to_account_id,
          rule.amount,
          1
        )
      );
      notify(`"${rule.title}" berhasil dicatat ke Buku Kas!`);
      return;
    }

    const nextRun = advanceDate(
      rule.next_run_date,
      rule.frequency,
      rule.day_of_month
    );
    setRecurringRules((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, last_run_date: today, next_run_date: nextRun } : r
      )
    );
    const createdTx: Transaction = {
      id: `tx-rec-${Date.now()}`,
      type: rule.type,
      account_id: rule.account_id,
      to_account_id: rule.to_account_id,
      category_id: rule.category_id,
      amount: rule.amount,
      split_receivable_total: 0,
      is_debt_settlement: false,
      is_investment_flow: false,
      merchant: rule.title,
      note: "Transaksi berulang",
      receipt_path: null,
      source: "recurring",
      occurred_at: new Date().toISOString(),
    };
    setTransactions((prev) => [createdTx, ...prev]);
    setAccounts((prev) =>
      applyBalanceLocally(
        prev,
        rule.type,
        rule.account_id,
        rule.to_account_id,
        rule.amount,
        1
      )
    );
    notify(`"${rule.title}" berhasil dicatat ke Buku Kas!`);
  };

  const removeRecurringRule = async (id: string) => {
    if (initial.mode === "supabase") {
      const res = await deleteRecurringRuleAction(id);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setRecurringRules((prev) => prev.filter((r) => r.id !== id));
    notify("Jadwal berulang dihapus.");
  };

  // Fase 3 Methods
  const discardReceiptDraft = async (receiptPath: string) => {
    if (initial.mode === "supabase" && receiptPath) {
      await discardReceiptDraftAction(receiptPath);
    }
  };

  const getReceiptImageUrl: WorkspaceContextValue["getReceiptImageUrl"] = async (
    receiptPath
  ) => {
    if (/^(https?:|blob:|data:)/i.test(receiptPath)) {
      return { ok: true, url: receiptPath };
    }
    if (initial.mode === "supabase") {
      const res = await getReceiptSignedUrlAction(receiptPath);
      if (!res.ok) return { ok: false, error: res.error };
      return { ok: true, url: res.data };
    }
    return {
      ok: false,
      error:
        "Mode preview lokal: lampiran foto struk tersimpan penuh saat terhubung ke Supabase Storage.",
    };
  };

  const openReceiptImage = async (receiptPath: string) => {
    const res = await getReceiptImageUrl(receiptPath);
    if (!res.ok || !res.url) {
      notify(res.error ?? "Gagal membuka foto struk.");
      return;
    }
    window.open(res.url, "_blank", "noopener,noreferrer");
  };

  const generateTelegramCode = async (): Promise<TelegramLinkCode | null> => {
    if (initial.mode === "supabase") {
      const res = await generateTelegramLinkCodeAction();
      if (!res.ok) {
        notify(res.error);
        return null;
      }
      notify("Kode 6 digit berhasil dibuat (berlaku 10 menit).");
      return res.data;
    }

    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const expires_at = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    notify("Kode preview dibuat. Klik 'Simulasikan Bot' untuk mencoba status tertaut.");
    return { code, expires_at };
  };

  const updateTelegramPrefs = async (prefs: {
    notify_reminders: boolean;
    notify_weekly_digest: boolean;
    notify_monthly_digest: boolean;
  }) => {
    setTelegramLink((prev) => (prev ? { ...prev, ...prefs } : prev));
    if (initial.mode === "supabase") {
      const res = await updateTelegramPrefsAction(prefs);
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    notify("Preferensi notifikasi Telegram disimpan.");
  };

  const unlinkTelegram = async () => {
    if (initial.mode === "supabase") {
      const res = await unlinkTelegramAction();
      if (!res.ok) {
        notify(res.error);
        return;
      }
    }
    setTelegramLink(null);
    notify("Tautan akun Telegram diputuskan.");
  };

  const simulatePreviewTelegramLink = (username: string) => {
    if (initial.mode !== "preview") return;
    setTelegramLink({
      telegram_username: username.replace(/^@/, "") || "rafli_dompetku",
      notify_reminders: true,
      notify_weekly_digest: true,
      notify_monthly_digest: true,
      linked_at: new Date().toISOString(),
    });
    notify("Simulasi Telegram tertaut aktif!");
  };

  // Keep latest action closures in a ref updated post-commit so stable wrapper callbacks
  // never force WorkspaceContext consumers to re-render when unrelated state ticks.
  const actionsRef = useRef({
    addAccount,
    editAccount,
    toggleArchiveAccount,
    removeAccount,
    reorderAccounts,
    addTransaction,
    discardReceiptDraft,
    getReceiptImageUrl,
    openReceiptImage,
    generateTelegramCode,
    updateTelegramPrefs,
    unlinkTelegram,
    simulatePreviewTelegramLink,
    addSplitBill,
    editTransaction,
    removeTransaction,
    addCategory,
    editCategory,
    removeCategory,
    saveBudget,
    removeBudget,
    saveProfile,
    deleteUserAccount,
    updateDashboardLayout,
    resetDashboardLayout,
    addGoal,
    editGoal,
    contributeGoal,
    removeGoal,
    reorderGoals,
    addWishlistItem,
    editWishlistItem,
    moveWishlistItems,
    convertWishlistToGoal,
    purchaseWishlistItem,
    removeWishlistItem,
    addInvestment,
    updateInvestmentMarket,
    recordInvestmentTx,
    removeInvestment,
    addDebt,
    editDebt,
    payDebt,
    removeDebt,
    addRecurringRule,
    editRecurringRule,
    toggleRecurringRule,
    executeRecurringNow,
    removeRecurringRule,
  });

  useEffect(() => {
    actionsRef.current = {
      addAccount,
      editAccount,
      toggleArchiveAccount,
      removeAccount,
      reorderAccounts,
      addTransaction,
      discardReceiptDraft,
      getReceiptImageUrl,
      openReceiptImage,
      generateTelegramCode,
      updateTelegramPrefs,
      unlinkTelegram,
      simulatePreviewTelegramLink,
      addSplitBill,
      editTransaction,
      removeTransaction,
      addCategory,
      editCategory,
      removeCategory,
      saveBudget,
      removeBudget,
      saveProfile,
      deleteUserAccount,
      updateDashboardLayout,
      resetDashboardLayout,
      addGoal,
      editGoal,
      contributeGoal,
      removeGoal,
      reorderGoals,
      addWishlistItem,
      editWishlistItem,
      moveWishlistItems,
      convertWishlistToGoal,
      purchaseWishlistItem,
      removeWishlistItem,
      addInvestment,
      updateInvestmentMarket,
      recordInvestmentTx,
      removeInvestment,
      addDebt,
      editDebt,
      payDebt,
      removeDebt,
      addRecurringRule,
      editRecurringRule,
      toggleRecurringRule,
      executeRecurringNow,
      removeRecurringRule,
    };
  });

  const stableActions = useMemo(
    () => ({
      addAccount: (...args: Parameters<typeof addAccount>) =>
        actionsRef.current.addAccount(...args),
      editAccount: (...args: Parameters<typeof editAccount>) =>
        actionsRef.current.editAccount(...args),
      toggleArchiveAccount: (...args: Parameters<typeof toggleArchiveAccount>) =>
        actionsRef.current.toggleArchiveAccount(...args),
      removeAccount: (...args: Parameters<typeof removeAccount>) =>
        actionsRef.current.removeAccount(...args),
      reorderAccounts: (...args: Parameters<typeof reorderAccounts>) =>
        actionsRef.current.reorderAccounts(...args),
      addTransaction: (...args: Parameters<typeof addTransaction>) =>
        actionsRef.current.addTransaction(...args),
      discardReceiptDraft: (...args: Parameters<typeof discardReceiptDraft>) =>
        actionsRef.current.discardReceiptDraft(...args),
      getReceiptImageUrl: (...args: Parameters<typeof getReceiptImageUrl>) =>
        actionsRef.current.getReceiptImageUrl(...args),
      openReceiptImage: (...args: Parameters<typeof openReceiptImage>) =>
        actionsRef.current.openReceiptImage(...args),
      generateTelegramCode: (...args: Parameters<typeof generateTelegramCode>) =>
        actionsRef.current.generateTelegramCode(...args),
      updateTelegramPrefs: (...args: Parameters<typeof updateTelegramPrefs>) =>
        actionsRef.current.updateTelegramPrefs(...args),
      unlinkTelegram: (...args: Parameters<typeof unlinkTelegram>) =>
        actionsRef.current.unlinkTelegram(...args),
      simulatePreviewTelegramLink: (
        ...args: Parameters<typeof simulatePreviewTelegramLink>
      ) => actionsRef.current.simulatePreviewTelegramLink(...args),
      addSplitBill: (...args: Parameters<typeof addSplitBill>) =>
        actionsRef.current.addSplitBill(...args),
      editTransaction: (...args: Parameters<typeof editTransaction>) =>
        actionsRef.current.editTransaction(...args),
      removeTransaction: (...args: Parameters<typeof removeTransaction>) =>
        actionsRef.current.removeTransaction(...args),
      addCategory: (...args: Parameters<typeof addCategory>) =>
        actionsRef.current.addCategory(...args),
      editCategory: (...args: Parameters<typeof editCategory>) =>
        actionsRef.current.editCategory(...args),
      removeCategory: (...args: Parameters<typeof removeCategory>) =>
        actionsRef.current.removeCategory(...args),
      saveBudget: (...args: Parameters<typeof saveBudget>) =>
        actionsRef.current.saveBudget(...args),
      removeBudget: (...args: Parameters<typeof removeBudget>) =>
        actionsRef.current.removeBudget(...args),
      saveProfile: (...args: Parameters<typeof saveProfile>) =>
        actionsRef.current.saveProfile(...args),
      deleteUserAccount: (...args: Parameters<typeof deleteUserAccount>) =>
        actionsRef.current.deleteUserAccount(...args),
      updateDashboardLayout: (...args: Parameters<typeof updateDashboardLayout>) =>
        actionsRef.current.updateDashboardLayout(...args),
      resetDashboardLayout: (...args: Parameters<typeof resetDashboardLayout>) =>
        actionsRef.current.resetDashboardLayout(...args),
      addGoal: (...args: Parameters<typeof addGoal>) =>
        actionsRef.current.addGoal(...args),
      editGoal: (...args: Parameters<typeof editGoal>) =>
        actionsRef.current.editGoal(...args),
      contributeGoal: (...args: Parameters<typeof contributeGoal>) =>
        actionsRef.current.contributeGoal(...args),
      removeGoal: (...args: Parameters<typeof removeGoal>) =>
        actionsRef.current.removeGoal(...args),
      reorderGoals: (...args: Parameters<typeof reorderGoals>) =>
        actionsRef.current.reorderGoals(...args),
      addWishlistItem: (...args: Parameters<typeof addWishlistItem>) =>
        actionsRef.current.addWishlistItem(...args),
      editWishlistItem: (...args: Parameters<typeof editWishlistItem>) =>
        actionsRef.current.editWishlistItem(...args),
      moveWishlistItems: (...args: Parameters<typeof moveWishlistItems>) =>
        actionsRef.current.moveWishlistItems(...args),
      convertWishlistToGoal: (...args: Parameters<typeof convertWishlistToGoal>) =>
        actionsRef.current.convertWishlistToGoal(...args),
      purchaseWishlistItem: (...args: Parameters<typeof purchaseWishlistItem>) =>
        actionsRef.current.purchaseWishlistItem(...args),
      removeWishlistItem: (...args: Parameters<typeof removeWishlistItem>) =>
        actionsRef.current.removeWishlistItem(...args),
      addInvestment: (...args: Parameters<typeof addInvestment>) =>
        actionsRef.current.addInvestment(...args),
      updateInvestmentMarket: (...args: Parameters<typeof updateInvestmentMarket>) =>
        actionsRef.current.updateInvestmentMarket(...args),
      recordInvestmentTx: (...args: Parameters<typeof recordInvestmentTx>) =>
        actionsRef.current.recordInvestmentTx(...args),
      removeInvestment: (...args: Parameters<typeof removeInvestment>) =>
        actionsRef.current.removeInvestment(...args),
      addDebt: (...args: Parameters<typeof addDebt>) =>
        actionsRef.current.addDebt(...args),
      editDebt: (...args: Parameters<typeof editDebt>) =>
        actionsRef.current.editDebt(...args),
      payDebt: (...args: Parameters<typeof payDebt>) =>
        actionsRef.current.payDebt(...args),
      removeDebt: (...args: Parameters<typeof removeDebt>) =>
        actionsRef.current.removeDebt(...args),
      addRecurringRule: (...args: Parameters<typeof addRecurringRule>) =>
        actionsRef.current.addRecurringRule(...args),
      editRecurringRule: (...args: Parameters<typeof editRecurringRule>) =>
        actionsRef.current.editRecurringRule(...args),
      toggleRecurringRule: (...args: Parameters<typeof toggleRecurringRule>) =>
        actionsRef.current.toggleRecurringRule(...args),
      executeRecurringNow: (...args: Parameters<typeof executeRecurringNow>) =>
        actionsRef.current.executeRecurringNow(...args),
      removeRecurringRule: (...args: Parameters<typeof removeRecurringRule>) =>
        actionsRef.current.removeRecurringRule(...args),
    }),
    []
  );

  const contextValue = useMemo<WorkspaceContextValue>(
    () => ({
      mode: initial.mode,
      profile,
      accounts,
      categories,
      transactions,
      budgets,
      goals,
      wishlist,
      investments,
      debts,
      debtPayments,
      recurringRules,
      telegramLink,
      dashboardLayout,
      privacyMode,
      togglePrivacyMode,
      formatMoney,
      notify,
      ...stableActions,
    }),
    [
      initial.mode,
      profile,
      accounts,
      categories,
      transactions,
      budgets,
      goals,
      wishlist,
      investments,
      debts,
      debtPayments,
      recurringRules,
      telegramLink,
      dashboardLayout,
      privacyMode,
      togglePrivacyMode,
      formatMoney,
      notify,
      stableActions,
    ]
  );

  return (
    <WorkspaceContext.Provider value={contextValue}>
      <WorkspaceToastContext.Provider value={toast}>
        {children}
      </WorkspaceToastContext.Provider>
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace harus digunakan di dalam WorkspaceProvider.");
  }
  return ctx;
}

export function useWorkspaceToast() {
  return useContext(WorkspaceToastContext);
}
