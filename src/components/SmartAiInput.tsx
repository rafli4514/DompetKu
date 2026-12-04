"use client";

import { useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  ImageUp,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import type { AiTransactionDraft } from "@/lib/ai-parser";
import { formatInlineNumbersInText } from "@/lib/format";
import type { TransactionType } from "@/types/finance";
import { CameraCaptureModal } from "./CameraCaptureModal";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

async function compressReceiptImage(file: File): Promise<File> {
  if (file.size <= 900 * 1024) return file;

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1280;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(
            new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
              type: "image/jpeg",
            })
          );
        },
        "image/jpeg",
        0.82
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function SmartAiInput({
  compact = false,
  onSaved,
}: {
  compact?: boolean;
  onSaved?: () => void;
}) {
  const {
    accounts,
    categories,
    formatMoney,
    addTransaction,
    discardReceiptDraft,
  } = useWorkspace();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const quickInputRef = useRef<HTMLInputElement>(null);

  const [quickText, setQuickText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const handleQuickTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const selStart = e.target.selectionStart ?? raw.length;
    const nonDotBeforeCaret = raw.slice(0, selStart).replace(/\./g, "").length;
    const formatted = formatInlineNumbersInText(raw);
    setQuickText(formatted);

    requestAnimationFrame(() => {
      const el = quickInputRef.current;
      if (!el || document.activeElement !== el) return;
      if (nonDotBeforeCaret === 0) {
        el.setSelectionRange(0, 0);
        return;
      }
      let seen = 0;
      let pos = formatted.length;
      for (let i = 0; i < formatted.length; i++) {
        if (formatted[i] !== ".") {
          seen++;
          if (seen === nonDotBeforeCaret) {
            pos = i + 1;
            break;
          }
        }
      }
      el.setSelectionRange(pos, pos);
    });
  };

  // Editable Draft Confirmation State
  const [draft, setDraft] = useState<AiTransactionDraft | null>(null);
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [previewThumb, setPreviewThumb] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/quick-add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          accounts: activeAccounts,
          categories,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { draft: AiTransactionDraft };
        error?: { message: string };
      };

      if (!json.ok || !json.data?.draft) {
        setError(json.error?.message ?? "Gagal memproses teks AI.");
      } else {
        setDraft(json.data.draft);
        setReceiptPath(null);
        setPreviewThumb(null);
      }
    } catch {
      setError("Gagal menghubungi endpoint AI Quick-Add.");
    } finally {
      setLoading(false);
    }
  };

  const processReceiptFile = async (rawFile: File) => {
    setLoading(true);
    setError(null);

    try {
      const compressed = await compressReceiptImage(rawFile);
      const localThumb = URL.createObjectURL(compressed);

      const fd = new FormData();
      fd.append("file", compressed);

      const res = await fetch("/api/ai/receipt", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { receipt_path: string | null; draft: AiTransactionDraft };
        error?: { message: string };
      };

      if (!json.ok || !json.data?.draft) {
        URL.revokeObjectURL(localThumb);
        setError(json.error?.message ?? "Gagal membaca foto struk.");
      } else {
        if (previewThumb) URL.revokeObjectURL(previewThumb);
        setDraft(json.data.draft);
        setReceiptPath(json.data.receipt_path);
        setPreviewThumb(localThumb);
      }
    } catch {
      setError("Gagal mengunggah foto struk.");
    } finally {
      setLoading(false);
    }
  };

  const handleReceiptChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = "";
    if (!rawFile) return;
    await processReceiptFile(rawFile);
  };

  const handleCancelDraft = async () => {
    if (previewThumb) URL.revokeObjectURL(previewThumb);
    if (receiptPath) {
      await discardReceiptDraft(receiptPath);
    }
    setDraft(null);
    setReceiptPath(null);
    setPreviewThumb(null);
  };

  const handleConfirmSave = async () => {
    if (!draft || !draft.account_id || draft.amount <= 0) return;
    setSavingDraft(true);
    setError(null);

    const occurredIso = new Date(`${draft.occurred_at}T12:00:00+07:00`).toISOString();
    const res = await addTransaction({
      type: draft.type,
      account_id: draft.account_id,
      to_account_id: draft.type === "transfer" ? draft.to_account_id : null,
      category_id: draft.type === "transfer" ? null : draft.category_id,
      amount: draft.amount,
      merchant: draft.merchant,
      note: draft.note,
      occurred_at: occurredIso,
      receipt_path: receiptPath,
      source: "web_ai",
      metadata: draft.items.length > 0 ? { items: draft.items } : {},
    });

    setSavingDraft(false);

    if (!res.ok) {
      setError(res.error ?? "Gagal menyimpan draft AI.");
      return;
    }

    if (previewThumb) URL.revokeObjectURL(previewThumb);
    setDraft(null);
    setReceiptPath(null);
    setPreviewThumb(null);
    setQuickText("");
    onSaved?.();
  };

  const matchingCats = useMemo(() => {
    if (!draft || draft.type === "transfer") return [];
    return categories.filter((c) => c.type === draft.type);
  }, [categories, draft]);

  return (
    <section
      className={`rounded-[25px] border border-ink-black bg-paper-white ${
        compact ? "p-3.5 sm:p-4" : "p-4 sm:p-5"
      } space-y-3`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleReceiptChange}
        className="hidden"
      />

      {/* Minimalist Single-Bar Quick-Add & Scan Struk */}
      <form
        onSubmit={handleQuickAddSubmit}
        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
      >
        <div className="relative flex-1 flex items-center">
          <Sparkles
            size={15}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 text-ink-black"
          />
          <input
            ref={quickInputRef}
            type="text"
            value={quickText}
            onChange={handleQuickTextChange}
            aria-label="Catat transaksi cepat dengan bahasa natural"
            placeholder='Catat cepat: "kopi 10.000 gopay" atau "gaji 8jt bca"...'
            className="w-full rounded-[25px] border border-ink-black bg-paper-white pl-10 pr-4 py-2.5 font-ui text-base placeholder:text-ink-black/50 focus:outline-none focus:ring-2 focus:ring-ink-black"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => setCameraOpen(true)}
            aria-label="Foto struk langsung dengan kamera"
            title="Foto struk langsung dengan kamera"
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-xs font-medium text-ink-black hover:bg-ink-black hover:text-paper-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <Camera size={15} strokeWidth={1.5} aria-hidden="true" /> Kamera
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Unggah foto struk dari galeri"
            title="Unggah foto struk dari galeri"
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-xs font-medium text-ink-black hover:bg-ink-black hover:text-paper-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <ImageUp size={15} strokeWidth={1.5} aria-hidden="true" /> Galeri
          </button>

          <button
            type="submit"
            disabled={loading || !quickText.trim()}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-60"
          >
            <Wand2 size={15} strokeWidth={1.5} aria-hidden="true" />
            {loading ? "Memproses..." : "Catat AI"}
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="rounded-[25px] border-2 border-dashed border-ink-black p-3.5 font-ui text-base font-bold"
        >
          {error}
        </div>
      )}

      {/* Editable Draft Confirmation Card */}
      {draft && (
        <div className="rounded-[25px] border-2 border-ink-black bg-eclipse-green p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-[25px] border border-ink-black bg-paper-white px-3 py-0.5 font-ui text-xs font-medium">
              {draft.provider === "direct_gemini"
                ? `Diekstrak Gemini AI (${Math.round(draft.confidence * 100)}%)`
                : draft.provider === "n8n_gemini"
                  ? `Diekstrak Gemini via n8n (${Math.round(draft.confidence * 100)}%)`
                  : "Draft parser lokal — periksa sebelum simpan"}
            </span>
            <button
              type="button"
              onClick={() => void handleCancelDraft()}
              className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-3 py-1 font-ui text-xs font-medium cursor-pointer"
            >
              <X size={12} strokeWidth={1.75} /> Batal
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 items-start">
            {previewThumb && (
              <div className="md:col-span-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewThumb}
                  alt="Preview struk belanja"
                  className="max-h-44 w-full object-cover rounded-[25px] border border-ink-black bg-paper-white"
                />
              </div>
            )}

            <div
              className={`${
                previewThumb ? "md:col-span-9" : "md:col-span-12"
              } grid grid-cols-1 gap-3 sm:grid-cols-3`}
            >
              <div>
                <label className="block font-ui text-xs font-medium opacity-80">
                  Jenis
                </label>
                <select
                  value={draft.type}
                  onChange={(e) => {
                    const nextType = e.target.value as TransactionType;
                    if (nextType === "transfer") {
                      const nonCC = activeAccounts.filter((a) => a.type !== "credit_card");
                      const nextSrc = nonCC.some((a) => a.id === draft.account_id)
                        ? draft.account_id
                        : (nonCC[0]?.id ?? null);
                      const nextDst =
                        draft.to_account_id && draft.to_account_id !== nextSrc
                          ? draft.to_account_id
                          : (activeAccounts.find((a) => a.id !== nextSrc)?.id ?? null);
                      setDraft({
                        ...draft,
                        type: nextType,
                        account_id: nextSrc,
                        to_account_id: nextDst,
                        category_id: null,
                      });
                    } else {
                      const firstCat = categories.find((c) => c.type === nextType)?.id ?? null;
                      setDraft({
                        ...draft,
                        type: nextType,
                        to_account_id: null,
                        category_id:
                          draft.category_id &&
                          categories.some(
                            (c) => c.id === draft.category_id && c.type === nextType
                          )
                            ? draft.category_id
                            : firstCat,
                      });
                    }
                  }}
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base"
                >
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>

              <div>
                <label className="block font-ui text-xs font-medium opacity-80">
                  Nominal (IDR)
                </label>
                <RupiahInput
                  required
                  value={draft.amount}
                  onValueChange={(raw) =>
                    setDraft({ ...draft, amount: Number(raw) || 0 })
                  }
                  placeholder="10.000"
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-ui text-xs font-medium opacity-80">
                  Merchant / Judul
                </label>
                <input
                  type="text"
                  value={draft.merchant}
                  onChange={(e) =>
                    setDraft({ ...draft, merchant: e.target.value })
                  }
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base"
                />
              </div>

              <div>
                <label className="block font-ui text-xs font-medium opacity-80">
                  Akun
                </label>
                <select
                  value={draft.account_id ?? ""}
                  onChange={(e) => {
                    const nextSrc = e.target.value;
                    if (draft.type === "transfer" && nextSrc === draft.to_account_id) {
                      const nextDst =
                        draft.account_id && draft.account_id !== nextSrc
                          ? draft.account_id
                          : (activeAccounts.find((a) => a.id !== nextSrc)?.id ?? null);
                      setDraft({ ...draft, account_id: nextSrc, to_account_id: nextDst });
                    } else {
                      setDraft({ ...draft, account_id: nextSrc });
                    }
                  }}
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base"
                >
                  {(draft.type === "transfer"
                    ? activeAccounts.filter((a) => a.type !== "credit_card")
                    : activeAccounts
                  ).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              {draft.type === "transfer" ? (
                <div>
                  <label className="block font-ui text-xs font-medium opacity-80">
                    Akun Tujuan
                  </label>
                  <select
                    value={draft.to_account_id ?? ""}
                    onChange={(e) =>
                      setDraft({ ...draft, to_account_id: e.target.value })
                    }
                    className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base"
                  >
                    {activeAccounts
                      .filter((a) => a.id !== draft.account_id)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block font-ui text-xs font-medium opacity-80">
                    Kategori
                  </label>
                  <select
                    value={draft.category_id ?? ""}
                    onChange={(e) =>
                      setDraft({ ...draft, category_id: e.target.value })
                    }
                    className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base"
                  >
                    {matchingCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-ui text-xs font-medium opacity-80">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={draft.occurred_at}
                  onChange={(e) =>
                    setDraft({ ...draft, occurred_at: e.target.value })
                  }
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base"
                />
              </div>
            </div>
          </div>

          {draft.items.length > 0 && (
            <div className="rounded-[25px] border border-ink-black bg-paper-white p-3.5">
              <p className="font-ui text-xs font-semibold opacity-75">
                Item terdeteksi dari struk
              </p>
              <ul className="mt-1.5 space-y-1 font-ui text-sm">
                {draft.items.map((it, idx) => (
                  <li key={idx} className="flex justify-between">
                    <span>• {it.name}</span>
                    <strong>{formatMoney(it.price)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleCancelDraft()}
              className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2 font-ui text-sm font-medium cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={savingDraft}
              onClick={() => void handleConfirmSave()}
              className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-ink-black text-paper-white px-7 py-2.5 font-ui text-sm font-semibold hover:bg-paper-white hover:text-ink-black transition-colors cursor-pointer disabled:opacity-60"
            >
              <Check size={16} strokeWidth={1.75} />
              {savingDraft ? "Menyimpan..." : `Konfirmasi & Simpan (${formatMoney(draft.amount)})`}
            </button>
          </div>
        </div>
      )}
      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => void processReceiptFile(file)}
      />
    </section>
  );
}
