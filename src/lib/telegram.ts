import { timingSafeEqual } from "node:crypto";
import type { AiTransactionDraft } from "./ai-parser";
import { formatIDR } from "./format";

export interface TelegramUpdate {
  update_id?: number;
  message?: {
    message_id?: number;
    chat?: { id?: number };
    from?: { username?: string; first_name?: string };
    text?: string;
    caption?: string;
    photo?: Array<{ file_id: string; width?: number; height?: number; file_size?: number }>;
  };
  callback_query?: {
    id: string;
    data?: string;
    from?: { username?: string };
    message?: {
      message_id?: number;
      chat?: { id?: number };
    };
  };
}

export type ParsedTelegramAction =
  | { kind: "start"; chatId: number; messageId?: number; username: string }
  | { kind: "link"; chatId: number; messageId?: number; username: string; code: string }
  | { kind: "balance"; chatId: number; messageId?: number; username: string }
  | { kind: "summary"; chatId: number; messageId?: number; username: string }
  | {
      kind: "receipt_photo";
      chatId: number;
      messageId?: number;
      username: string;
      fileId: string;
      caption: string;
    }
  | {
      kind: "quick_text";
      chatId: number;
      messageId?: number;
      username: string;
      text: string;
    }
  | {
      kind: "confirm_tx";
      callbackId: string;
      chatId: number;
      messageId: number;
      draftId: string;
    }
  | {
      kind: "cancel_tx";
      callbackId: string;
      chatId: number;
      messageId: number;
      draftId: string;
    }
  | {
      kind: "exec_recurring";
      callbackId: string;
      chatId: number;
      messageId: number;
      ruleId: string;
    }
  | { kind: "ignore" };

export function verifyTelegramWebhookSecret(
  headerValue: string | null | undefined,
  expectedSecret: string | null | undefined
): boolean {
  const actual = (headerValue ?? "").trim();
  const expected = (expectedSecret ?? "").trim();
  if (!actual || !expected) return false;

  const actualBuf = Buffer.from(actual);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function parseTelegramUpdate(raw: unknown): ParsedTelegramAction {
  if (!raw || typeof raw !== "object") return { kind: "ignore" };
  const update = raw as TelegramUpdate;

  if (update.callback_query) {
    const cb = update.callback_query;
    const chatId = cb.message?.chat?.id;
    const messageId = cb.message?.message_id;
    const data = (cb.data ?? "").trim();
    if (typeof chatId !== "number" || typeof messageId !== "number" || !data) {
      return { kind: "ignore" };
    }

    if (data.startsWith("tx_ok:")) {
      const draftId = data.slice(6).trim();
      if (draftId) {
        return { kind: "confirm_tx", callbackId: cb.id, chatId, messageId, draftId };
      }
    }
    if (data.startsWith("tx_no:")) {
      const draftId = data.slice(6).trim();
      if (draftId) {
        return { kind: "cancel_tx", callbackId: cb.id, chatId, messageId, draftId };
      }
    }
    if (data.startsWith("rec_ok:")) {
      const ruleId = data.slice(7).trim();
      if (ruleId) {
        return { kind: "exec_recurring", callbackId: cb.id, chatId, messageId, ruleId };
      }
    }
    return { kind: "ignore" };
  }

  const msg = update.message;
  if (!msg || typeof msg.chat?.id !== "number") return { kind: "ignore" };

  const chatId = msg.chat.id;
  const messageId = msg.message_id;
  const username = (msg.from?.username ?? "").trim();
  const text = (msg.text ?? msg.caption ?? "").trim();

  // Support both `/link CODE` and Telegram 1-click deep-link `/start CODE`
  const linkMatch = text.match(/^\/(?:link|start)(?:@\w+)?\s+([A-Za-z0-9]{4,16})$/i);
  if (linkMatch) {
    return {
      kind: "link",
      chatId,
      messageId,
      username,
      code: linkMatch[1].toUpperCase(),
    };
  }

  if (/^\/(?:start|help)(?:@\w+)?$/i.test(text)) {
    return { kind: "start", chatId, messageId, username };
  }

  if (/^\/saldo(?:@\w+)?$/i.test(text)) {
    return { kind: "balance", chatId, messageId, username };
  }

  if (/^\/rekap(?:@\w+)?$/i.test(text)) {
    return { kind: "summary", chatId, messageId, username };
  }

  if (Array.isArray(msg.photo) && msg.photo.length > 0) {
    const largest = msg.photo[msg.photo.length - 1];
    if (largest?.file_id) {
      return {
        kind: "receipt_photo",
        chatId,
        messageId,
        username,
        fileId: largest.file_id,
        caption: text,
      };
    }
  }

  if (text.length > 0 && !text.startsWith("/")) {
    return { kind: "quick_text", chatId, messageId, username, text };
  }

  return { kind: "ignore" };
}

export function escapeTelegramHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function formatTelegramDraftCard(
  draft: AiTransactionDraft,
  labels: {
    accountName: string;
    toAccountName?: string | null;
    categoryName?: string | null;
  }
): string {
  const typeLabel =
    draft.type === "income"
      ? "Pemasukan"
      : draft.type === "transfer"
        ? "Transfer"
        : "Pengeluaran";
  const prefix = draft.type === "income" ? "+" : draft.type === "expense" ? "-" : "";

  const lines: string[] = [
    `<b>🧾 Konfirmasi Draft DompetKu</b>`,
    ``,
    `• <b>Jenis:</b> ${typeLabel}`,
    `• <b>Nominal:</b> ${prefix}${escapeTelegramHtml(formatIDR(draft.amount))}`,
    `• <b>Merchant:</b> ${escapeTelegramHtml(draft.merchant)}`,
    `• <b>Akun:</b> ${escapeTelegramHtml(labels.accountName)}${
      draft.type === "transfer" && labels.toAccountName
        ? ` → ${escapeTelegramHtml(labels.toAccountName)}`
        : ""
    }`,
  ];

  if (draft.type !== "transfer" && labels.categoryName) {
    lines.push(`• <b>Kategori:</b> ${escapeTelegramHtml(labels.categoryName)}`);
  }

  lines.push(`• <b>Tanggal:</b> ${escapeTelegramHtml(draft.occurred_at)}`);

  if (draft.note) {
    lines.push(`• <b>Catatan:</b> ${escapeTelegramHtml(draft.note)}`);
  }

  if (draft.items.length > 0) {
    lines.push(``);
    lines.push(`<b>Rincian Item:</b>`);
    for (const item of draft.items.slice(0, 6)) {
      lines.push(
        `  - ${escapeTelegramHtml(item.name)}: ${escapeTelegramHtml(formatIDR(item.price))}`
      );
    }
  }

  lines.push(``);
  lines.push(`<i>Tekan Simpan untuk mencatat ke Buku Kas.</i>`);
  return lines.join("\n");
}

function getTelegramBotToken(): string | null {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  if (!token || token.includes("your-bot-token")) return null;
  return token;
}

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export async function sendTelegramMessage(
  chatId: number,
  text: string,
  options?: {
    replyMarkup?: { inline_keyboard: TelegramInlineButton[][] };
    replyToMessageId?: number;
  }
): Promise<{ ok: boolean; messageId?: number }> {
  const token = getTelegramBotToken();
  if (!token) return { ok: false };

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(options?.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
      ...(options?.replyToMessageId
        ? { reply_to_message_id: options.replyToMessageId }
        : {}),
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) return { ok: false };
  const json = (await res.json()) as {
    ok?: boolean;
    result?: { message_id?: number };
  };
  return { ok: Boolean(json.ok), messageId: json.result?.message_id };
}

export async function editTelegramMessage(
  chatId: number,
  messageId: number,
  text: string
): Promise<boolean> {
  const token = getTelegramBotToken();
  if (!token) return false;

  const res = await fetch(`https://api.telegram.org/bot${token}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(10000),
  });
  return res.ok;
}

export async function answerTelegramCallback(
  callbackId: string,
  text?: string
): Promise<void> {
  const token = getTelegramBotToken();
  if (!token) return;

  await fetch(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      callback_query_id: callbackId,
      ...(text ? { text } : {}),
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => {
    // non-fatal
  });
}

export async function downloadTelegramPhoto(
  fileId: string
): Promise<{ buffer: ArrayBuffer; mimeType: string; ext: string } | null> {
  const token = getTelegramBotToken();
  if (!token) return null;

  const infoRes = await fetch(
    `https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!infoRes.ok) return null;
  const info = (await infoRes.json()) as {
    ok?: boolean;
    result?: { file_path?: string; file_size?: number };
  };
  const filePath = info.result?.file_path;
  if (!filePath) return null;
  if ((info.result?.file_size ?? 0) > 5 * 1024 * 1024) return null;

  const fileRes = await fetch(
    `https://api.telegram.org/file/bot${token}/${filePath}`,
    { signal: AbortSignal.timeout(12000) }
  );
  if (!fileRes.ok) return null;

  const buffer = await fileRes.arrayBuffer();
  const lower = filePath.toLowerCase();
  const ext = lower.endsWith(".png")
    ? "png"
    : lower.endsWith(".webp")
      ? "webp"
      : "jpg";
  const mimeType =
    ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";

  return { buffer, mimeType, ext };
}
