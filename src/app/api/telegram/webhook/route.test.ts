import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCreateAdminClient } = vi.hoisted(() => ({
  mockCreateAdminClient: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mockCreateAdminClient,
}));

import { POST } from "./route";

describe("POST /api/telegram/webhook", () => {
  const origBotToken = process.env.TELEGRAM_BOT_TOKEN;
  const origWebhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const origGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.TELEGRAM_BOT_TOKEN = "123456:test-telegram-bot-token";
    process.env.TELEGRAM_WEBHOOK_SECRET = "my-telegram-webhook-secret-32chars";
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (origBotToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
    else process.env.TELEGRAM_BOT_TOKEN = origBotToken;
    if (origWebhookSecret === undefined) delete process.env.TELEGRAM_WEBHOOK_SECRET;
    else process.env.TELEGRAM_WEBHOOK_SECRET = origWebhookSecret;
    if (origGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = origGeminiKey;
    vi.unstubAllGlobals();
  });

  it("rejects requests with missing or invalid X-Telegram-Bot-Api-Secret-Token with 401", async () => {
    const res = await POST(
      new Request("http://localhost/api/telegram/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": "wrong-secret",
        },
        body: JSON.stringify({ message: { chat: { id: 1 }, text: "/start" } }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("links account via /link CODE calling internal_rpc_link_telegram and replying to Telegram", async () => {
    const rpcMock = vi.fn().mockResolvedValue({ data: { ok: true, user_id: "user_1" }, error: null });
    mockCreateAdminClient.mockReturnValue({ rpc: rpcMock });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, result: { message_id: 99 } }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new Request("http://localhost/api/telegram/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": "my-telegram-webhook-secret-32chars",
        },
        body: JSON.stringify({
          message: {
            message_id: 5,
            chat: { id: 888999 },
            from: { username: "rafli" },
            text: "/link ab12cd",
          },
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith("internal_rpc_link_telegram", {
      p_code: "AB12CD",
      p_chat_id: 888999,
      p_username: "rafli",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as { chat_id: number; text: string };
    expect(sent.chat_id).toBe(888999);
    expect(sent.text).toContain("berhasil tertaut");
  });

  it("saves pending draft and sends inline Confirm/Cancel buttons for linked quick text", async () => {
    const insertDraftMock = vi.fn().mockReturnValue({
      select: () => ({
        single: async () => ({ data: { id: "draft-uuid-123" }, error: null }),
      }),
    });

    mockCreateAdminClient.mockReturnValue({
      from(table: string) {
        if (table === "telegram_links") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { user_id: "user_1", telegram_chat_id: 555 },
                }),
              }),
            }),
          };
        }
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { timezone: "Asia/Jakarta" } }),
              }),
            }),
          };
        }
        if (table === "accounts") {
          return {
            select: () => ({
              eq: async () => ({
                data: [
                  {
                    id: "acc-gopay",
                    name: "GoPay",
                    type: "ewallet",
                    balance: 500000,
                    is_archived: false,
                    is_emergency_fund: false,
                    sort_order: 0,
                  },
                ],
              }),
            }),
          };
        }
        if (table === "categories") {
          return {
            select: () => ({
              eq: async () => ({
                data: [
                  {
                    id: "cat-food",
                    name: "Makan & Minum",
                    type: "expense",
                    budget_group: "needs",
                    icon: "utensils",
                    is_default: true,
                  },
                ],
              }),
            }),
          };
        }
        if (table === "telegram_pending_drafts") {
          return {
            insert: insertDraftMock,
            update: () => ({ eq: async () => ({ error: null }) }),
          };
        }
        return { select: () => ({ eq: async () => ({ data: [] }) }) };
      },
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, result: { message_id: 101 } }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new Request("http://localhost/api/telegram/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": "my-telegram-webhook-secret-32chars",
        },
        body: JSON.stringify({
          message: {
            message_id: 20,
            chat: { id: 555 },
            from: { username: "rafli" },
            text: "kopi kenangan 28rb pakai gopay",
          },
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(insertDraftMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sent = JSON.parse(String(init.body)) as {
      text: string;
      reply_markup?: { inline_keyboard: Array<Array<{ callback_data: string }>> };
    };
    expect(sent.text).toContain("28.000");
    expect(sent.reply_markup?.inline_keyboard[0][0].callback_data).toBe("tx_ok:draft-uuid-123");
    expect(sent.reply_markup?.inline_keyboard[0][1].callback_data).toBe("tx_no:draft-uuid-123");
  });

  it("confirms pending draft idempotently on tx_ok callback and records transaction", async () => {
    const rpcMock = vi.fn().mockResolvedValue({ data: { id: "tx-recorded-1" }, error: null });
    const updateStatusMock = vi.fn().mockReturnValue({
      eq: async () => ({ error: null }),
    });

    mockCreateAdminClient.mockReturnValue({
      rpc: rpcMock,
      from(table: string) {
        if (table === "telegram_pending_drafts") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "draft-uuid-123",
                      user_id: "user_1",
                      telegram_chat_id: 555,
                      status: "pending",
                      receipt_path: null,
                      expires_at: new Date(Date.now() + 60_000).toISOString(),
                      draft_payload: {
                        type: "expense",
                        amount: 28000,
                        merchant: "Kopi Kenangan",
                        account_id: "acc-gopay",
                        to_account_id: null,
                        category_id: "cat-food",
                        occurred_at: "2026-12-04",
                        note: "Es kopi",
                        items: [],
                        source: "telegram_text",
                      },
                    },
                  }),
                }),
              }),
            }),
            update: updateStatusMock,
          };
        }
        return {};
      },
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new Request("http://localhost/api/telegram/webhook", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-telegram-bot-api-secret-token": "my-telegram-webhook-secret-32chars",
        },
        body: JSON.stringify({
          callback_query: {
            id: "cb-99",
            data: "tx_ok:draft-uuid-123",
            message: { message_id: 101, chat: { id: 555 } },
          },
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(rpcMock).toHaveBeenCalledWith(
      "internal_rpc_record_transaction",
      expect.objectContaining({
        p_user_id: "user_1",
        p_type: "expense",
        p_amount: 28000,
        p_idempotency_key: "tg_draft_draft-uuid-123",
      })
    );
    expect(updateStatusMock).toHaveBeenCalledWith({ status: "confirmed" });
  });
});
