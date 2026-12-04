import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { PREVIEW_WORKSPACE } from "@/lib/preview-data";
import {
  parseIndonesianQuickAddFallback,
  sanitizeN8nDraft,
} from "@/lib/ai-parser";
import {
  isDirectGeminiConfigured,
  parseWithDirectGemini,
} from "@/lib/gemini-direct";
import type { Account, Category } from "@/types/finance";

export const maxDuration = 30;

export async function POST(request: Request) {
  let body: { text?: string; accounts?: Account[]; categories?: Category[] };
  try {
    body = (await request.json()) as {
      text?: string;
      accounts?: Account[];
      categories?: Category[];
    };
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Format request tidak valid." } },
      { status: 400 }
    );
  }

  const text = String(body.text ?? "").trim();
  if (text.length < 3 || text.length > 300) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Masukkan kalimat 3–300 karakter (contoh: kopi 28rb pakai gopay).",
        },
      },
      { status: 400 }
    );
  }

  const { isAuthenticated, userId } = await auth();
  if (!isAuthenticated || !userId) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHORIZED", message: "Silakan masuk terlebih dahulu." } },
      { status: 401 }
    );
  }

  let accounts: Account[] = [];
  let categories: Category[] = [];
  let timezone = "Asia/Jakarta";
  const today = new Date().toISOString().slice(0, 10);

  if (!isSupabaseConfigured()) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }
    accounts = Array.isArray(body.accounts) && body.accounts.length > 0
      ? body.accounts
      : PREVIEW_WORKSPACE.accounts;
    categories = Array.isArray(body.categories) && body.categories.length > 0
      ? body.categories
      : PREVIEW_WORKSPACE.categories;
  } else {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
        { status: 401 }
      );
    }

    const { error: quotaErr } = await supabase.rpc("rpc_check_and_log_ai_usage", {
      p_kind: "quick_add",
    });
    if (quotaErr) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "RATE_LIMITED",
            message: quotaErr.message,
          },
        },
        { status: 429 }
      );
    }

    const [profRes, accRes, catRes] = await Promise.all([
      supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
      supabase.from("accounts").select("*").eq("user_id", userId),
      supabase.from("categories").select("*").eq("user_id", userId),
    ]);

    timezone = profRes.data?.timezone ?? "Asia/Jakarta";
    accounts = (accRes.data ?? []) as Account[];
    categories = (catRes.data ?? []) as Category[];
  }

  // 1. Prioritas utama untuk Vercel: Gemini 2.5 Flash langsung tanpa server n8n
  if (isDirectGeminiConfigured()) {
    try {
      const geminiDraft = await parseWithDirectGemini({
        mode: "text",
        text,
        timezone,
        today,
        accounts,
        categories,
      });
      if (geminiDraft) {
        return NextResponse.json({ ok: true, data: { draft: geminiDraft } });
      }
    } catch {
      // Lanjut ke n8n atau fallback parser lokal di bawah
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
      const n8nRes = await fetch(n8nUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-DompetKu-Secret": n8nSecret,
        },
        body: JSON.stringify({
          mode: "text",
          text,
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
          return NextResponse.json({ ok: true, data: { draft: sanitized } });
        }
      }
    } catch {
      // Fallback cleanly to local Indonesian smart parser below
    }
  }

  const fallback = parseIndonesianQuickAddFallback(text, accounts, categories, today);
  if (!fallback) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message:
            "Nominal belum terbaca. Sertakan angka nominal (contoh: 'kopi kenangan 28rb pakai gopay').",
        },
      },
      { status: 422 }
    );
  }

  return NextResponse.json({ ok: true, data: { draft: fallback } });
}
