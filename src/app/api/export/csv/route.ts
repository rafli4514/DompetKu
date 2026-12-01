import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { PREVIEW_WORKSPACE } from "@/lib/preview-data";
import { effectiveExpenseAmount, toLocalDateKey } from "@/lib/analytics";
import type { Account, Category, Transaction } from "@/types/finance";

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const accountId = searchParams.get("accountId");
  const categoryId = searchParams.get("categoryId");
  const type = searchParams.get("type");

  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." } },
      { status: 401 }
    );
  }

  let accounts: Account[] = [];
  let categories: Category[] = [];
  let transactions: Transaction[] = [];
  let timezone = "Asia/Jakarta";

  if (!isSupabaseConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }
    accounts = PREVIEW_WORKSPACE.accounts;
    categories = PREVIEW_WORKSPACE.categories;
    transactions = PREVIEW_WORKSPACE.transactions;
    timezone = PREVIEW_WORKSPACE.profile.timezone;
  } else {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }

    const [profileRes, accRes, catRes, txRes] = await Promise.all([
      supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
      supabase.from("accounts").select("id, name, type").eq("user_id", userId),
      supabase.from("categories").select("id, name").eq("user_id", userId),
      supabase
        .from("transactions")
        .select("*")
        .eq("user_id", userId)
        .order("occurred_at", { ascending: false }),
    ]);

    timezone = profileRes.data?.timezone ?? "Asia/Jakarta";
    accounts = (accRes.data ?? []) as Account[];
    categories = (catRes.data ?? []) as Category[];
    transactions = (txRes.data ?? []) as Transaction[];
  }

  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const filtered = transactions.filter((tx) => {
    const dateKey = toLocalDateKey(tx.occurred_at, timezone);
    if (from && dateKey < from) return false;
    if (to && dateKey > to) return false;
    if (accountId && tx.account_id !== accountId && tx.to_account_id !== accountId) {
      return false;
    }
    if (categoryId && tx.category_id !== categoryId) return false;
    if (type && type !== "all" && tx.type !== type) return false;
    return true;
  });

  const headers = [
    "Tanggal",
    "Jenis",
    "Akun",
    "Akun Tujuan",
    "Kategori",
    "Merchant",
    "Nominal (IDR)",
    "Porsi Piutang Split",
    "Pengeluaran Pribadi",
    "Catatan",
    "Sumber",
  ];

  const rows = filtered.map((tx) => [
    toLocalDateKey(tx.occurred_at, timezone),
    tx.type.toUpperCase(),
    accMap.get(tx.account_id) ?? "-",
    tx.to_account_id ? accMap.get(tx.to_account_id) ?? "-" : "-",
    tx.category_id ? catMap.get(tx.category_id) ?? "-" : "-",
    tx.merchant,
    tx.amount,
    tx.split_receivable_total ?? 0,
    effectiveExpenseAmount(tx),
    tx.note,
    tx.source,
  ]);

  const csvBody = [headers, ...rows]
    .map((line) => line.map(escapeCsvCell).join(","))
    .join("\r\n");

  const filename = `dompetku-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(`\uFEFF${csvBody}`, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
