import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockIsSupabaseConfigured, mockCreateClient } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockIsSupabaseConfigured: vi.fn(),
  mockCreateClient: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: mockIsSupabaseConfigured,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mockCreateClient,
}));

import { GET } from "./route";

describe("GET /api/export/csv", () => {
  beforeEach(() => {
    mockAuth.mockResolvedValue({ isAuthenticated: true, userId: "user_test_1" });
    mockIsSupabaseConfigured.mockReturnValue(false);
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValueOnce({ isAuthenticated: false, userId: null });
    const res = await GET(new Request("http://localhost/api/export/csv"));
    expect(res.status).toBe(401);
  });

  it("exports UTF-8 BOM CSV with formula-injection neutralization (=, +, -, @)", async () => {
    mockIsSupabaseConfigured.mockReturnValue(true);

    const supabaseStub = {
      from(table: string) {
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
              eq: async () => ({ data: [{ id: "acc-1", name: "BCA", type: "bank" }] }),
            }),
          };
        }
        if (table === "categories") {
          return {
            select: () => ({
              eq: async () => ({ data: [{ id: "cat-1", name: "Belanja" }] }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: "tx-evil",
                    type: "expense",
                    account_id: "acc-1",
                    to_account_id: null,
                    category_id: "cat-1",
                    amount: 50000,
                    split_receivable_total: 10000,
                    is_debt_settlement: false,
                    is_investment_flow: false,
                    merchant: '=CMD|" /C calc"!A0',
                    note: "+1+1 formula",
                    source: "web",
                    occurred_at: "2026-12-04T05:00:00.000Z",
                  },
                ],
              }),
            }),
          }),
        };
      },
    };
    mockCreateClient.mockResolvedValue(supabaseStub);

    const res = await GET(new Request("http://localhost/api/export/csv?type=expense"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");

    const rawBytes = new Uint8Array(await res.arrayBuffer());
    // UTF-8 BOM bytes (EF BB BF) for Excel compatibility
    expect(Array.from(rawBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const text = new TextDecoder("utf-8").decode(rawBytes);
    // Formula cells MUST be neutralized with a leading apostrophe
    expect(text).toContain(`"'=CMD|"" /C calc""!A0"`);
    expect(text).toContain(`"'+1+1 formula"`);
    // Personal expense = 50000 - 10000 = 40000
    expect(text).toContain(`"50000","10000","40000"`);
  });
});
