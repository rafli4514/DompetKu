import { describe, expect, it } from "vitest";
import {
  escapeTelegramHtml,
  formatTelegramDraftCard,
  parseTelegramUpdate,
  verifyTelegramWebhookSecret,
} from "./telegram";
import type { AiTransactionDraft } from "./ai-parser";

describe("verifyTelegramWebhookSecret", () => {
  it("accepts exact matching secret and rejects missing or wrong secret", () => {
    expect(verifyTelegramWebhookSecret("super-secret-token-123", "super-secret-token-123")).toBe(
      true
    );
    expect(verifyTelegramWebhookSecret("wrong-token", "super-secret-token-123")).toBe(false);
    expect(verifyTelegramWebhookSecret(null, "super-secret-token-123")).toBe(false);
    expect(verifyTelegramWebhookSecret("", "super-secret-token-123")).toBe(false);
    expect(verifyTelegramWebhookSecret("anything", "")).toBe(false);
  });
});

describe("parseTelegramUpdate", () => {
  it("classifies /start without code as start command", () => {
    expect(
      parseTelegramUpdate({
        message: {
          message_id: 10,
          chat: { id: 123456 },
          from: { username: "rafli" },
          text: "/start",
        },
      })
    ).toEqual({
      kind: "start",
      chatId: 123456,
      messageId: 10,
      username: "rafli",
    });
  });

  it("classifies both /link CODE and deep-link /start CODE as link command", () => {
    expect(
      parseTelegramUpdate({
        message: {
          message_id: 11,
          chat: { id: 123456 },
          from: { username: "rafli" },
          text: "/link ab12cd",
        },
      })
    ).toEqual({
      kind: "link",
      chatId: 123456,
      messageId: 11,
      username: "rafli",
      code: "AB12CD",
    });

    expect(
      parseTelegramUpdate({
        message: {
          message_id: 12,
          chat: { id: 123456 },
          from: { username: "rafli" },
          text: "/start XY98ZW",
        },
      })
    ).toEqual({
      kind: "link",
      chatId: 123456,
      messageId: 12,
      username: "rafli",
      code: "XY98ZW",
    });
  });

  it("classifies /saldo and /rekap commands", () => {
    expect(
      parseTelegramUpdate({
        message: { message_id: 13, chat: { id: 99 }, text: "/saldo" },
      })
    ).toMatchObject({ kind: "balance", chatId: 99 });

    expect(
      parseTelegramUpdate({
        message: { message_id: 14, chat: { id: 99 }, text: "/rekap" },
      })
    ).toMatchObject({ kind: "summary", chatId: 99 });
  });

  it("picks the highest-resolution photo file_id for receipt_photo messages", () => {
    expect(
      parseTelegramUpdate({
        message: {
          message_id: 15,
          chat: { id: 777 },
          caption: "struk makan siang",
          photo: [
            { file_id: "small_id", width: 90, height: 120 },
            { file_id: "large_id", width: 1280, height: 1920 },
          ],
        },
      })
    ).toEqual({
      kind: "receipt_photo",
      chatId: 777,
      messageId: 15,
      username: "",
      fileId: "large_id",
      caption: "struk makan siang",
    });
  });

  it("classifies callback_query for tx_ok, tx_no, and rec_ok", () => {
    expect(
      parseTelegramUpdate({
        callback_query: {
          id: "cb-1",
          data: "tx_ok:draft-uuid-1",
          from: { username: "rafli" },
          message: { message_id: 50, chat: { id: 777 } },
        },
      })
    ).toEqual({
      kind: "confirm_tx",
      callbackId: "cb-1",
      chatId: 777,
      messageId: 50,
      draftId: "draft-uuid-1",
    });

    expect(
      parseTelegramUpdate({
        callback_query: {
          id: "cb-2",
          data: "tx_no:draft-uuid-1",
          message: { message_id: 50, chat: { id: 777 } },
        },
      })
    ).toEqual({
      kind: "cancel_tx",
      callbackId: "cb-2",
      chatId: 777,
      messageId: 50,
      draftId: "draft-uuid-1",
    });

    expect(
      parseTelegramUpdate({
        callback_query: {
          id: "cb-3",
          data: "rec_ok:rule-uuid-9",
          message: { message_id: 51, chat: { id: 777 } },
        },
      })
    ).toEqual({
      kind: "exec_recurring",
      callbackId: "cb-3",
      chatId: 777,
      messageId: 51,
      ruleId: "rule-uuid-9",
    });
  });
});

describe("escapeTelegramHtml & formatTelegramDraftCard", () => {
  it("escapes HTML special characters cleanly", () => {
    expect(escapeTelegramHtml("A&W <Resto>")).toBe("A&amp;W &lt;Resto&gt;");
  });

  it("formats a receipt draft card with escaped merchant, Rupiah amount, and items", () => {
    const draft: AiTransactionDraft = {
      type: "expense",
      amount: 26620,
      merchant: "Toko A&B",
      category_id: "cat-food",
      account_id: "acc-cash",
      to_account_id: null,
      occurred_at: "2025-10-15",
      note: "Dine in",
      confidence: 0.95,
      items: [
        { name: "Jus Apel", price: 8000 },
        { name: "Jus Mangga", price: 14000 },
      ],
      provider: "direct_gemini",
    };

    const html = formatTelegramDraftCard(draft, {
      accountName: "Dompet Utama",
      categoryName: "Makan & Minum",
    });

    expect(html).toContain("Toko A&amp;B");
    expect(html).toContain("26.620");
    expect(html).toContain("Dompet Utama");
    expect(html).toContain("Makan &amp; Minum");
    expect(html).toContain("Jus Apel");
    expect(html).toContain("2025-10-15");
  });
});
