import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  answerTelegramCallback,
  downloadTelegramPhoto,
  editTelegramMessage,
  escapeTelegramHtml,
  formatTelegramDraftCard,
  parseTelegramUpdate,
  sendTelegramMessage,
  verifyTelegramWebhookSecret,
} from "@/lib/telegram";
import {
  parseIndonesianQuickAddFallback,
  type AiTransactionDraft,
} from "@/lib/ai-parser";
import {
  isDirectGeminiConfigured,
  parseWithDirectGemini,
} from "@/lib/gemini-direct";
import {
  computeAccountTotals,
  computeMonthlyAnalytics,
  toLocalDateKey,
} from "@/lib/analytics";
import { formatIDR } from "@/lib/format";
import type {
  Account,
  Category,
  MonthlyBudget,
  Transaction,
  UserProfile,
} from "@/types/finance";

export const maxDuration = 30;

const WELCOME_TEXT = [
  "<b>👋 Halo dari DompetKu!</b>",
  "",
  "Bot ini membantu kamu mencatat transaksi langsung dari Telegram.",
  "",
  "<b>Cara mulai:</b>",
  "1. Buka menu <b>Pengaturan → Bot Telegram</b> di web DompetKu.",
  "2. Klik <b>Buat Kode Tautan</b>, lalu kirim <code>/link KODE</code> ke chat ini.",
  "",
  "<b>Fitur setelah tertaut:</b>",
  "• Kirim teks bebas: <i>kopi kenangan 28rb pakai gopay</i>",
  "• Kirim foto struk belanja / bukti QRIS untuk OCR otomatis",
  "• <code>/saldo</code> — cek saldo dompet &amp; tagihan CC",
  "• <code>/rekap</code> — ringkasan arus kas bulan ini",
].join("\n");

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

async function findLinkedUser(admin: AdminClient, chatId: number) {
  const { data } = await admin
    .from("telegram_links")
    .select("user_id, telegram_chat_id")
    .eq("telegram_chat_id", chatId)
    .maybeSingle();
  return data as { user_id: string; telegram_chat_id: number } | null;
}

async function sendDraftConfirmation(
  admin: AdminClient,
  params: {
    userId: string;
    chatId: number;
    replyToMessageId?: number;
    draft: AiTransactionDraft;
    source: "telegram_text" | "telegram_receipt";
    receiptPath: string | null;
    accounts: Account[];
    categories: Category[];
  }
) {
  const accMap = new Map(params.accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));

  const { data: savedDraft, error: draftErr } = await admin
    .from("telegram_pending_drafts")
    .insert({
      user_id: params.userId,
      telegram_chat_id: params.chatId,
      draft_payload: { ...params.draft, source: params.source },
      receipt_path: params.receiptPath,
      status: "pending",
    })
    .select("id")
    .single();

  if (draftErr || !savedDraft?.id) {
    await sendTelegramMessage(
      params.chatId,
      "❌ Gagal membuat draft transaksi. Silakan coba lagi.",
      { replyToMessageId: params.replyToMessageId }
    );
    return;
  }

  const draftId = String(savedDraft.id);
  const cardHtml = formatTelegramDraftCard(params.draft, {
    accountName:
      (params.draft.account_id ? accMap.get(params.draft.account_id) : null) ??
      "Akun Utama",
    toAccountName: params.draft.to_account_id
      ? accMap.get(params.draft.to_account_id) ?? null
      : null,
    categoryName: params.draft.category_id
      ? catMap.get(params.draft.category_id) ?? null
      : null,
  });

  const sent = await sendTelegramMessage(params.chatId, cardHtml, {
    replyToMessageId: params.replyToMessageId,
    replyMarkup: {
      inline_keyboard: [
        [
          { text: "✅ Simpan", callback_data: `tx_ok:${draftId}` },
          { text: "❌ Batal", callback_data: `tx_no:${draftId}` },
        ],
      ],
    },
  });

  if (sent.messageId) {
    await admin
      .from("telegram_pending_drafts")
      .update({ telegram_message_id: sent.messageId })
      .eq("id", draftId);
  }
}

export async function POST(request: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const incomingSecret = request.headers.get("x-telegram-bot-api-secret-token");
  if (!verifyTelegramWebhookSecret(incomingSecret, expectedSecret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase service role belum dikonfigurasi." },
      { status: 503 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const action = parseTelegramUpdate(rawBody);
  if (action.kind === "ignore") {
    return NextResponse.json({ ok: true });
  }

  try {
    if (action.kind === "start") {
      await sendTelegramMessage(action.chatId, WELCOME_TEXT);
      return NextResponse.json({ ok: true });
    }

    if (action.kind === "link") {
      const { data, error } = await admin.rpc("internal_rpc_link_telegram", {
        p_code: action.code,
        p_chat_id: action.chatId,
        p_username: action.username,
      });

      const payload = (data ?? {}) as { ok?: boolean; error?: string };
      const reply =
        !error && payload.ok
          ? "✅ <b>Akun DompetKu berhasil tertaut!</b>\n\nSekarang kamu bisa langsung kirim teks transaksi (mis. <i>kopi 28rb pakai gopay</i>), kirim foto struk/QRIS, atau ketik <code>/saldo</code> &amp; <code>/rekap</code>."
          : `❌ ${escapeTelegramHtml(
              payload.error || error?.message || "Gagal menautkan kode."
            )}`;
      await sendTelegramMessage(action.chatId, reply, {
        replyToMessageId: action.messageId,
      });
      return NextResponse.json({ ok: true });
    }

    // Callback query actions
    if (action.kind === "confirm_tx") {
      const { data: draftRow } = await admin
        .from("telegram_pending_drafts")
        .select("*")
        .eq("id", action.draftId)
        .eq("telegram_chat_id", action.chatId)
        .maybeSingle();

      if (!draftRow) {
        await answerTelegramCallback(action.callbackId, "Draft tidak ditemukan.");
        return NextResponse.json({ ok: true });
      }

      if (draftRow.status !== "pending") {
        await answerTelegramCallback(
          action.callbackId,
          draftRow.status === "confirmed"
            ? "Sudah tersimpan sebelumnya."
            : "Draft sudah tidak aktif."
        );
        return NextResponse.json({ ok: true });
      }

      if (draftRow.expires_at && new Date(draftRow.expires_at).getTime() < Date.now()) {
        await admin
          .from("telegram_pending_drafts")
          .update({ status: "expired" })
          .eq("id", action.draftId);
        await answerTelegramCallback(action.callbackId, "Draft sudah kedaluwarsa.");
        await editTelegramMessage(
          action.chatId,
          action.messageId,
          "⌛ <b>Draft sudah kedaluwarsa.</b> Kirim ulang transaksi jika ingin mencatat."
        );
        return NextResponse.json({ ok: true });
      }

      const payload = (draftRow.draft_payload ?? {}) as Partial<AiTransactionDraft> & {
        source?: string;
      };
      const occurredIso = payload.occurred_at
        ? `${payload.occurred_at}T12:00:00+07:00`
        : new Date().toISOString();

      const { error: recErr } = await admin.rpc("internal_rpc_record_transaction", {
        p_user_id: draftRow.user_id,
        p_type: payload.type ?? "expense",
        p_account_id: payload.account_id,
        p_to_account_id: payload.type === "transfer" ? payload.to_account_id ?? null : null,
        p_category_id: payload.type === "transfer" ? null : payload.category_id ?? null,
        p_amount: Math.round(Number(payload.amount ?? 0)),
        p_merchant: payload.merchant ?? "Transaksi Telegram",
        p_note: payload.note ?? "",
        p_occurred_at: occurredIso,
        p_receipt_path: draftRow.receipt_path ?? null,
        p_metadata: payload.items?.length ? { items: payload.items } : {},
        p_source: payload.source === "telegram_receipt" ? "telegram_receipt" : "telegram_text",
        p_idempotency_key: `tg_draft_${action.draftId}`,
        p_split_receivable_total: 0,
        p_is_debt_settlement: false,
        p_is_investment_flow: false,
      });

      if (recErr) {
        await answerTelegramCallback(action.callbackId, "Gagal menyimpan transaksi.");
        await editTelegramMessage(
          action.chatId,
          action.messageId,
          `❌ <b>Gagal menyimpan:</b> ${escapeTelegramHtml(recErr.message)}`
        );
        return NextResponse.json({ ok: true });
      }

      await admin
        .from("telegram_pending_drafts")
        .update({ status: "confirmed" })
        .eq("id", action.draftId);

      await answerTelegramCallback(action.callbackId, "Tersimpan ke DompetKu!");
      await editTelegramMessage(
        action.chatId,
        action.messageId,
        `✅ <b>Tersimpan ke DompetKu!</b>\n\n• <b>${escapeTelegramHtml(
          payload.merchant ?? "Transaksi"
        )}</b> — ${escapeTelegramHtml(formatIDR(Number(payload.amount ?? 0)))}`
      );
      return NextResponse.json({ ok: true });
    }

    if (action.kind === "cancel_tx") {
      const { data: draftRow } = await admin
        .from("telegram_pending_drafts")
        .select("id, receipt_path, status")
        .eq("id", action.draftId)
        .eq("telegram_chat_id", action.chatId)
        .maybeSingle();

      if (draftRow?.status === "pending") {
        await admin
          .from("telegram_pending_drafts")
          .update({ status: "cancelled" })
          .eq("id", action.draftId);

        if (draftRow.receipt_path) {
          await admin.storage
            .from("receipts")
            .remove([draftRow.receipt_path])
            .catch(() => {});
        }
      }

      await answerTelegramCallback(action.callbackId, "Draft dibatalkan.");
      await editTelegramMessage(
        action.chatId,
        action.messageId,
        "❌ <b>Draft transaksi dibatalkan.</b>"
      );
      return NextResponse.json({ ok: true });
    }

    if (action.kind === "exec_recurring") {
      const link = await findLinkedUser(admin, action.chatId);
      if (!link) {
        await answerTelegramCallback(action.callbackId, "Akun belum tertaut.");
        return NextResponse.json({ ok: true });
      }

      const today = toLocalDateKey(new Date().toISOString(), "Asia/Jakarta");
      const { error: execErr } = await admin.rpc("internal_rpc_execute_recurring_rule", {
        p_user_id: link.user_id,
        p_rule_id: action.ruleId,
        p_run_date: today,
      });

      if (execErr) {
        await answerTelegramCallback(action.callbackId, "Gagal mencatat tagihan.");
        return NextResponse.json({ ok: true });
      }

      await answerTelegramCallback(action.callbackId, "Tagihan rutin dicatat!");
      await editTelegramMessage(
        action.chatId,
        action.messageId,
        "✅ <b>Tagihan rutin berhasil dicatat ke Buku Kas DompetKu!</b>"
      );
      return NextResponse.json({ ok: true });
    }

    // All remaining actions require a linked DompetKu account
    const link = await findLinkedUser(admin, action.chatId);
    if (!link) {
      await sendTelegramMessage(
        action.chatId,
        "🔗 Akun Telegram kamu belum tertaut ke DompetKu.\n\nBuka <b>Pengaturan → Bot Telegram</b> di web DompetKu, buat kode 6 digit, lalu kirim <code>/link KODE</code> ke sini.",
        { replyToMessageId: action.messageId }
      );
      return NextResponse.json({ ok: true });
    }

    const userId = link.user_id;

    if (action.kind === "balance") {
      const { data: accRows } = await admin
        .from("accounts")
        .select("*")
        .eq("user_id", userId)
        .eq("is_archived", false)
        .order("sort_order", { ascending: true });

      const accounts = (accRows ?? []) as Account[];
      const totals = computeAccountTotals(accounts);
      const lines = [
        "<b>💳 Saldo DompetKu Aktif</b>",
        "",
        ...accounts.map((a) => {
          const tag = a.type === "credit_card" ? " (Tagihan CC)" : "";
          return `• <b>${escapeTelegramHtml(a.name)}</b>${tag}: ${escapeTelegramHtml(
            formatIDR(Number(a.balance))
          )}`;
        }),
        "",
        `💰 <b>Total Saldo Likuid:</b> ${escapeTelegramHtml(formatIDR(totals.liquidBalance))}`,
      ];
      if (totals.creditCardDebt > 0) {
        lines.push(
          `🧾 <b>Tagihan Kartu Kredit:</b> ${escapeTelegramHtml(formatIDR(totals.creditCardDebt))}`
        );
      }

      await sendTelegramMessage(action.chatId, lines.join("\n"), {
        replyToMessageId: action.messageId,
      });
      return NextResponse.json({ ok: true });
    }

    if (action.kind === "summary") {
      const [profRes, accRes, catRes, txRes, budRes] = await Promise.all([
        admin.from("profiles").select("*").eq("id", userId).maybeSingle(),
        admin.from("accounts").select("*").eq("user_id", userId),
        admin.from("categories").select("*").eq("user_id", userId),
        admin
          .from("transactions")
          .select("*")
          .eq("user_id", userId)
          .order("occurred_at", { ascending: false })
          .limit(500),
        admin.from("budgets").select("*").eq("user_id", userId),
      ]);

      const profile: UserProfile = (profRes.data as UserProfile | null) ?? {
        id: userId,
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
      const monthKey = toLocalDateKey(new Date().toISOString(), profile.timezone).slice(
        0,
        7
      );
      const analytics = computeMonthlyAnalytics(
        (txRes.data ?? []) as Transaction[],
        (catRes.data ?? []) as Category[],
        (budRes.data ?? []) as MonthlyBudget[],
        (accRes.data ?? []) as Account[],
        profile,
        monthKey
      );

      const topLines = analytics.categoryBreakdown
        .slice(0, 3)
        .map(
          (c, i) =>
            `  ${i + 1}. ${escapeTelegramHtml(c.name)} (${c.percentage}%): ${escapeTelegramHtml(
              formatIDR(c.amount)
            )}`
        );

      const lines = [
        `<b>📊 Rekap DompetKu (${monthKey})</b>`,
        "",
        `• <b>Pemasukan:</b> +${escapeTelegramHtml(formatIDR(analytics.totalIncome))}`,
        `• <b>Pengeluaran:</b> -${escapeTelegramHtml(formatIDR(analytics.totalExpense))}`,
        `• <b>Selisih:</b> ${analytics.netCashflow >= 0 ? "+" : ""}${escapeTelegramHtml(
          formatIDR(analytics.netCashflow)
        )}`,
        `• <b>Skor 50/30/20:</b> ${analytics.healthScore}/100`,
      ];
      if (topLines.length > 0) {
        lines.push("", "<b>Top Pengeluaran:</b>", ...topLines);
      }

      await sendTelegramMessage(action.chatId, lines.join("\n"), {
        replyToMessageId: action.messageId,
      });
      return NextResponse.json({ ok: true });
    }

    // Fetch user workspace context for AI extraction (quick_text / receipt_photo)
    const [profRes, accRes, catRes] = await Promise.all([
      admin.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
      admin.from("accounts").select("*").eq("user_id", userId),
      admin.from("categories").select("*").eq("user_id", userId),
    ]);

    const timezone = (profRes.data as { timezone?: string } | null)?.timezone ?? "Asia/Jakarta";
    const accounts = (accRes.data ?? []) as Account[];
    const categories = (catRes.data ?? []) as Category[];
    const today = toLocalDateKey(new Date().toISOString(), timezone);

    if (action.kind === "quick_text") {
      let draft: AiTransactionDraft | null = null;
      if (isDirectGeminiConfigured()) {
        draft = await parseWithDirectGemini({
          mode: "text",
          text: action.text,
          timezone,
          today,
          accounts,
          categories,
        }).catch(() => null);
      }
      if (!draft) {
        draft = parseIndonesianQuickAddFallback(action.text, accounts, categories, today);
      }

      if (!draft) {
        await sendTelegramMessage(
          action.chatId,
          "🤔 Nominal belum terbaca. Coba kirim dengan angka nominal, misalnya:\n<code>kopi kenangan 28rb pakai gopay</code>",
          { replyToMessageId: action.messageId }
        );
        return NextResponse.json({ ok: true });
      }

      await sendDraftConfirmation(admin, {
        userId,
        chatId: action.chatId,
        replyToMessageId: action.messageId,
        draft,
        source: "telegram_text",
        receiptPath: null,
        accounts,
        categories,
      });
      return NextResponse.json({ ok: true });
    }

    if (action.kind === "receipt_photo") {
      const downloaded = await downloadTelegramPhoto(action.fileId);
      if (!downloaded) {
        await sendTelegramMessage(
          action.chatId,
          "❌ Gagal mengunduh foto struk dari Telegram (maks 5 MB). Coba kirim ulang.",
          { replyToMessageId: action.messageId }
        );
        return NextResponse.json({ ok: true });
      }

      const ym = today.slice(0, 7);
      const receiptPath = `${userId}/${ym}/${crypto.randomUUID()}.${downloaded.ext}`;
      const { error: uploadErr } = await admin.storage
        .from("receipts")
        .upload(receiptPath, downloaded.buffer, {
          contentType: downloaded.mimeType,
          upsert: false,
        });

      const finalReceiptPath = uploadErr ? null : receiptPath;

      let draft: AiTransactionDraft | null = null;
      if (isDirectGeminiConfigured()) {
        const imageBase64 = Buffer.from(downloaded.buffer).toString("base64");
        draft = await parseWithDirectGemini({
          mode: "receipt",
          imageBase64,
          mimeType: downloaded.mimeType,
          timezone,
          today,
          accounts,
          categories,
        }).catch(() => null);
      }

      if (!draft && action.caption) {
        draft = parseIndonesianQuickAddFallback(action.caption, accounts, categories, today);
      }

      if (!draft) {
        await sendTelegramMessage(
          action.chatId,
          "⚠️ Struk belum terbaca jelas oleh AI. Coba foto lebih terang atau tambahkan caption nominal (mis. <i>belanja 45rb pakai gopay</i>).",
          { replyToMessageId: action.messageId }
        );
        return NextResponse.json({ ok: true });
      }

      await sendDraftConfirmation(admin, {
        userId,
        chatId: action.chatId,
        replyToMessageId: action.messageId,
        draft,
        source: "telegram_receipt",
        receiptPath: finalReceiptPath,
        accounts,
        categories,
      });
      return NextResponse.json({ ok: true });
    }
  } catch {
    // Always return 200 to Telegram after auth check so Telegram does not infinitely retry malformed updates
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: true });
}
