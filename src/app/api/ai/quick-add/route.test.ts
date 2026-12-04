import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockIsSupabaseConfigured } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockIsSupabaseConfigured: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: mockIsSupabaseConfigured,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockResolvedValue(null),
}));

import { POST } from "./route";

describe("POST /api/ai/quick-add", () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;
  const originalN8nUrl = process.env.N8N_AI_WEBHOOK_URL;

  beforeEach(() => {
    mockIsSupabaseConfigured.mockReturnValue(false);
    mockAuth.mockResolvedValue({ isAuthenticated: true, userId: "user_test_1" });
    delete process.env.GEMINI_API_KEY;
    delete process.env.N8N_AI_WEBHOOK_URL;
  });

  afterEach(() => {
    if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalGeminiKey;
    if (originalN8nUrl === undefined) delete process.env.N8N_AI_WEBHOOK_URL;
    else process.env.N8N_AI_WEBHOOK_URL = originalN8nUrl;
    vi.unstubAllGlobals();
  });

  it("returns 400 when request body is malformed JSON or text length is out of bounds", async () => {
    const badJsonRes = await POST(
      new Request("http://localhost/api/ai/quick-add", {
        method: "POST",
        body: "{bad",
      })
    );
    expect(badJsonRes.status).toBe(400);

    const tooShortRes = await POST(
      new Request("http://localhost/api/ai/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "hi" }),
      })
    );
    expect(tooShortRes.status).toBe(400);
  });

  it("returns 401 when user is not authenticated", async () => {
    mockAuth.mockResolvedValueOnce({ isAuthenticated: false, userId: null });

    const res = await POST(
      new Request("http://localhost/api/ai/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "kopi 25rb pakai gopay" }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("uses Direct Gemini when GEMINI_API_KEY is configured and returns direct_gemini draft", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForQuickAddRoute12345";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        type: "expense",
                        amount: 28000,
                        merchant: "Fore Coffee",
                        occurred_at: "2026-12-04",
                        note: "Matcha",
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
      )
    );

    const res = await POST(
      new Request("http://localhost/api/ai/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "fore coffee 28rb" }),
      })
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      data: { draft: { amount: number; merchant: string; provider: string } };
    };
    expect(json.ok).toBe(true);
    expect(json.data.draft.amount).toBe(28000);
    expect(json.data.draft.merchant).toBe("Fore Coffee");
    expect(json.data.draft.provider).toBe("direct_gemini");
  });

  it("falls back to local Indonesian parser when no AI key is configured and returns 422 without amount", async () => {
    const okRes = await POST(
      new Request("http://localhost/api/ai/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "makan siang warteg 22rb" }),
      })
    );
    expect(okRes.status).toBe(200);
    const okJson = (await okRes.json()) as {
      ok: boolean;
      data: { draft: { amount: number; provider: string } };
    };
    expect(okJson.data.draft.amount).toBe(22000);
    expect(okJson.data.draft.provider).toBe("local_smart_fallback");

    const noAmtRes = await POST(
      new Request("http://localhost/api/ai/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "makan siang di warteg" }),
      })
    );
    expect(noAmtRes.status).toBe(422);
  });
});
