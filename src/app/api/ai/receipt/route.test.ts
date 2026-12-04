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

describe("POST /api/ai/receipt", () => {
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

  it("rejects unsupported MIME types (e.g. PDF/SVG) with 400", async () => {
    const fd = new FormData();
    fd.append("file", new File(["<svg></svg>"], "evil.svg", { type: "image/svg+xml" }));

    const res = await POST(
      new Request("http://localhost/api/ai/receipt", { method: "POST", body: fd })
    );
    expect(res.status).toBe(400);
  });

  it("rejects files larger than 5 MB with 413", async () => {
    const fd = new FormData();
    const oversized = new Uint8Array(5 * 1024 * 1024 + 1);
    fd.append("file", new File([oversized], "huge.jpg", { type: "image/jpeg" }));

    const res = await POST(
      new Request("http://localhost/api/ai/receipt", { method: "POST", body: fd })
    );
    expect(res.status).toBe(413);
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValueOnce({ isAuthenticated: false, userId: null });
    const fd = new FormData();
    fd.append("file", new File(["img"], "struk.jpg", { type: "image/jpeg" }));

    const res = await POST(
      new Request("http://localhost/api/ai/receipt", { method: "POST", body: fd })
    );
    expect(res.status).toBe(401);
  });

  it("extracts receipt draft via Direct Gemini Vision when GEMINI_API_KEY is set", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyTestKeyForReceiptRoute12345";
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
                        amount: 124500,
                        merchant: "Superindo",
                        occurred_at: "2026-12-04",
                        note: "Belanja bulanan",
                        confidence: 0.94,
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

    const fd = new FormData();
    fd.append("file", new File(["fake-jpeg-bytes"], "struk.jpg", { type: "image/jpeg" }));

    const res = await POST(
      new Request("http://localhost/api/ai/receipt", { method: "POST", body: fd })
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      data: { draft: { amount: number; merchant: string; provider: string } };
    };
    expect(json.ok).toBe(true);
    expect(json.data.draft.amount).toBe(124500);
    expect(json.data.draft.merchant).toBe("Superindo");
    expect(json.data.draft.provider).toBe("direct_gemini");
  });
});
