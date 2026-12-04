import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { PREVIEW_WORKSPACE } from "@/lib/preview-data";
import {
  parseIndonesianQuickAddFallback,
  sanitizeN8nDraft,
  type AiTransactionDraft,
} from "@/lib/ai-parser";
import {
  isDirectGeminiConfigured,
  parseWithDirectGemini,
} from "@/lib/gemini-direct";
import type { Account, Category } from "@/types/finance";

export const maxDuration = 30;

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Form multipart tidak valid." } },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_FILE_TYPE", message: "Pilih file foto struk terlebih dahulu." } },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIMES.has(file.type)) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_FILE_TYPE",
          message: "Format gambar harus JPG, PNG, atau WebP.",
        },
      },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "FILE_TOO_LARGE",
          message: "Ukuran foto maksimal 5 MB.",
        },
      },
      { status: 413 }
    );
  }

  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." } },
      { status: 401 }
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const fileArrayBuffer = await file.arrayBuffer();
  let receiptPath: string | null = null;
  let signedUrl: string | null = null;
  let accounts: Account[] = PREVIEW_WORKSPACE.accounts;
  let categories: Category[] = PREVIEW_WORKSPACE.categories;
  let timezone = "Asia/Jakarta";

  if (!isSupabaseConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }
  } else {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }

    const { error: quotaErr } = await supabase.rpc("rpc_check_and_log_ai_usage", {
      p_kind: "receipt",
    });
    if (quotaErr) {
      return NextResponse.json(
        { ok: false, error: { code: "RATE_LIMITED", message: quotaErr.message } },
        { status: 429 }
      );
    }

    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const ym = today.slice(0, 7);
    receiptPath = `${userId}/${ym}/${crypto.randomUUID()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("receipts")
      .upload(receiptPath, fileArrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INTERNAL_ERROR",
            message: `Gagal mengunggah struk ke Storage: ${uploadErr.message}`,
          },
        },
        { status: 500 }
      );
    }

    const { data: signed } = await supabase.storage
      .from("receipts")
      .createSignedUrl(receiptPath, 300);
    signedUrl = signed?.signedUrl ?? null;

    const [profRes, accRes, catRes] = await Promise.all([
      supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
      supabase.from("accounts").select("*").eq("user_id", userId),
      supabase.from("categories").select("*").eq("user_id", userId),
    ]);

    timezone = profRes.data?.timezone ?? "Asia/Jakarta";
    accounts = (accRes.data ?? []) as Account[];
    categories = (catRes.data ?? []) as Category[];
  }

  // 1. Prioritas utama untuk Vercel: Gemini 2.5 Flash Vision OCR langsung tanpa server n8n
  if (isDirectGeminiConfigured()) {
    try {
      const imageBase64 = Buffer.from(fileArrayBuffer).toString("base64");
      const geminiDraft = await parseWithDirectGemini({
        mode: "receipt",
        imageBase64,
        mimeType: file.type,
        timezone,
        today,
        accounts,
        categories,
      });
      if (geminiDraft) {
        return NextResponse.json({
          ok: true,
          data: { receipt_path: receiptPath, draft: geminiDraft },
        });
      }
    } catch {
      // Lanjut ke n8n atau fallback editable draft di bawah
    }
  }

  // 2. Opsional: Bridge via n8n WF-2 jika dikonfigurasi
  const n8nUrl = process.env.N8N_AI_WEBHOOK_URL;
  const n8nSecret = process.env.N8N_WEBHOOK_SECRET;
  const hasRealN8n =
    n8nUrl &&
    !n8nUrl.includes("your-n8n-instance") &&
    n8nSecret &&
    !n8nSecret.includes("ganti-dengan-secret");

  if (hasRealN8n) {
    try {
      // Send signed URL when on Supabase, or compact base64 when testing n8n without Supabase Storage
      let imageBase64: string | undefined;
      if (!signedUrl) {
        imageBase64 = Buffer.from(fileArrayBuffer).toString("base64");
      }

      const n8nRes = await fetch(n8nUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-DompetKu-Secret": n8nSecret,
        },
        body: JSON.stringify({
          mode: "receipt",
          receiptSignedUrl: signedUrl,
          imageBase64,
          mimeType: file.type,
          timezone,
          today,
          accounts: accounts
            .filter((a) => !a.is_archived)
            .map((a) => ({ id: a.id, name: a.name, type: a.type })),
          categories: categories.map((c) => ({
            id: c.id,
            name: c.name,
            type: c.type,
          })),
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (n8nRes.ok) {
        const rawJson: unknown = await n8nRes.json();
        const sanitized = sanitizeN8nDraft(rawJson, accounts, categories, today);
        if (sanitized) {
          return NextResponse.json({
            ok: true,
            data: { receipt_path: receiptPath, draft: sanitized },
          });
        }
      }
    } catch {
      // Fallback cleanly to editable draft card so receipt upload never blocks user
    }
  }

  // Fallback draft when N8N_AI_WEBHOOK_URL is not configured yet: try filename hints or open editable confirmation card
  const hintFromName = parseIndonesianQuickAddFallback(
    file.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "),
    accounts,
    categories,
    today
  );

  const fallbackDraft: AiTransactionDraft = hintFromName ?? {
    type: "expense",
    amount: 50000,
    merchant: "Struk Belanja",
    category_id: categories.find((c) => c.type === "expense")?.id ?? null,
    account_id:
      accounts.find((a) => !a.is_archived && a.type !== "credit_card")?.id ??
      accounts[0]?.id ??
      null,
    to_account_id: null,
    occurred_at: today,
    note: `Lampiran struk: ${file.name} (Isi GEMINI_API_KEY di env untuk OCR Gemini otomatis di Vercel)`,
    confidence: 0.5,
    items: [],
    provider: "local_smart_fallback",
  };

  return NextResponse.json({
    ok: true,
    data: {
      receipt_path: receiptPath,
      draft: fallbackDraft,
    },
  });
}
