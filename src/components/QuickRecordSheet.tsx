"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  PenLine,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { toLocalDateKey } from "@/lib/analytics";
import { parseRupiahDigits } from "@/lib/format";
import type { TransactionType } from "@/types/finance";
import { RupiahInput } from "./RupiahInput";
import { SmartAiInput } from "./SmartAiInput";
import { useWorkspace } from "./WorkspaceProvider";

export function QuickRecordSheet({
  onClose,
  initialMode = "manual",
}: {
  onClose: () => void;
  initialMode?: "manual" | "ai";
}) {
  const { profile, accounts, categories, formatMoney, addTransaction } = useWorkspace();

  const [mode, setMode] = useState<"manual" | "ai">(initialMode);
  const [txType, setTxType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [occurredDate, setOccurredDate] = useState(() =>
    toLocalDateKey(new Date().toISOString(), profile.timezone)
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const nonCcAccounts = useMemo(
    () => activeAccounts.filter((a) => a.type !== "credit_card"),
    [activeAccounts]
  );

  const sourceAccounts = txType === "transfer" ? nonCcAccounts : activeAccounts;

  const [accountId, setAccountId] = useState(() => activeAccounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(() => activeAccounts[1]?.id ?? "");

  const resolvedAccountId = useMemo(() => {
    if (sourceAccounts.some((a) => a.id === accountId)) return accountId;
    return sourceAccounts[0]?.id ?? "";
  }, [sourceAccounts, accountId]);

  const destinationAccounts = useMemo(
    () => activeAccounts.filter((a) => a.id !== resolvedAccountId),
    [activeAccounts, resolvedAccountId]
  );

  const resolvedToAccountId = useMemo(() => {
    if (destinationAccounts.some((a) => a.id === toAccountId)) return toAccountId;
    return destinationAccounts[0]?.id ?? "";
  }, [destinationAccounts, toAccountId]);

  const matchingCategories = useMemo(
    () => categories.filter((c) => c.type === (txType === "income" ? "income" : "expense")),
    [categories, txType]
  );

  const [categoryId, setCategoryId] = useState(() =>
    categories.find((c) => c.type === "expense")?.id ?? ""
  );

  const resolvedCategoryId = useMemo(() => {
    if (txType === "transfer") return "";
    if (matchingCategories.some((c) => c.id === categoryId)) return categoryId;
    return matchingCategories[0]?.id ?? "";
  }, [txType, matchingCategories, categoryId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleTypeSwitch = (next: TransactionType) => {
    setTxType(next);
    setFormError(null);
    if (next === "transfer") {
      const nextSrc = nonCcAccounts.some((a) => a.id === resolvedAccountId)
        ? resolvedAccountId
        : (nonCcAccounts[0]?.id ?? "");
      setAccountId(nextSrc);
      const nextDst = activeAccounts.find((a) => a.id !== nextSrc)?.id ?? "";
      setToAccountId(nextDst);
    } else {
      const nextCat = categories.find((c) => c.type === next)?.id ?? "";
      setCategoryId(nextCat);
    }
  };

  const handleSourceChange = (nextSrc: string) => {
    const prevSrc = resolvedAccountId;
    setAccountId(nextSrc);
    if (txType === "transfer" && nextSrc === resolvedToAccountId) {
      if (prevSrc && prevSrc !== nextSrc) {
        setToAccountId(prevSrc);
      } else {
        const alt = activeAccounts.find((a) => a.id !== nextSrc)?.id ?? "";
        setToAccountId(alt);
      }
    }
  };

  const canTransfer =
    txType !== "transfer" ||
    (nonCcAccounts.length >= 1 && destinationAccounts.length >= 1);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const amountNum = parseRupiahDigits(amount);
    if (amountNum <= 0) {
      setFormError("Nominal harus lebih dari Rp 0.");
      return;
    }
    if (!resolvedAccountId) {
      setFormError("Tambahkan minimal 1 akun aktif terlebih dahulu.");
      return;
    }
    if (txType === "transfer") {
      if (!canTransfer || !resolvedToAccountId || resolvedAccountId === resolvedToAccountId) {
        setFormError("Butuh minimal 2 akun aktif yang berbeda untuk transfer.");
        return;
      }
    }

    setSubmitting(true);
    const occurredIso = new Date(`${occurredDate}T12:00:00+07:00`).toISOString();
    const res = await addTransaction({
      type: txType,
      account_id: resolvedAccountId,
      to_account_id: txType === "transfer" ? resolvedToAccountId : null,
      category_id: txType === "transfer" ? null : resolvedCategoryId || null,
      amount: amountNum,
      merchant: merchant.trim(),
      note: note.trim(),
      occurred_at: occurredIso,
      source: "web",
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? "Gagal menyimpan transaksi.");
      return;
    }

    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Catat transaksi cepat"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/60 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[25px] sm:rounded-[25px] border-t-2 sm:border-2 border-ink-black bg-paper-white text-ink-black max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (mobile visual affordance) */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-ink-black/25" />
        </div>

        {/* Sticky Sheet Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-3 pb-3 border-b border-ink-black/20">
          <div
            className="inline-flex rounded-[25px] border border-ink-black p-0.5"
            role="tablist"
            aria-label="Mode catat transaksi cepat"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "manual"}
              onClick={() => setMode("manual")}
              className={`compact-chip-btn inline-flex items-center gap-1.5 rounded-[25px] px-3 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                mode === "manual"
                  ? "bg-eclipse-green text-ink-black font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <PenLine size={12} strokeWidth={1.75} aria-hidden="true" />
              Manual
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "ai"}
              onClick={() => setMode("ai")}
              className={`compact-chip-btn inline-flex items-center gap-1.5 rounded-[25px] px-3 py-1.5 font-ui text-xs font-medium cursor-pointer transition-colors ${
                mode === "ai"
                  ? "bg-eclipse-green text-ink-black font-bold"
                  : "bg-transparent text-ink-black"
              }`}
            >
              <Sparkles size={12} strokeWidth={1.75} aria-hidden="true" />
              AI &amp; Struk
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form catat cepat"
            className="compact-chip-btn inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green cursor-pointer"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {mode === "ai" ? (
          <div className="overflow-y-auto p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-5 space-y-3">
            <p className="font-ui text-xs opacity-75">
              Ketik kalimat bebas atau unggah foto struk / QRIS
            </p>
            <SmartAiInput compact onSaved={onClose} />
          </div>
        ) : activeAccounts.length === 0 ? (
          <div className="p-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] text-center space-y-4">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-[25px] border border-ink-black bg-eclipse-green">
              <Wallet size={22} strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="font-ui text-base font-medium">
              Kamu belum punya akun/dompet aktif untuk mencatat transaksi.
            </p>
            <Link
              href="/accounts"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-bold text-ink-black"
            >
              Buat Akun Pertama <ArrowRight size={14} strokeWidth={1.75} />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
              {/* 3-Type Switch */}
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Jenis transaksi">
                {(
                  [
                    { id: "expense", label: "Keluar" },
                    { id: "income", label: "Masuk" },
                    { id: "transfer", label: "Transfer" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTypeSwitch(t.id)}
                    aria-pressed={txType === t.id}
                    className={`compact-chip-btn rounded-[25px] border border-ink-black py-2 font-ui text-xs font-medium cursor-pointer transition-colors ${
                      txType === t.id
                        ? t.id === "expense"
                          ? "bg-ink-black text-paper-white font-bold"
                          : "bg-eclipse-green text-ink-black font-bold"
                        : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-[20px] border-2 border-dashed border-ink-black px-3.5 py-2.5 font-ui text-sm font-bold"
                >
                  {formError}
                </div>
              )}

              {txType === "transfer" && !canTransfer && (
                <div
                  role="status"
                  className="rounded-[20px] border border-dashed border-ink-black px-3.5 py-2.5 font-ui text-sm"
                >
                  Butuh minimal 2 akun aktif (dengan minimal 1 akun non-kartu kredit) untuk melakukan transfer.
                </div>
              )}

              {/* Nominal Focal Field */}
              <div>
                <label
                  htmlFor="qr-amount"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Nominal (IDR)
                </label>
                <RupiahInput
                  id="qr-amount"
                  required
                  autoFocus
                  value={amount}
                  onValueChange={setAmount}
                  placeholder="Contoh: 45.000"
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>

              {/* Account + Category / Destination */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="qr-src"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    {txType === "transfer" ? "Dari Akun" : "Akun / Dompet"}
                  </label>
                  <select
                    id="qr-src"
                    value={resolvedAccountId}
                    onChange={(e) => handleSourceChange(e.target.value)}
                    disabled={sourceAccounts.length === 0}
                    className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                  >
                    {sourceAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatMoney(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>

                {txType === "transfer" ? (
                  <div>
                    <label
                      htmlFor="qr-dst"
                      className="block font-ui text-xs font-medium opacity-75"
                    >
                      Ke Akun Tujuan
                    </label>
                    <select
                      id="qr-dst"
                      value={resolvedToAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      disabled={destinationAccounts.length === 0}
                      className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                    >
                      {destinationAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatMoney(a.balance)})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="qr-cat"
                      className="block font-ui text-xs font-medium opacity-75"
                    >
                      Kategori
                    </label>
                    <select
                      id="qr-cat"
                      value={resolvedCategoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2.5 font-ui text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                    >
                      {matchingCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Merchant & Date */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="qr-merchant"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    Merchant / Judul
                  </label>
                  <input
                    id="qr-merchant"
                    type="text"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    placeholder="Kopi, Warteg, Gaji..."
                    className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                  />
                </div>

                <div>
                  <label
                    htmlFor="qr-date"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    Tanggal
                  </label>
                  <input
                    id="qr-date"
                    type="date"
                    required
                    value={occurredDate}
                    onChange={(e) => setOccurredDate(e.target.value)}
                    className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                  />
                </div>
              </div>

              {/* Note */}
              <div>
                <label
                  htmlFor="qr-note"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Catatan Opsional
                </label>
                <input
                  id="qr-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Catatan singkat..."
                  className="mt-1 w-full rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-2 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
            </div>

            {/* Sticky Submit Footer */}
            <div className="border-t border-ink-black/20 bg-paper-white px-4 sm:px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))] sm:pb-4 space-y-2.5">
              <button
                type="submit"
                disabled={submitting || !canTransfer}
                className="w-full rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-3 font-ui text-base font-bold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting
                  ? "Menyimpan..."
                  : txType === "transfer"
                    ? "Simpan Transfer"
                    : "Simpan Transaksi"}
              </button>

              <div className="text-center">
                <Link
                  href="/transactions?action=new"
                  onClick={onClose}
                  className="inline-flex items-center gap-1 font-ui text-xs opacity-75 hover:opacity-100 underline underline-offset-4"
                >
                  Butuh Split Bill? Buka Form Lengkap
                  <ArrowRight size={11} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
