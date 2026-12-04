import { describe, expect, it } from "vitest";
import { parseIndonesianQuickAddFallback, sanitizeN8nDraft } from "./ai-parser";
import type { Account, Category } from "@/types/finance";

const ACCOUNTS: Account[] = [
  {
    id: "acc-bca",
    name: "Rekening BCA",
    type: "bank",
    balance: 5_000_000,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: false,
    is_archived: false,
    sort_order: 0,
  },
  {
    id: "acc-gopay",
    name: "GoPay",
    type: "ewallet",
    balance: 500_000,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: false,
    is_archived: false,
    sort_order: 1,
  },
  {
    id: "acc-cc",
    name: "BCA Visa",
    type: "credit_card",
    balance: 1_000_000,
    credit_limit: 10_000_000,
    billing_day: 10,
    due_day: 25,
    is_emergency_fund: false,
    is_archived: false,
    sort_order: 2,
  },
  {
    id: "acc-old",
    name: "OVO Lama",
    type: "ewallet",
    balance: 0,
    credit_limit: null,
    billing_day: null,
    due_day: null,
    is_emergency_fund: false,
    is_archived: true,
    sort_order: 3,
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
  {
    id: "cat-transport",
    name: "Transportasi",
    type: "expense",
    budget_group: "needs",
    icon: "car",
    is_default: true,
  },
  {
    id: "cat-salary",
    name: "Gaji",
    type: "income",
    budget_group: null,
    icon: "briefcase",
    is_default: true,
  },
];

describe("parseIndonesianQuickAddFallback", () => {
  it("parses Indonesian shorthand expense with matching e-wallet and food category", () => {
    const draft = parseIndonesianQuickAddFallback(
      "kopi kenangan 28rb pakai gopay",
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04"
    );

    expect(draft).not.toBeNull();
    expect(draft?.type).toBe("expense");
    expect(draft?.amount).toBe(28_000);
    expect(draft?.account_id).toBe("acc-gopay");
    expect(draft?.category_id).toBe("cat-food");
    expect(draft?.provider).toBe("local_smart_fallback");
  });

  it("parses income with decimal juta notation", () => {
    const draft = parseIndonesianQuickAddFallback(
      "gaji bulanan 8,5jt masuk bca",
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04"
    );

    expect(draft?.type).toBe("income");
    expect(draft?.amount).toBe(8_500_000);
    expect(draft?.account_id).toBe("acc-bca");
    expect(draft?.category_id).toBe("cat-salary");
  });

  it("parses transfer between two accounts in order and avoids credit card as source", () => {
    const draft = parseIndonesianQuickAddFallback(
      "transfer 500rb dari bca ke gopay",
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04"
    );

    expect(draft?.type).toBe("transfer");
    expect(draft?.amount).toBe(500_000);
    expect(draft?.account_id).toBe("acc-bca");
    expect(draft?.to_account_id).toBe("acc-gopay");
    expect(draft?.category_id).toBeNull();
  });

  it("does not misparse an ISO date year (2026-12-01) as the transaction amount", () => {
    const draft = parseIndonesianQuickAddFallback(
      "beli kopi tgl 2026-12-01 28000 pakai gopay",
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04"
    );

    expect(draft?.amount).toBe(28_000);
  });

  it("returns null when no valid amount is present", () => {
    expect(
      parseIndonesianQuickAddFallback("beli kopi sama teman", ACCOUNTS, CATEGORIES, "2026-12-04")
    ).toBeNull();
  });
});

describe("sanitizeN8nDraft", () => {
  it("rejects fabricated foreign account_id and category_id (anti-IDOR / prompt injection)", () => {
    const sanitized = sanitizeN8nDraft(
      {
        type: "expense",
        amount: 45000,
        merchant: "Indomaret",
        account_id: "00000000-0000-0000-0000-999999999999",
        category_id: "00000000-0000-0000-0000-888888888888",
        occurred_at: "invalid-date",
        confidence: 1.8,
        items: [
          { name: "Roti", price: 15000 },
          { name: "Invalid", price: -500 },
        ],
      },
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04",
      "direct_gemini"
    );

    expect(sanitized).not.toBeNull();
    expect(sanitized?.account_id).toBe("acc-bca"); // falls back to user's own default active account
    expect(sanitized?.category_id).toBe("cat-food"); // falls back to user's own expense category
    expect(sanitized?.occurred_at).toBe("2026-12-04");
    expect(sanitized?.confidence).toBe(1);
    expect(sanitized?.items).toEqual([{ name: "Roti", price: 15000 }]);
    expect(sanitized?.provider).toBe("direct_gemini");
  });

  it("never allows a credit_card account as source of a transfer draft", () => {
    const sanitized = sanitizeN8nDraft(
      {
        type: "transfer",
        amount: 500000,
        merchant: "Transfer",
        account_id: "acc-cc",
        to_account_id: "acc-gopay",
        category_id: "cat-food",
        occurred_at: "2026-12-04",
      },
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04",
      "direct_gemini"
    );

    expect(sanitized).not.toBeNull();
    expect(sanitized?.account_id).not.toBe("acc-cc");
    expect(sanitized?.account_id).toBe("acc-bca");
    expect(sanitized?.to_account_id).toBe("acc-gopay");
    expect(sanitized?.category_id).toBeNull();
  });

  it("rejects zero or negative amounts", () => {
    expect(
      sanitizeN8nDraft({ type: "expense", amount: 0 }, ACCOUNTS, CATEGORIES, "2026-12-04")
    ).toBeNull();
    expect(
      sanitizeN8nDraft({ type: "expense", amount: -10000 }, ACCOUNTS, CATEGORIES, "2026-12-04")
    ).toBeNull();
  });

  it("preserves YYYY-MM-DD date from full ISO timestamps returned by Gemini", () => {
    const sanitized = sanitizeN8nDraft(
      {
        type: "expense",
        amount: 28000,
        merchant: "Kopi Kenangan",
        occurred_at: "2026-12-03T00:00:00+07:00",
      },
      ACCOUNTS,
      CATEGORIES,
      "2026-12-04",
      "direct_gemini"
    );
    expect(sanitized?.occurred_at).toBe("2026-12-03");
  });
});
