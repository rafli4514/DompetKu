import type { Account, Category, TransactionType } from "@/types/finance";

export interface AiParsedItem {
  name: string;
  price: number;
}

export interface AiTransactionDraft {
  type: TransactionType;
  amount: number;
  merchant: string;
  category_id: string | null;
  account_id: string | null;
  to_account_id: string | null;
  occurred_at: string; // YYYY-MM-DD
  note: string;
  confidence: number;
  items: AiParsedItem[];
  provider: "direct_gemini" | "n8n_gemini" | "local_smart_fallback";
}

function parseIndonesianAmount(text: string): number | null {
  // Strip ISO & dd/mm/yyyy dates so years like 2026 in "2026-12-01" are never misread as Rupiah amounts
  const normalized = text
    .toLowerCase()
    .replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g, " ")
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, " ");

  // Match patterns like "1,5jt", "1.5 juta", "28rb", "28.5rb", "150k", "rp 54.500", "54500"
  const jtMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(jt|juta)\b/);
  if (jtMatch) {
    const val = parseFloat(jtMatch[1].replace(",", "."));
    if (!Number.isNaN(val) && val > 0) return Math.round(val * 1_000_000);
  }

  const rbMatch = normalized.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k)\b/);
  if (rbMatch) {
    const val = parseFloat(rbMatch[1].replace(",", "."));
    if (!Number.isNaN(val) && val > 0) return Math.round(val * 1_000);
  }

  const rpFormatted = normalized.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d{4,})\b/);
  if (rpFormatted) {
    const digits = Number(rpFormatted[1].replace(/\./g, ""));
    if (!Number.isNaN(digits) && digits > 0) return digits;
  }

  return null;
}

export function parseIndonesianQuickAddFallback(
  rawText: string,
  accounts: Account[],
  categories: Category[],
  today: string
): AiTransactionDraft | null {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const amount = parseIndonesianAmount(text);
  if (!amount || amount <= 0) return null;

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const nonCC = activeAccounts.filter((a) => a.type !== "credit_card");

  // Detect transfer ("transfer", "tf", "top up", "topup", "pindah", "bayar cc")
  const isTransfer = /\b(transfer|tf|top\s*up|topup|pindah|bayar\s+cc|bayar\s+tagihan)\b/.test(lower);
  const isIncome =
    !isTransfer &&
    /\b(gaji|terima|masuk|bonus|freelance|cair|refund|dividen|hadiah)\b/.test(lower);

  const txType: TransactionType = isTransfer
    ? "transfer"
    : isIncome
      ? "income"
      : "expense";

  // Match account mentions by specific token and preserve their order in the text
  const GENERIC_ACCOUNT_TOKENS = new Set([
    "dompet",
    "rekening",
    "bank",
    "tabungan",
    "kartu",
    "kredit",
    "utama",
    "akun",
  ]);
  const mentionedAccounts = activeAccounts
    .map((acc) => {
      const fullName = acc.name.toLowerCase();
      let pos = lower.indexOf(fullName);
      let end = pos !== -1 ? pos + fullName.length : -1;
      let isExact = pos !== -1;

      if (pos === -1) {
        const tokens = fullName
          .split(/\s+/)
          .filter((t) => t.length >= 3 && !GENERIC_ACCOUNT_TOKENS.has(t));
        for (const tok of tokens) {
          const idx = lower.indexOf(tok);
          if (idx !== -1 && (pos === -1 || idx < pos)) {
            pos = idx;
            end = idx + tok.length;
            isExact = false;
          }
        }
      }
      return { acc, pos, end, isExact };
    })
    .filter((entry) => entry.pos !== -1)
    .sort((a, b) => a.pos - b.pos || Number(b.isExact) - Number(a.isExact));

  let accountId: string | null = null;
  let toAccountId: string | null = null;

  if (txType === "transfer") {
    const srcEntry =
      mentionedAccounts.find((entry) => entry.acc.type !== "credit_card") ?? null;
    const srcCandidate = srcEntry?.acc ?? nonCC[0] ?? null;
    const dstEntry = mentionedAccounts.find((entry) => {
      if (entry.acc.id === srcCandidate?.id) return false;
      // Avoid matching a second account on the exact same text span (e.g. "bca" matching both "Rekening BCA" and "BCA Visa")
      if (srcEntry && entry.pos < srcEntry.end && entry.end > srcEntry.pos) {
        return false;
      }
      return true;
    });
    const dstCandidate =
      dstEntry?.acc ??
      activeAccounts.find((a) => a.id !== srcCandidate?.id) ??
      null;
    accountId = srcCandidate?.id ?? null;
    toAccountId = dstCandidate?.id ?? null;
  } else {
    accountId = mentionedAccounts[0]?.acc.id ?? nonCC[0]?.id ?? activeAccounts[0]?.id ?? null;
  }

  // Match category by keywords
  let categoryId: string | null = null;
  if (txType !== "transfer") {
    const pool = categories.filter((c) => c.type === txType);
    const keywordMap: Array<{ pattern: RegExp; matchName: RegExp }> = [
      {
        pattern: /\b(kopi|makan|minum|resto|warteg|sarapan|bakso|ayam|nasi|sushi|gofood|grabfood|alfamart|indomaret|superindo)\b/,
        matchName: /makan|minum/i,
      },
      {
        pattern: /\b(grab|gojek|mrt|krl|transjakarta|bensin|pertamina|parkir|tol|tiket)\b/,
        matchName: /transport/i,
      },
      {
        pattern: /\b(listrik|pln|air|internet|biznet|indihome|wifi|pulsa|kuota|kos|kost|sewa)\b/,
        matchName: /tagihan|utilitas/i,
      },
      {
        pattern: /\b(obat|dokter|apotek|rs|klinik|vitamin|bpjs)\b/,
        matchName: /kesehatan/i,
      },
      {
        pattern: /\b(nonton|xxi|netflix|spotify|game|bioskop|liburan|nongkrong)\b/,
        matchName: /hiburan/i,
      },
      {
        pattern: /\b(tokopedia|shopee|baju|sepatu|gadget|belanja)\b/,
        matchName: /belanja/i,
      },
      {
        pattern: /\b(gaji|payroll)\b/,
        matchName: /gaji/i,
      },
      {
        pattern: /\b(freelance|proyek|klien)\b/,
        matchName: /freelance/i,
      },
    ];

    for (const rule of keywordMap) {
      if (rule.pattern.test(lower)) {
        const hit = pool.find((c) => rule.matchName.test(c.name));
        if (hit) {
          categoryId = hit.id;
          break;
        }
      }
    }
    if (!categoryId) {
      const directHit = pool.find((c) => lower.includes(c.name.toLowerCase()));
      categoryId = directHit?.id ?? pool[0]?.id ?? null;
    }
  }

  // Clean merchant/title by stripping amount & filler prepositions
  const cleanedMerchant = text
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k)?/gi, "")
    .replace(/\b(pakai|pake|via|dari|ke|beli|bayar|tadi|siang|malam|pagi|sore)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const title =
    cleanedMerchant.length >= 2
      ? cleanedMerchant.charAt(0).toUpperCase() + cleanedMerchant.slice(1)
      : txType === "transfer"
        ? "Transfer Antar Akun"
        : "Transaksi Cepat";

  return {
    type: txType,
    amount,
    merchant: title.slice(0, 80),
    category_id: categoryId,
    account_id: accountId,
    to_account_id: toAccountId,
    occurred_at: today,
    note: text.slice(0, 160),
    confidence: 0.82,
    items: [],
    provider: "local_smart_fallback",
  };
}

export function sanitizeN8nDraft(
  raw: unknown,
  accounts: Account[],
  categories: Category[],
  today: string,
  provider: "direct_gemini" | "n8n_gemini" = "n8n_gemini"
): AiTransactionDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const type: TransactionType =
    obj.type === "income" || obj.type === "transfer" ? obj.type : "expense";
  const amount = Math.round(Number(obj.amount ?? 0));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const activeAccounts = accounts.filter((a) => !a.is_archived);
  const validAccountIds = new Set(activeAccounts.map((a) => a.id));
  const validTransferSourceIds = new Set(
    activeAccounts.filter((a) => a.type !== "credit_card").map((a) => a.id)
  );
  const validCatIds = new Set(
    categories.filter((c) => c.type === (type === "income" ? "income" : "expense")).map((c) => c.id)
  );

  const defaultAcc =
    activeAccounts.find((a) => a.type !== "credit_card")?.id ??
    activeAccounts[0]?.id ??
    null;

  const allowedSourceIds = type === "transfer" ? validTransferSourceIds : validAccountIds;
  const account_id =
    typeof obj.account_id === "string" && allowedSourceIds.has(obj.account_id)
      ? obj.account_id
      : defaultAcc;

  const to_account_id =
    type === "transfer" &&
    typeof obj.to_account_id === "string" &&
    validAccountIds.has(obj.to_account_id) &&
    obj.to_account_id !== account_id
      ? obj.to_account_id
      : null;

  const category_id =
    type === "transfer"
      ? null
      : typeof obj.category_id === "string" && validCatIds.has(obj.category_id)
        ? obj.category_id
        : categories.find((c) => c.type === (type === "income" ? "income" : "expense"))?.id ??
          null;

  const rawDateMatch =
    typeof obj.occurred_at === "string"
      ? obj.occurred_at.trim().match(/^(\d{4}-\d{2}-\d{2})(?:$|[T\s])/)
      : null;
  const occurred_at = rawDateMatch ? rawDateMatch[1] : today;

  const items: AiParsedItem[] = Array.isArray(obj.items)
    ? obj.items
        .map((it) => {
          if (!it || typeof it !== "object") return null;
          const r = it as Record<string, unknown>;
          const p = Math.round(Number(r.price ?? 0));
          const n = String(r.name ?? "").trim();
          return n && p > 0 ? { name: n.slice(0, 80), price: p } : null;
        })
        .filter((x): x is AiParsedItem => x !== null)
    : [];

  return {
    type,
    amount,
    merchant: String(obj.merchant ?? "").trim().slice(0, 100) || "Transaksi AI",
    category_id,
    account_id,
    to_account_id,
    occurred_at,
    note: String(obj.note ?? "").trim().slice(0, 200),
    confidence: Math.min(1, Math.max(0, Number(obj.confidence ?? 0.9))),
    items,
    provider,
  };
}
