"use server";

import { revalidatePath } from "next/cache";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { sanitizeDashboardLayout } from "@/lib/dashboard-layout";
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
} from "@/types/finance";

export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

async function getAuthedClient() {
  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return { supabase: null, user: null, error: "Sesi berakhir. Silakan masuk kembali." };
  }
  const supabase = await createClient();
  if (!supabase) {
    return { supabase: null, user: null, error: "Supabase belum dikonfigurasi." };
  }
  return { supabase, user: { id: userId }, error: null };
}

export async function createAccountAction(input: {
  name: string;
  type: AccountType;
  initial_balance: number;
  credit_limit: number | null;
  billing_day: number | null;
  due_day: number | null;
  is_emergency_fund: boolean;
}): Promise<ActionResult<Account>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_create_account", {
    p_name: input.name.trim(),
    p_type: input.type,
    p_initial_balance: Math.round(input.initial_balance),
    p_credit_limit:
      input.type === "credit_card" && input.credit_limit
        ? Math.round(input.credit_limit)
        : null,
    p_billing_day: input.type === "credit_card" ? input.billing_day : null,
    p_due_day: input.type === "credit_card" ? input.due_day : null,
    p_is_emergency_fund:
      input.type === "credit_card" ? false : input.is_emergency_fund,
  });

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal menambahkan akun." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      balance: Number(data.balance),
      credit_limit: data.credit_limit !== null ? Number(data.credit_limit) : null,
    } as Account,
  };
}

export async function updateAccountAction(input: {
  id: string;
  name: string;
  credit_limit: number | null;
  billing_day: number | null;
  due_day: number | null;
  is_emergency_fund: boolean;
}): Promise<ActionResult<Account>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const cleanName = input.name.trim();
  if (!cleanName) {
    return { ok: false, error: "Nama akun wajib diisi." };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("accounts")
    .select("id, type")
    .eq("id", input.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, error: fetchErr?.message ?? "Akun tidak ditemukan." };
  }

  const isCC = existing.type === "credit_card";
  const nextCreditLimit =
    isCC && input.credit_limit !== null ? Math.round(input.credit_limit) : null;
  if (isCC && (!nextCreditLimit || nextCreditLimit <= 0)) {
    return { ok: false, error: "Limit kartu kredit harus lebih dari 0." };
  }

  const clampDay = (v: number | null) =>
    v !== null && Number.isFinite(v) ? Math.min(31, Math.max(1, Math.round(v))) : null;

  const { data, error } = await supabase
    .from("accounts")
    .update({
      name: cleanName,
      credit_limit: isCC ? nextCreditLimit : null,
      billing_day: isCC ? clampDay(input.billing_day) : null,
      due_day: isCC ? clampDay(input.due_day) : null,
      is_emergency_fund: isCC ? false : Boolean(input.is_emergency_fund),
    })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal memperbarui akun." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      balance: Number(data.balance),
      credit_limit: data.credit_limit !== null ? Number(data.credit_limit) : null,
      billing_day: data.billing_day !== null ? Number(data.billing_day) : null,
      due_day: data.due_day !== null ? Number(data.due_day) : null,
      sort_order: Number(data.sort_order ?? 0),
    } as Account,
  };
}

export async function archiveAccountAction(
  accountId: string,
  archived: boolean
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { error } = await supabase
    .from("accounts")
    .update({ is_archived: archived })
    .eq("id", accountId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function deleteAccountAction(
  accountId: string,
  force = false
): Promise<ActionResult<{ deleted_transactions: number; deleted_recurring_rules: number }>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { data, error } = await supabase.rpc("rpc_delete_account", {
    p_account_id: accountId,
    p_force: force,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/", "layout");
  const payload = (data ?? {}) as {
    deleted_transactions?: number;
    deleted_recurring_rules?: number;
  };
  return {
    ok: true,
    data: {
      deleted_transactions: Number(payload.deleted_transactions ?? 0),
      deleted_recurring_rules: Number(payload.deleted_recurring_rules ?? 0),
    },
  };
}

export async function reorderAccountsAction(
  orderedIds: string[]
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  await Promise.all(
    orderedIds.map((id, idx) =>
      supabase
        .from("accounts")
        .update({ sort_order: idx })
        .eq("id", id)
        .eq("user_id", user.id)
    )
  );

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function recordTransactionAction(input: {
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
}): Promise<ActionResult<Transaction>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_record_transaction", {
    p_type: input.type,
    p_account_id: input.account_id,
    p_to_account_id: input.type === "transfer" ? input.to_account_id : null,
    p_category_id: input.type === "transfer" ? null : input.category_id,
    p_amount: Math.round(input.amount),
    p_merchant: input.merchant.trim(),
    p_note: input.note.trim(),
    p_occurred_at: input.occurred_at,
    p_receipt_path: input.receipt_path ?? null,
    p_metadata: input.metadata ?? {},
    p_source: input.source ?? "web",
  });

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal menyimpan transaksi." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      amount: Number(data.amount),
      split_receivable_total: Number(data.split_receivable_total ?? 0),
    } as Transaction,
  };
}

export async function recordSplitBillAction(input: {
  account_id: string;
  category_id: string | null;
  total_amount: number;
  merchant: string;
  note: string;
  occurred_at: string;
  shares: SplitShareInput[];
}): Promise<ActionResult<{ tx: Transaction; debts: Debt[] }>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { data: txData, error } = await supabase.rpc("rpc_record_split_bill", {
    p_account_id: input.account_id,
    p_category_id: input.category_id,
    p_total_amount: Math.round(input.total_amount),
    p_merchant: input.merchant.trim(),
    p_note: input.note.trim(),
    p_occurred_at: input.occurred_at,
    p_shares: input.shares.map((s) => ({
      counterparty: s.counterparty.trim(),
      amount: Math.round(s.amount),
      due_date: s.due_date || null,
    })),
  });

  if (error || !txData) {
    return { ok: false, error: error?.message ?? "Gagal mencatat split bill." };
  }

  const { data: createdDebts } = await supabase
    .from("debts")
    .select("*")
    .eq("user_id", user.id)
    .eq("origin_transaction_id", txData.id);

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      tx: {
        ...txData,
        amount: Number(txData.amount),
        split_receivable_total: Number(txData.split_receivable_total ?? 0),
      } as Transaction,
      debts: ((createdDebts ?? []) as Debt[]).map((d) => ({
        ...d,
        total_amount: Number(d.total_amount),
        remaining_amount: Number(d.remaining_amount),
      })),
    },
  };
}

export async function updateTransactionAction(input: {
  id: string;
  type: TransactionType;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  amount: number;
  merchant: string;
  note: string;
  occurred_at: string;
}): Promise<ActionResult<Transaction>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_update_transaction", {
    p_tx_id: input.id,
    p_type: input.type,
    p_account_id: input.account_id,
    p_to_account_id: input.type === "transfer" ? input.to_account_id : null,
    p_category_id: input.type === "transfer" ? null : input.category_id,
    p_amount: Math.round(input.amount),
    p_merchant: input.merchant.trim(),
    p_note: input.note.trim(),
    p_occurred_at: input.occurred_at,
  });

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal mengubah transaksi." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      amount: Number(data.amount),
      split_receivable_total: Number(data.split_receivable_total ?? 0),
    } as Transaction,
  };
}

export async function deleteTransactionAction(
  txId: string
): Promise<ActionResult> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data: receiptPath, error } = await supabase.rpc(
    "rpc_delete_transaction",
    { p_tx_id: txId }
  );

  if (error) return { ok: false, error: error.message };

  if (typeof receiptPath === "string" && receiptPath.length > 0) {
    await supabase.storage.from("receipts").remove([receiptPath]);
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function createCategoryAction(input: {
  name: string;
  type: CategoryType;
  budget_group: BudgetGroup | null;
}): Promise<ActionResult<Category>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { data, error } = await supabase
    .from("categories")
    .insert({
      user_id: user.id,
      name: input.name.trim(),
      type: input.type,
      budget_group: input.type === "expense" ? input.budget_group ?? "wants" : null,
      icon: "tag",
      is_default: false,
    })
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal membuat kategori." };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as Category };
}

export async function updateCategoryAction(input: {
  id: string;
  name: string;
  budget_group: BudgetGroup | null;
}): Promise<ActionResult<Category>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const cleanName = input.name.trim();
  if (!cleanName) {
    return { ok: false, error: "Nama kategori wajib diisi." };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("categories")
    .select("id, type")
    .eq("id", input.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, error: fetchErr?.message ?? "Kategori tidak ditemukan." };
  }

  const { data, error } = await supabase
    .from("categories")
    .update({
      name: cleanName,
      budget_group: existing.type === "expense" ? input.budget_group ?? "wants" : null,
    })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return { ok: false, error: "Nama kategori tersebut sudah ada." };
    }
    return { ok: false, error: error?.message ?? "Gagal memperbarui kategori." };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: data as Category };
}

export async function deleteCategoryAction(
  categoryId: string
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function upsertBudgetAction(input: {
  category_id: string;
  period_month: string;
  limit_amount: number;
}): Promise<ActionResult<MonthlyBudget>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { data, error } = await supabase
    .from("budgets")
    .upsert(
      {
        user_id: user.id,
        category_id: input.category_id,
        period_month: input.period_month,
        limit_amount: Math.round(input.limit_amount),
      },
      { onConflict: "user_id,category_id,period_month" }
    )
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal menyimpan budget." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: { ...data, limit_amount: Number(data.limit_amount) } as MonthlyBudget,
  };
}

export async function deleteBudgetAction(budgetId: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { error } = await supabase
    .from("budgets")
    .delete()
    .eq("id", budgetId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

// ============================================================
// FASE 2 ACTIONS: GOALS, WISHLIST, INVESTMENTS, DEBTS, RECURRING
// ============================================================

export async function createGoalAction(input: {
  title: string;
  target_amount: number;
  deadline: string | null;
  linked_account_id: string | null;
}): Promise<ActionResult<Goal>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase
    .from("goals")
    .insert({
      user_id: user.id,
      title: input.title.trim(),
      target_amount: Math.round(input.target_amount),
      current_amount: 0,
      deadline: input.deadline || null,
      linked_account_id: input.linked_account_id || null,
      status: "active",
    })
    .select("*")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal membuat goal." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      target_amount: Number(data.target_amount),
      current_amount: Number(data.current_amount),
    } as Goal,
  };
}

export async function updateGoalAction(input: {
  id: string;
  title: string;
  target_amount: number;
  deadline: string | null;
  linked_account_id: string | null;
}): Promise<ActionResult<Goal>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const cleanTitle = input.title.trim();
  const nextTarget = Math.round(input.target_amount);
  if (!cleanTitle) {
    return { ok: false, error: "Nama goal wajib diisi." };
  }
  if (!Number.isFinite(nextTarget) || nextTarget <= 0) {
    return { ok: false, error: "Target dana harus lebih dari 0." };
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("goals")
    .select("id, current_amount, status")
    .eq("id", input.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { ok: false, error: fetchErr?.message ?? "Goal tidak ditemukan." };
  }

  const nextStatus =
    existing.status === "cancelled"
      ? "cancelled"
      : Number(existing.current_amount) >= nextTarget
        ? "completed"
        : "active";

  const { data, error } = await supabase
    .from("goals")
    .update({
      title: cleanTitle,
      target_amount: nextTarget,
      deadline: input.deadline || null,
      linked_account_id: input.linked_account_id || null,
      status: nextStatus,
    })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal memperbarui goal." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      target_amount: Number(data.target_amount),
      current_amount: Number(data.current_amount),
      sort_order: Number(data.sort_order ?? 0),
    } as Goal,
  };
}

export async function contributeGoalAction(input: {
  goal_id: string;
  amount: number;
  source_account_id: string | null;
}): Promise<ActionResult<Goal>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_contribute_goal", {
    p_goal_id: input.goal_id,
    p_amount: Math.round(input.amount),
    p_source_account_id: input.source_account_id || null,
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal setor goal." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      target_amount: Number(data.target_amount),
      current_amount: Number(data.current_amount),
    } as Goal,
  };
}

export async function deleteGoalAction(goalId: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  const { error } = await supabase.from("goals").delete().eq("id", goalId).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function reorderGoalsAction(orderedIds: string[]): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  await Promise.all(
    orderedIds.map((id, idx) =>
      supabase.from("goals").update({ sort_order: idx }).eq("id", id).eq("user_id", user.id)
    )
  );
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function createWishlistAction(input: {
  title: string;
  estimated_price: number;
  priority: WishlistPriority;
  notes: string;
}): Promise<ActionResult<WishlistItem>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase
    .from("wishlist_items")
    .insert({
      user_id: user.id,
      title: input.title.trim(),
      estimated_price: Math.round(input.estimated_price),
      priority: input.priority,
      notes: input.notes.trim(),
      status: "planned",
    })
    .select("*")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal membuat wishlist." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: { ...data, estimated_price: Number(data.estimated_price) } as WishlistItem,
  };
}

export async function updateWishlistAction(input: {
  id: string;
  title: string;
  estimated_price: number;
  priority: WishlistPriority;
  notes: string;
}): Promise<ActionResult<WishlistItem>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const cleanTitle = input.title.trim();
  const nextPrice = Math.round(input.estimated_price);
  if (!cleanTitle) {
    return { ok: false, error: "Nama barang wishlist wajib diisi." };
  }
  if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
    return { ok: false, error: "Estimasi harga harus lebih dari 0." };
  }

  const { data, error } = await supabase
    .from("wishlist_items")
    .update({
      title: cleanTitle,
      estimated_price: nextPrice,
      priority: input.priority,
      notes: input.notes.trim(),
    })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal memperbarui wishlist." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      estimated_price: Number(data.estimated_price),
      sort_order: Number(data.sort_order ?? 0),
    } as WishlistItem,
  };
}

export async function moveWishlistAction(
  items: Array<{ id: string; priority: WishlistPriority; sort_order: number }>
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  await Promise.all(
    items.map((item) =>
      supabase
        .from("wishlist_items")
        .update({ priority: item.priority, sort_order: item.sort_order })
        .eq("id", item.id)
        .eq("user_id", user.id)
    )
  );
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function convertWishlistToGoalAction(input: {
  wishlist_id: string;
  deadline: string | null;
}): Promise<ActionResult<Goal>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_convert_wishlist_to_goal", {
    p_wishlist_id: input.wishlist_id,
    p_deadline: input.deadline || null,
    p_linked_account_id: null,
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal konversi wishlist." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      target_amount: Number(data.target_amount),
      current_amount: Number(data.current_amount),
    } as Goal,
  };
}

export async function purchaseWishlistAction(input: {
  wishlist_id: string;
  account_id: string;
  category_id: string | null;
}): Promise<ActionResult<Transaction>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_purchase_wishlist_item", {
    p_wishlist_id: input.wishlist_id,
    p_account_id: input.account_id,
    p_category_id: input.category_id,
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal mencatat pembelian." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      amount: Number(data.amount),
      split_receivable_total: Number(data.split_receivable_total ?? 0),
    } as Transaction,
  };
}

export async function deleteWishlistAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  const { error } = await supabase
    .from("wishlist_items")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function createInvestmentAction(input: {
  name: string;
  asset_type: AssetType;
  initial_amount: number;
  account_id: string | null;
  notes: string;
  ticker?: string | null;
  market_provider?: Investment["market_provider"];
  units?: number | null;
}): Promise<ActionResult<Investment>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data: created, error } = await supabase
    .from("investments")
    .insert({
      user_id: user.id,
      name: input.name.trim(),
      asset_type: input.asset_type,
      cost_basis: 0,
      current_value: 0,
      ticker: input.ticker?.trim() || null,
      market_provider: input.market_provider ?? "manual",
      units: input.units && input.units > 0 ? input.units : null,
      notes: input.notes.trim(),
    })
    .select("*")
    .single();

  if (error || !created) {
    return { ok: false, error: error?.message ?? "Gagal menambah instrumen investasi." };
  }

  if (input.initial_amount > 0) {
    const { data: updated, error: txErr } = await supabase.rpc(
      "rpc_record_investment_tx",
      {
        p_investment_id: created.id,
        p_action: "buy",
        p_amount: Math.round(input.initial_amount),
        p_account_id: input.account_id || null,
        p_note: "Setoran awal investasi",
      }
    );
    if (txErr || !updated) {
      return { ok: false, error: txErr?.message ?? "Gagal mencatat modal awal." };
    }
    revalidatePath("/", "layout");
    return {
      ok: true,
      data: {
        ...updated,
        cost_basis: Number(updated.cost_basis),
        current_value: Number(updated.current_value),
      } as Investment,
    };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...created,
      cost_basis: Number(created.cost_basis),
      current_value: Number(created.current_value),
    } as Investment,
  };
}

export async function recordInvestmentTxAction(input: {
  investment_id: string;
  action: InvestmentActionType;
  amount: number;
  account_id: string | null;
  note: string;
}): Promise<ActionResult<Investment>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_record_investment_tx", {
    p_investment_id: input.investment_id,
    p_action: input.action,
    p_amount: Math.round(input.amount),
    p_account_id: input.account_id || null,
    p_note: input.note.trim(),
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal memperbarui investasi." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      cost_basis: Number(data.cost_basis),
      current_value: Number(data.current_value),
    } as Investment,
  };
}

export async function updateInvestmentMarketAction(input: {
  id: string;
  ticker: string | null;
  market_provider: NonNullable<Investment["market_provider"]>;
  units: number | null;
}): Promise<ActionResult<Investment>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase
    .from("investments")
    .update({
      ticker: input.ticker?.trim() || null,
      market_provider: input.market_provider,
      units: input.units && input.units > 0 ? input.units : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal menyimpan pengaturan API aset." };
  }
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      cost_basis: Number(data.cost_basis),
      current_value: Number(data.current_value),
      units: data.units !== null && data.units !== undefined ? Number(data.units) : null,
    } as Investment,
  };
}

export async function deleteInvestmentAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  const { error } = await supabase.from("investments").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function createDebtAction(input: {
  direction: DebtDirection;
  counterparty: string;
  amount: number;
  start_date: string;
  due_date: string | null;
  note: string;
  account_id: string | null;
}): Promise<ActionResult<Debt>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_create_debt", {
    p_direction: input.direction,
    p_counterparty: input.counterparty.trim(),
    p_amount: Math.round(input.amount),
    p_start_date: input.start_date,
    p_due_date: input.due_date || null,
    p_note: input.note.trim(),
    p_account_id: input.account_id || null,
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal mencatat utang/piutang." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      total_amount: Number(data.total_amount),
      remaining_amount: Number(data.remaining_amount),
    } as Debt,
  };
}

export async function payDebtAction(input: {
  debt_id: string;
  amount: number;
  account_id: string | null;
  create_tx: boolean;
  note: string;
}): Promise<ActionResult<Debt>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_pay_debt", {
    p_debt_id: input.debt_id,
    p_amount: Math.round(input.amount),
    p_account_id: input.account_id || null,
    p_create_tx: input.create_tx,
    p_note: input.note.trim(),
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal mencatat pembayaran." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      total_amount: Number(data.total_amount),
      remaining_amount: Number(data.remaining_amount),
    } as Debt,
  };
}

export async function updateDebtAction(input: {
  id: string;
  counterparty: string;
  due_date: string | null;
  note: string;
}): Promise<ActionResult<Debt>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const cleanCounterparty = input.counterparty.trim();
  if (!cleanCounterparty) {
    return { ok: false, error: "Nama pihak wajib diisi." };
  }

  const { data, error } = await supabase.rpc("rpc_update_debt", {
    p_debt_id: input.id,
    p_counterparty: cleanCounterparty,
    p_due_date: input.due_date || null,
    p_note: input.note.trim(),
  });

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal memperbarui utang/piutang." };
  }
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      total_amount: Number(data.total_amount),
      remaining_amount: Number(data.remaining_amount),
    } as Debt,
  };
}

export async function deleteDebtAction(debtId: string): Promise<ActionResult> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  const { error } = await supabase.rpc("rpc_delete_debt", { p_debt_id: debtId });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function createRecurringRuleAction(input: {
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
}): Promise<ActionResult<RecurringRule>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase
    .from("recurring_rules")
    .insert({
      user_id: user.id,
      title: input.title.trim(),
      type: input.type,
      account_id: input.account_id,
      to_account_id: input.type === "transfer" ? input.to_account_id : null,
      category_id: input.type === "transfer" ? null : input.category_id,
      amount: Math.round(input.amount),
      frequency: input.frequency,
      day_of_month: input.frequency === "monthly" ? input.day_of_month : null,
      next_run_date: input.next_run_date,
      auto_create: input.auto_create,
      is_active: true,
    })
    .select("*")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal membuat jadwal berulang." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: { ...data, amount: Number(data.amount) } as RecurringRule,
  };
}

export async function updateRecurringRuleAction(input: {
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
}): Promise<ActionResult<RecurringRule>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const cleanTitle = input.title.trim();
  const nextAmount = Math.round(input.amount);
  if (!cleanTitle) {
    return { ok: false, error: "Judul jadwal berulang wajib diisi." };
  }
  if (!Number.isFinite(nextAmount) || nextAmount <= 0) {
    return { ok: false, error: "Nominal jadwal harus lebih dari 0." };
  }
  if (
    input.type === "transfer" &&
    (!input.to_account_id || input.to_account_id === input.account_id)
  ) {
    return { ok: false, error: "Pilih akun tujuan transfer yang berbeda." };
  }

  const nextDayOfMonth =
    input.frequency === "monthly" && input.day_of_month !== null
      ? Math.min(31, Math.max(1, Math.round(input.day_of_month)))
      : null;

  const { data, error } = await supabase
    .from("recurring_rules")
    .update({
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
    })
    .eq("id", input.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return { ok: false, error: error?.message ?? "Gagal memperbarui jadwal berulang." };
  }

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: {
      ...data,
      amount: Number(data.amount),
      day_of_month: data.day_of_month !== null ? Number(data.day_of_month) : null,
    } as RecurringRule,
  };
}

export async function toggleRecurringRuleAction(
  id: string,
  patch: { is_active?: boolean; auto_create?: boolean }
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  const { error } = await supabase
    .from("recurring_rules")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function executeRecurringNowAction(
  ruleId: string,
  runDate: string
): Promise<ActionResult<RecurringRule>> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { data, error } = await supabase.rpc("rpc_execute_recurring_rule", {
    p_rule_id: ruleId,
    p_run_date: runDate,
  });

  if (error || !data) return { ok: false, error: error?.message ?? "Gagal menjalankan jadwal." };
  revalidatePath("/", "layout");
  return {
    ok: true,
    data: { ...data, amount: Number(data.amount) } as RecurringRule,
  };
}

export async function deleteRecurringRuleAction(id: string): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };
  const { error } = await supabase
    .from("recurring_rules")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function updateProfileAction(
  input: Partial<UserProfile>
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const needs = Number(input.target_needs_pct ?? 50);
  const wants = Number(input.target_wants_pct ?? 30);
  const savings = Number(input.target_savings_pct ?? 20);
  if (needs + wants + savings !== 100) {
    return { ok: false, error: "Total rasio Needs + Wants + Savings harus 100%." };
  }

  const updatePayload: Record<string, unknown> = {
    full_name: (input.full_name ?? "").trim(),
    timezone: input.timezone ?? "Asia/Jakarta",
    payday: Math.min(28, Math.max(1, Number(input.payday ?? 1))),
    emergency_fund_months: Math.min(
      24,
      Math.max(1, Number(input.emergency_fund_months ?? 6))
    ),
    emergency_fund_manual_target:
      input.emergency_fund_manual_target && input.emergency_fund_manual_target > 0
        ? Math.round(input.emergency_fund_manual_target)
        : null,
    target_needs_pct: needs,
    target_wants_pct: wants,
    target_savings_pct: savings,
    updated_at: new Date().toISOString(),
  };

  if (typeof input.username === "string") {
    const cleanUsername = input.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      return {
        ok: false,
        error: "Username harus 3–20 karakter (huruf kecil, angka, atau underscore _).",
      };
    }
    updatePayload.username = cleanUsername;
  }

  const { error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Username tersebut sudah dipakai pengguna lain." };
    }
    return { ok: false, error: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function saveDashboardLayoutAction(
  layout: DashboardLayoutData
): Promise<ActionResult<DashboardLayoutData>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const safeLayout = sanitizeDashboardLayout(layout);

  const { error } = await supabase.from("dashboard_layouts").upsert(
    {
      user_id: user.id,
      layout: safeLayout,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: safeLayout };
}

// ============================================================
// FASE 3 ACTIONS: RECEIPT STORAGE HELPERS & TELEGRAM LINKING
// ============================================================

export async function discardReceiptDraftAction(
  receiptPath: string
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  if (!receiptPath.startsWith(`${user.id}/`)) {
    return { ok: false, error: "Akses ditolak." };
  }

  await supabase.storage.from("receipts").remove([receiptPath]);
  return { ok: true, data: undefined };
}

export async function getReceiptSignedUrlAction(
  receiptPath: string
): Promise<ActionResult<string>> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  if (!receiptPath.startsWith(`${user.id}/`)) {
    return { ok: false, error: "Akses struk ditolak." };
  }

  const { data, error } = await supabase.storage
    .from("receipts")
    .createSignedUrl(receiptPath, 300);

  if (error || !data?.signedUrl) {
    return { ok: false, error: error?.message ?? "Gagal membuka foto struk." };
  }

  return { ok: true, data: data.signedUrl };
}

export async function generateTelegramLinkCodeAction(): Promise<
  ActionResult<TelegramLinkCode>
> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  // Clear unused old codes for this user first
  await supabase
    .from("telegram_link_codes")
    .delete()
    .eq("user_id", user.id)
    .is("used_at", null);

  const { error } = await supabase.from("telegram_link_codes").insert({
    code,
    user_id: user.id,
    expires_at: expiresAt,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true, data: { code, expires_at: expiresAt } };
}

export async function updateTelegramPrefsAction(input: {
  notify_reminders: boolean;
  notify_weekly_digest: boolean;
  notify_monthly_digest: boolean;
}): Promise<ActionResult> {
  const { supabase, error: authErr } = await getAuthedClient();
  if (!supabase || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { error } = await supabase.rpc("rpc_update_telegram_prefs", {
    p_notify_reminders: input.notify_reminders,
    p_notify_weekly_digest: input.notify_weekly_digest,
    p_notify_monthly_digest: input.notify_monthly_digest,
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/settings");
  return { ok: true, data: undefined };
}

export async function unlinkTelegramAction(): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) return { ok: false, error: authErr ?? "Unauthorized" };

  const { error } = await supabase
    .from("telegram_links")
    .delete()
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function deleteUserAccountAction(
  confirmText: string
): Promise<ActionResult> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", user.id)
    .maybeSingle();

  const expected = (profileRow?.username ?? "").trim().toLowerCase() || "hapus";
  if (confirmText.trim().toLowerCase() !== expected) {
    return {
      ok: false,
      error: `Konfirmasi tidak cocok. Ketik "${expected}" untuk menghapus akun secara permanen.`,
    };
  }

  // Best-effort cleanup of stored receipt files in user's folder
  try {
    const pathsToRemove = new Set<string>();
    const [{ data: listed }, { data: txReceipts }, { data: draftReceipts }] =
      await Promise.all([
        supabase.storage.from("receipts").list(user.id, { limit: 1000 }),
        supabase
          .from("transactions")
          .select("receipt_path")
          .eq("user_id", user.id)
          .not("receipt_path", "is", null),
        supabase
          .from("telegram_pending_drafts")
          .select("receipt_path")
          .eq("user_id", user.id)
          .not("receipt_path", "is", null),
      ]);

    for (const item of listed ?? []) {
      if (item.name) pathsToRemove.add(`${user.id}/${item.name}`);
    }
    for (const row of txReceipts ?? []) {
      if (typeof row.receipt_path === "string" && row.receipt_path.startsWith(`${user.id}/`)) {
        pathsToRemove.add(row.receipt_path);
      }
    }
    for (const row of draftReceipts ?? []) {
      if (typeof row.receipt_path === "string" && row.receipt_path.startsWith(`${user.id}/`)) {
        pathsToRemove.add(row.receipt_path);
      }
    }

    if (pathsToRemove.size > 0) {
      await supabase.storage.from("receipts").remove(Array.from(pathsToRemove));
    }
  } catch {
    // Ignore storage cleanup errors so account deletion can still proceed
  }

  const { error: rpcError } = await supabase.rpc("rpc_delete_user_account");
  if (rpcError) {
    return { ok: false, error: rpcError.message };
  }

  try {
    const client = await clerkClient();
    await client.users.deleteUser(user.id);
  } catch (clerkErr) {
    const msg =
      clerkErr instanceof Error
        ? clerkErr.message
        : "Gagal menghapus akun autentikasi Clerk.";
    return {
      ok: false,
      error: `Data DompetKu sudah dihapus, tetapi akun login Clerk gagal dihapus: ${msg}`,
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export interface LiveSyncSnapshot {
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
}

export async function fetchLiveSyncSnapshotAction(): Promise<
  ActionResult<LiveSyncSnapshot>
> {
  const { supabase, user, error: authErr } = await getAuthedClient();
  if (!supabase || !user || authErr) {
    return { ok: false, error: authErr ?? "Unauthorized" };
  }

  const userId = user.id;

  const [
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
  ] = await Promise.all([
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
      .select(
        "telegram_username, notify_reminders, notify_weekly_digest, notify_monthly_digest, linked_at"
      )
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const firstError =
    accountsRes.error ??
    categoriesRes.error ??
    txRes.error ??
    budgetsRes.error ??
    goalsRes.error ??
    wishlistRes.error ??
    investmentsRes.error ??
    debtsRes.error ??
    debtPaymentsRes.error ??
    recurringRes.error ??
    telegramRes.error;

  if (firstError) {
    return { ok: false, error: firstError.message };
  }

  return {
    ok: true,
    data: {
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
    },
  };
}
