import { afterEach, describe, expect, it, vi } from "vitest";
import { isDirectGeminiConfigured, parseWithDirectGemini } from "./gemini-direct";
import type { Account, Category } from "@/types/finance";

const ACCOUNTS: Account[] = [
  {
    id: "acc-bca",
    name: "BCA",
    type: "bank",
    balance: 5_000_000,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: false,
    is_archived: false,
    sort_order: 0,
  },
];

const CATEGORIES: Category[] = [
  {
    id: "cat-food",
    name: "Makan & Minum",
    type: "expense",
    budget_group: "needs",
    icon: "utensils",
    is_default: true,
  },
];

describe("isDirectGeminiConfigured", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });

  it("returns false for missing, short, or placeholder keys", () => {
    delete process.env.GEMINI_API_KEY;
    expect(isDirectGeminiConfigured()).toBe(false);

    process.env.GEMINI_API_KEY = "your-gemini-api-key";
    expect(isDirectGeminiConfigured()).toBe(false);

    process.env.GEMINI_API_KEY = "short";
    expect(isDirectGeminiConfigured()).toBe(false);
  });

  it("returns true for a realistic Gemini API key", () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForDompetKuUnitTesting12345";
    expect(isDirectGeminiConfigured()).toBe(true);
  });
});

describe("parseWithDirectGemini", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    vi.unstubAllGlobals();
  });

  it("sends API key via x-goog-api-key header (never in URL) and returns sanitized draft", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForDompetKuUnitTesting12345";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      type: "expense",
                      amount: 32000,
                      merchant: "Kopi Kenangan",
                      category_id: "cat-food",
                      account_id: "acc-bca",
                      to_account_id: null,
                      occurred_at: "2026-12-04",
                      note: "Es kopi susu",
                      confidence: 0.96,
                      items: [{ name: "Kopi Kenangan Mantan", price: 32000 }],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const draft = await parseWithDirectGemini({
      mode: "text",
      text: "kopi kenangan 32rb pakai bca",
      timezone: "Asia/Jakarta",
      today: "2026-12-04",
      accounts: ACCOUNTS,
      categories: CATEGORIES,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain("models/gemini-3.5-flash-lite:generateContent");
    expect(calledUrl).not.toContain("AIzaSyTestKey");
    expect((calledInit.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "AIzaSyTestKeyForDompetKuUnitTesting12345"
    );

    expect(draft).toMatchObject({
      type: "expense",
      amount: 32000,
      merchant: "Kopi Kenangan",
      account_id: "acc-bca",
      category_id: "cat-food",
      provider: "direct_gemini",
      confidence: 0.96,
    });
  });

  it("sends inlineData image payload when mode is receipt", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForDompetKuUnitTesting12345";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      type: "expense",
                      amount: 75000,
                      merchant: "Alfamart",
                      category_id: "cat-food",
                      account_id: "acc-bca",
                      occurred_at: "2026-12-04",
                      note: "Belanja harian",
                      confidence: 0.92,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const draft = await parseWithDirectGemini({
      mode: "receipt",
      imageBase64: "ZmFrZS1pbWFnZS1ieXRlcw==",
      mimeType: "image/jpeg",
      timezone: "Asia/Jakarta",
      today: "2026-12-04",
      accounts: ACCOUNTS,
      categories: CATEGORIES,
    });

    const [, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sentBody = JSON.parse(String(calledInit.body)) as {
      contents: Array<{ parts: Array<{ inlineData?: { mimeType: string; data: string } }> }>;
    };
    expect(sentBody.contents[0].parts[1]?.inlineData).toEqual({
      mimeType: "image/jpeg",
      data: "ZmFrZS1pbWFnZS1ieXRlcw==",
    });
    expect(draft?.merchant).toBe("Alfamart");
    expect(draft?.amount).toBe(75000);
  });

  it("returns null gracefully on Gemini API HTTP error or malformed JSON", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForDompetKuUnitTesting12345";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("Service Unavailable", { status: 503 }))
    );

    const errDraft = await parseWithDirectGemini({
      mode: "text",
      text: "kopi 25rb",
      timezone: "Asia/Jakarta",
      today: "2026-12-04",
      accounts: ACCOUNTS,
      categories: CATEGORIES,
    });
    expect(errDraft).toBeNull();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "{broken-json" }] } }],
          }),
          { status: 200 }
        )
      )
    );

    const badJsonDraft = await parseWithDirectGemini({
      mode: "text",
      text: "kopi 25rb",
      timezone: "Asia/Jakarta",
      today: "2026-12-04",
      accounts: ACCOUNTS,
      categories: CATEGORIES,
    });
    expect(badJsonDraft).toBeNull();
  });

  it("falls back to secondary Gemini model when primary model returns 503 UNAVAILABLE", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForDompetKuUnitTesting12345";

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 503, status: "UNAVAILABLE" } }), {
          status: 503,
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        type: "expense",
                        amount: 26620,
                        merchant: "Toko Kami",
                        category_id: "cat-food",
                        account_id: "acc-bca",
                        occurred_at: "2025-10-15T10:34:34+07:00",
                        note: "Dine in",
                        confidence: 0.95,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const draft = await parseWithDirectGemini({
      mode: "receipt",
      imageBase64: "ZmFrZQ==",
      mimeType: "image/jpeg",
      timezone: "Asia/Jakarta",
      today: "2026-12-04",
      accounts: ACCOUNTS,
      categories: CATEGORIES,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(draft?.amount).toBe(26620);
    expect(draft?.occurred_at).toBe("2025-10-15");
    expect(draft?.provider).toBe("direct_gemini");
  });
});
