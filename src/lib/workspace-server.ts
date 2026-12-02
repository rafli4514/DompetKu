import { auth, currentUser } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { sanitizeDashboardLayout } from "@/lib/dashboard-layout";
import { PREVIEW_WORKSPACE } from "@/lib/preview-data";
import type {
  Account,
  Category,
  Debt,
  DebtPayment,
  Goal,
  Investment,
  MonthlyBudget,
  RecurringRule,
  TelegramLinkInfo,
  Transaction,
  UserProfile,
  WishlistItem,
  WorkspaceSnapshot,
} from "@/types/finance";

export async function loadWorkspaceSnapshot(): Promise<WorkspaceSnapshot> {
  const { userId } = await auth.protect();
  const clerkUser = await currentUser();

  const clerkEmail =
    clerkUser?.primaryEmailAddress?.emailAddress ??
    clerkUser?.emailAddresses[0]?.emailAddress ??
    "";
  const clerkFullName =
    clerkUser?.fullName?.trim() ||
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser?.username ||
    clerkEmail.split("@")[0] ||
    "Pengguna";

  const rawClerkUsername = (
    clerkUser?.username ||
    clerkEmail.split("@")[0] ||
    clerkFullName
  )
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 20);
  const clerkUsername =
    rawClerkUsername.length >= 3
      ? rawClerkUsername
      : `u_${userId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14)}`;

  if (!isSupabaseConfigured()) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
    }
    return {
      ...PREVIEW_WORKSPACE,
      profile: {
        ...PREVIEW_WORKSPACE.profile,
        id: userId,
        username: clerkUsername || PREVIEW_WORKSPACE.profile.username,
        full_name: clerkFullName,
        email: clerkEmail || PREVIEW_WORKSPACE.profile.email,
      },
    };
  }

  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Gagal membuat koneksi Supabase.");
  }

  // Ensure Clerk user has an initialized DompetKu workspace (profile, starter accounts & categories)
  const { error: ensureErr } = await supabase.rpc("rpc_ensure_user_workspace", {
    p_full_name: clerkFullName,
    p_username: clerkUsername,
  });
  if (ensureErr) {
    console.error("[DompetKu] rpc_ensure_user_workspace failed:", ensureErr.message);
  }

  const [
    profileRes,
    accountsRes,
    categoriesRes,
    txRes,
    budgetsRes,
    goalsRes,
    wishlistRes,
    investmentsRes,
    debtsRes,
    debtPaymentsRes,
    recurringRes,
    telegramRes,
    layoutRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("categories")
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("transactions")
      .select("*")
      .eq("user_id", userId)
      .order("occurred_at", { ascending: false })
      .limit(300),
    supabase.from("budgets").select("*").eq("user_id", userId),
    supabase
      .from("goals")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("wishlist_items")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("investments")
      .select("*")
      .eq("user_id", userId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("debts")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("debt_payments")
      .select("*")
      .eq("user_id", userId)
      .order("paid_at", { ascending: false }),
    supabase
      .from("recurring_rules")
      .select("*")
      .eq("user_id", userId)
      .order("next_run_date", { ascending: true }),
    supabase
      .from("telegram_links")
      .select("telegram_username, notify_reminders, notify_weekly_digest, notify_monthly_digest, linked_at")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("dashboard_layouts")
      .select("layout")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const rawProfile = profileRes.data;
  const profile: UserProfile = {
    id: userId,
    username: rawProfile?.username || clerkUsername,
    full_name: rawProfile?.full_name || clerkFullName,
    email: clerkEmail,
    currency: rawProfile?.currency ?? "IDR",
    timezone: rawProfile?.timezone ?? "Asia/Jakarta",
    payday: Number(rawProfile?.payday ?? 1),
    emergency_fund_months: Number(rawProfile?.emergency_fund_months ?? 6),
    emergency_fund_manual_target: rawProfile?.emergency_fund_manual_target
      ? Number(rawProfile.emergency_fund_manual_target)
      : null,
    target_needs_pct: Number(rawProfile?.target_needs_pct ?? 50),
    target_wants_pct: Number(rawProfile?.target_wants_pct ?? 30),
    target_savings_pct: Number(rawProfile?.target_savings_pct ?? 20),
  };

  return {
    mode: "supabase",
    profile,
    accounts: (accountsRes.data ?? []).map((a) => ({
      ...a,
      balance: Number(a.balance),
      credit_limit: a.credit_limit !== null ? Number(a.credit_limit) : null,
      billing_day: a.billing_day !== null ? Number(a.billing_day) : null,
      due_day: a.due_day !== null ? Number(a.due_day) : null,
      sort_order: Number(a.sort_order ?? 0),
    })) as Account[],
    categories: (categoriesRes.data ?? []) as Category[],
    transactions: (txRes.data ?? []).map((t) => ({
      ...t,
      amount: Number(t.amount),
      split_receivable_total: Number(t.split_receivable_total ?? 0),
    })) as Transaction[],
    budgets: (budgetsRes.data ?? []).map((b) => ({
      ...b,
      limit_amount: Number(b.limit_amount),
    })) as MonthlyBudget[],
    goals: (goalsRes.data ?? []).map((g) => ({
      ...g,
      target_amount: Number(g.target_amount),
      current_amount: Number(g.current_amount),
      sort_order: Number(g.sort_order ?? 0),
    })) as Goal[],
    wishlist: (wishlistRes.data ?? []).map((w) => ({
      ...w,
      estimated_price: Number(w.estimated_price),
      sort_order: Number(w.sort_order ?? 0),
    })) as WishlistItem[],
    investments: (investmentsRes.data ?? []).map((inv) => ({
      ...inv,
      cost_basis: Number(inv.cost_basis),
      current_value: Number(inv.current_value),
      ticker: typeof inv.ticker === "string" ? inv.ticker : null,
      market_provider: inv.market_provider ?? "manual",
      units: inv.units !== null && inv.units !== undefined ? Number(inv.units) : null,
      sort_order: Number(inv.sort_order ?? 0),
    })) as Investment[],
    debts: (debtsRes.data ?? []).map((d) => ({
      ...d,
      total_amount: Number(d.total_amount),
      remaining_amount: Number(d.remaining_amount),
    })) as Debt[],
    debtPayments: (debtPaymentsRes.data ?? []).map((dp) => ({
      ...dp,
      amount: Number(dp.amount),
    })) as DebtPayment[],
    recurringRules: (recurringRes.data ?? []).map((r) => ({
      ...r,
      amount: Number(r.amount),
      day_of_month: r.day_of_month !== null ? Number(r.day_of_month) : null,
    })) as RecurringRule[],
    telegramLink: (telegramRes.data as TelegramLinkInfo | null) ?? null,
    dashboardLayout: sanitizeDashboardLayout(layoutRes.data?.layout),
  };
}
