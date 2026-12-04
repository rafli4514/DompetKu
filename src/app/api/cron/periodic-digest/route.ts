import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { escapeTelegramHtml, sendTelegramMessage } from "@/lib/telegram";
import { computeMonthlyAnalytics, toLocalDateKey } from "@/lib/analytics";
import { formatIDR } from "@/lib/format";
import type {
  Account,
  Category,
  MonthlyBudget,
  Transaction,
  UserProfile,
} from "@/types/finance";

export const maxDuration = 60;

function isAuthorizedCron(request: Request): boolean {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${secret}`;
}

function getPreviousMonthKey(ymd: string): string {
  const [y, m] = ymd.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function GET(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase service role belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("force"); // "weekly" | "monthly"

  const nowIso = new Date().toISOString();
  const todayWib = toLocalDateKey(nowIso, "Asia/Jakarta");
  const [y, m, d] = todayWib.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday

  const runWeekly = force === "weekly" || dow === 0;
  const runMonthly = force === "monthly" || d === 1;

  if (!runWeekly && !runMonthly) {
    return NextResponse.json({
      ok: true,
      data: { date: todayWib, skipped: true, reason: "Bukan hari Minggu atau tanggal 1." },
    });
  }

  let weeklySent = 0;
  let monthlySent = 0;

  if (runWeekly) {
    const sevenDaysAgo = new Date(Date.UTC(y, m - 1, d - 6))
      .toISOString()
      .slice(0, 10);
    const { data: links } = await admin
      .from("telegram_links")
      .select("user_id, telegram_chat_id")
      .eq("notify_weekly_digest", true);

    for (const link of (links ?? []) as Array<{
      user_id: string;
      telegram_chat_id: number;
    }>) {
      const { data: existing } = await admin
        .from("cron_delivery_logs")
        .select("id")
        .eq("user_id", link.user_id)
        .eq("job_type", "digest_weekly")
        .eq("period_key", todayWib)
        .maybeSingle();
      if (existing) continue;

      const { data: txs } = await admin
        .from("transactions")
        .select("*")
        .eq("user_id", link.user_id)
        .gte("occurred_at", `${sevenDaysAgo}T00:00:00+07:00`);

      let income = 0;
      let expense = 0;
      for (const tx of (txs ?? []) as Transaction[]) {
        if (tx.is_debt_settlement || tx.is_investment_flow) continue;
        if (tx.type === "income") income += Number(tx.amount);
        if (tx.type === "expense") {
          expense += Math.max(
            0,
            Number(tx.amount) - Number(tx.split_receivable_total ?? 0)
          );
        }
      }

      const net = income - expense;
      const msg = [
        `<b>📅 Rekap Mingguan DompetKu</b>`,
        `<i>${sevenDaysAgo} s/d ${todayWib}</i>`,
        "",
        `• <b>Pemasukan:</b> +${escapeTelegramHtml(formatIDR(income))}`,
        `• <b>Pengeluaran:</b> -${escapeTelegramHtml(formatIDR(expense))}`,
        `• <b>Selisih:</b> ${net >= 0 ? "+" : ""}${escapeTelegramHtml(formatIDR(net))}`,
      ].join("\n");

      const sent = await sendTelegramMessage(link.telegram_chat_id, msg);
      if (sent.ok) {
        weeklySent += 1;
        await admin.from("cron_delivery_logs").insert({
          user_id: link.user_id,
          job_type: "digest_weekly",
          period_key: todayWib,
        });
      }
    }
  }

  if (runMonthly) {
    const prevMonth = getPreviousMonthKey(todayWib);
    const { data: links } = await admin
      .from("telegram_links")
      .select("user_id, telegram_chat_id")
      .eq("notify_monthly_digest", true);

    for (const link of (links ?? []) as Array<{
      user_id: string;
      telegram_chat_id: number;
    }>) {
      const { data: existing } = await admin
        .from("cron_delivery_logs")
        .select("id")
        .eq("user_id", link.user_id)
        .eq("job_type", "digest_monthly")
        .eq("period_key", prevMonth)
        .maybeSingle();
      if (existing) continue;

      const [profRes, accRes, catRes, txRes, budRes] = await Promise.all([
        admin.from("profiles").select("*").eq("id", link.user_id).maybeSingle(),
        admin.from("accounts").select("*").eq("user_id", link.user_id),
        admin.from("categories").select("*").eq("user_id", link.user_id),
        admin.from("transactions").select("*").eq("user_id", link.user_id),
        admin.from("budgets").select("*").eq("user_id", link.user_id),
      ]);

      const profile: UserProfile = (profRes.data as UserProfile | null) ?? {
        id: link.user_id,
        username: "user",
        full_name: "",
        email: "",
        currency: "IDR",
        timezone: "Asia/Jakarta",
        payday: 1,
        emergency_fund_months: 6,
        emergency_fund_manual_target: null,
        target_needs_pct: 50,
        target_wants_pct: 30,
        target_savings_pct: 20,
      };

      const analytics = computeMonthlyAnalytics(
        (txRes.data ?? []) as Transaction[],
        (catRes.data ?? []) as Category[],
        (budRes.data ?? []) as MonthlyBudget[],
        (accRes.data ?? []) as Account[],
        profile,
        prevMonth
      );

      const top3 = analytics.categoryBreakdown
        .slice(0, 3)
        .map(
          (c, i) =>
            `  ${i + 1}. ${escapeTelegramHtml(c.name)} (${c.percentage}%): ${escapeTelegramHtml(
              formatIDR(c.amount)
            )}`
        );

      const msg = [
        `<b>📊 Rekap Bulanan DompetKu (${prevMonth})</b>`,
        "",
        `• <b>Pemasukan:</b> +${escapeTelegramHtml(formatIDR(analytics.totalIncome))}`,
        `• <b>Pengeluaran:</b> -${escapeTelegramHtml(formatIDR(analytics.totalExpense))}`,
        `• <b>Selisih:</b> ${analytics.netCashflow >= 0 ? "+" : ""}${escapeTelegramHtml(
          formatIDR(analytics.netCashflow)
        )}`,
        `• <b>Rasio 50/30/20:</b> Needs ${analytics.actualNeedsPct}% · Wants ${analytics.actualWantsPct}% · Savings ${analytics.actualSavingsPct}%`,
        `• <b>Skor Kesehatan:</b> ${analytics.healthScore}/100`,
        ...(top3.length > 0 ? ["", "<b>Top 3 Pengeluaran:</b>", ...top3] : []),
      ].join("\n");

      const sent = await sendTelegramMessage(link.telegram_chat_id, msg);
      if (sent.ok) {
        monthlySent += 1;
        await admin.from("cron_delivery_logs").insert({
          user_id: link.user_id,
          job_type: "digest_monthly",
          period_key: prevMonth,
        });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    data: { date: todayWib, weeklySent, monthlySent },
  });
}
