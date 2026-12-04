import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { escapeTelegramHtml, sendTelegramMessage } from "@/lib/telegram";
import { toLocalDateKey } from "@/lib/analytics";
import { formatIDR } from "@/lib/format";
import type { Account, Debt, RecurringRule } from "@/types/finance";

export const maxDuration = 60;

function isAuthorizedCron(request: Request): boolean {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${secret}`;
}

function daysBetweenYmd(fromYmd: string, toYmd: string): number {
  const [fy, fm, fd] = fromYmd.split("-").map(Number);
  const [ty, tm, td] = toYmd.split("-").map(Number);
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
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

  const nowIso = new Date().toISOString();
  const todayWib = toLocalDateKey(nowIso, "Asia/Jakarta");
  const todayDayNum = Number(todayWib.slice(8, 10));

  // 1. Expire stale pending drafts
  await admin
    .from("telegram_pending_drafts")
    .update({ status: "expired" })
    .eq("status", "pending")
    .lt("expires_at", nowIso);

  // 2. Fetch all Telegram reminder subscribers
  const { data: links } = await admin
    .from("telegram_links")
    .select("user_id, telegram_chat_id")
    .eq("notify_reminders", true);

  let sentCount = 0;
  let autoExecutedCount = 0;

  for (const link of (links ?? []) as Array<{
    user_id: string;
    telegram_chat_id: number;
  }>) {
    // Idempotency guard per user per day
    const { data: existingLog } = await admin
      .from("cron_delivery_logs")
      .select("id")
      .eq("user_id", link.user_id)
      .eq("job_type", "reminder_daily")
      .eq("period_key", todayWib)
      .maybeSingle();

    if (existingLog) continue;

    const [accRes, debtRes, ruleRes] = await Promise.all([
      admin
        .from("accounts")
        .select("*")
        .eq("user_id", link.user_id)
        .eq("is_archived", false),
      admin
        .from("debts")
        .select("*")
        .eq("user_id", link.user_id)
        .neq("status", "paid"),
      admin
        .from("recurring_rules")
        .select("*")
        .eq("user_id", link.user_id)
        .eq("is_active", true)
        .lte("next_run_date", todayWib),
    ]);

    const accounts = (accRes.data ?? []) as Account[];
    const debts = (debtRes.data ?? []) as Debt[];
    const dueRules = (ruleRes.data ?? []) as RecurringRule[];

    const reminderLines: string[] = [];
    const manualButtons: Array<Array<{ text: string; callback_data: string }>> = [];

    // Credit cards due in 0..3 days
    for (const acc of accounts) {
      if (acc.type !== "credit_card" || !acc.due_day || Number(acc.balance) <= 0) continue;
      const diff = acc.due_day - todayDayNum;
      if (diff >= 0 && diff <= 3) {
        reminderLines.push(
          `💳 <b>Tagihan ${escapeTelegramHtml(acc.name)}</b>: ${escapeTelegramHtml(
            formatIDR(Number(acc.balance))
          )} (${diff === 0 ? "Jatuh tempo HARI INI" : `H-${diff}`})`
        );
      }
    }

    // Debts & receivables due in 0..3 days
    for (const d of debts) {
      if (!d.due_date) continue;
      const diff = daysBetweenYmd(todayWib, d.due_date);
      if (diff >= 0 && diff <= 3) {
        const label = d.direction === "debt" ? "Utang ke" : "Piutang dari";
        reminderLines.push(
          `🤝 <b>${label} ${escapeTelegramHtml(d.counterparty)}</b>: ${escapeTelegramHtml(
            formatIDR(Number(d.remaining_amount))
          )} (${diff === 0 ? "HARI INI" : `H-${diff}`})`
        );
      }
    }

    // Recurring rules due today
    for (const rule of dueRules) {
      if (rule.auto_create) {
        const { error: execErr } = await admin.rpc("internal_rpc_execute_recurring_rule", {
          p_user_id: link.user_id,
          p_rule_id: rule.id,
          p_run_date: todayWib,
        });
        if (!execErr) {
          autoExecutedCount += 1;
          reminderLines.push(
            `🔁 <b>Otomatis dicatat:</b> ${escapeTelegramHtml(
              rule.title
            )} — ${escapeTelegramHtml(formatIDR(Number(rule.amount)))}`
          );
        }
      } else {
        reminderLines.push(
          `⏰ <b>Tagihan rutin:</b> ${escapeTelegramHtml(
            rule.title
          )} — ${escapeTelegramHtml(formatIDR(Number(rule.amount)))}`
        );
        manualButtons.push([
          {
            text: `✅ Catat "${rule.title.slice(0, 24)}"`,
            callback_data: `rec_ok:${rule.id}`,
          },
        ]);
      }
    }

    if (reminderLines.length > 0) {
      const msg = [
        `<b>🔔 Pengingat DompetKu (${todayWib})</b>`,
        "",
        ...reminderLines,
      ].join("\n");

      const sent = await sendTelegramMessage(link.telegram_chat_id, msg, {
        ...(manualButtons.length > 0
          ? { replyMarkup: { inline_keyboard: manualButtons } }
          : {}),
      });

      if (sent.ok) {
        sentCount += 1;
        await admin.from("cron_delivery_logs").insert({
          user_id: link.user_id,
          job_type: "reminder_daily",
          period_key: todayWib,
        });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    data: { date: todayWib, sentCount, autoExecutedCount },
  });
}
