"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileImage,
  Pencil,
  Plus,
  Search,
  Split,
  Trash2,
  X,
} from "lucide-react";
import { toLocalDateKey } from "@/lib/analytics";
import { formatShortDate } from "@/lib/format";
import type { SplitShareInput, Transaction, TransactionType } from "@/types/finance";
import { SmartAiInput } from "./SmartAiInput";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

export function TransactionsView() {
  const searchParams = useSearchParams();
  const {
    profile,
    accounts,
    categories,
    transactions,
    formatMoney,
    addTransaction,
    addSplitBill,
    editTransaction,
    removeTransaction,
    openReceiptImage,
  } = useWorkspace();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );
  const nonCreditAccounts = useMemo(
    () => activeAccounts.filter((a) => a.type !== "credit_card"),
    [activeAccounts]
  );

  const initialTypeParam = searchParams.get("type");
  const initialActionParam = searchParams.get("action");
  const initialToAccount = searchParams.get("toAccountId") ?? "";
  const initialDateQuery = searchParams.get("date");
  const initialDateParam = initialDateQuery ?? new Date().toISOString().slice(0, 10);

  const shouldOpenFormInitially =
    initialActionParam === "new" ||
    Boolean(initialDateQuery) ||
    Boolean(initialToAccount) ||
    initialTypeParam === "transfer";

  // Filters
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"all" | TransactionType>(
    !shouldOpenFormInitially &&
      (initialTypeParam === "expense" || initialTypeParam === "income")
      ? initialTypeParam
      : "all"
  );
  const [filterAccount, setFilterAccount] = useState(
    searchParams.get("accountId") ?? ""
  );
  const [filterCategory, setFilterCategory] = useState(
    searchParams.get("categoryId") ?? ""
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const ledgerRef = useRef<HTMLElement>(null);

  // Form disclosure & state
  const [showForm, setShowForm] = useState(shouldOpenFormInitially);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [txType, setTxType] = useState<TransactionType>(
    initialTypeParam === "transfer" || initialTypeParam === "income"
      ? initialTypeParam
      : "expense"
  );
  const initialSrcId =
    nonCreditAccounts.find((a) => a.id !== initialToAccount)?.id ??
    nonCreditAccounts[0]?.id ??
    activeAccounts[0]?.id ??
    "";
  const initialDstId =
    (initialToAccount && initialToAccount !== initialSrcId
      ? initialToAccount
      : activeAccounts.find((a) => a.id !== initialSrcId)?.id) ?? "";

  const [accountId, setAccountId] = useState(initialSrcId);
  const [toAccountId, setToAccountId] = useState(initialDstId);
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === "expense")?.id ?? ""
  );
  const [amount, setAmount] = useState("");
  const [merchant, setMerchant] = useState("");
  const [note, setNote] = useState("");
  const [occurredDate, setOccurredDate] = useState(initialDateParam);

  // Split Bill state
  const [isSplitBill, setIsSplitBill] = useState(false);
  const [shares, setShares] = useState<Array<{ name: string; amount: string; due: string }>>([
    { name: "", amount: "", due: "" },
  ]);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const accMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );
  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const matchingCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.type === (txType === "income" ? "income" : "expense")
      ),
    [categories, txType]
  );

  const sourceAccounts = txType === "transfer" ? nonCreditAccounts : activeAccounts;
  const destinationAccounts = useMemo(
    () => activeAccounts.filter((a) => a.id !== accountId),
    [activeAccounts, accountId]
  );
  const resolvedToAccountId = useMemo(() => {
    if (toAccountId && destinationAccounts.some((a) => a.id === toAccountId)) {
      return toAccountId;
    }
    return destinationAccounts[0]?.id ?? "";
  }, [toAccountId, destinationAccounts]);

  const filteredTxs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterType !== "all" && tx.type !== filterType) return false;
      if (
        filterAccount &&
        tx.account_id !== filterAccount &&
        tx.to_account_id !== filterAccount
      ) {
        return false;
      }
      if (filterCategory && tx.category_id !== filterCategory) return false;
      if (q) {
        const hay = `${tx.merchant} ${tx.note} ${catMap.get(tx.category_id ?? "") ?? ""} ${accMap.get(tx.account_id) ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, filterType, filterAccount, filterCategory, search, catMap, accMap]);

  const numericTotal = Math.round(Number(amount.replace(/[^\d]/g, "")) || 0);
  const totalSharesNum = useMemo(
    () =>
      shares.reduce(
        (acc, s) => acc + Math.round(Number(s.amount.replace(/[^\d]/g, "")) || 0),
        0
      ),
    [shares]
  );
  const personalPortion = Math.max(0, numericTotal - totalSharesNum);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setTxType(nextType);
    setFormError(null);
    if (nextType !== "expense") setIsSplitBill(false);
    if (nextType === "transfer") {
      const nextSrcId = nonCreditAccounts.some((a) => a.id === accountId)
        ? accountId
        : (nonCreditAccounts[0]?.id ?? "");
      setAccountId(nextSrcId);
      const fallbackDst = activeAccounts.find((a) => a.id !== nextSrcId);
      if (!toAccountId || toAccountId === nextSrcId) {
        setToAccountId(fallbackDst?.id ?? "");
      }
    } else {
      const firstCat = categories.find((c) => c.type === nextType);
      setCategoryId(firstCat?.id ?? "");
    }
  };

  const handleSourceAccountChange = (nextSrcId: string) => {
    const prevSrcId = accountId;
    setAccountId(nextSrcId);
    if (txType === "transfer" && nextSrcId === resolvedToAccountId) {
      const swapped =
        prevSrcId && prevSrcId !== nextSrcId && activeAccounts.some((a) => a.id === prevSrcId)
          ? prevSrcId
          : (activeAccounts.find((a) => a.id !== nextSrcId)?.id ?? "");
      setToAccountId(swapped);
    }
  };

  const startEdit = (tx: Transaction) => {
    setShowForm(true);
    setEditingId(tx.id);
    setIsSplitBill(false);
    setTxType(tx.type);
    setAccountId(tx.account_id);
    setToAccountId(tx.to_account_id ?? "");
    setCategoryId(tx.category_id ?? "");
    setAmount(String(tx.amount));
    setMerchant(tx.merchant);
    setNote(tx.note);
    setOccurredDate(toLocalDateKey(tx.occurred_at, profile.timezone));
    setFormError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setIsSplitBill(false);
    setShares([{ name: "", amount: "", due: "" }]);
    setAmount("");
    setMerchant("");
    setNote("");
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    if (!numericTotal || numericTotal <= 0) {
      setFormError("Nominal harus lebih dari Rp 0.");
      return;
    }
    if (!accountId) {
      setFormError("Pilih akun terlebih dahulu.");
      return;
    }

    const occurredIso = new Date(`${occurredDate}T12:00:00+07:00`).toISOString();

    if (txType === "expense" && isSplitBill && !editingId) {
      const validShares: SplitShareInput[] = shares
        .map((s) => ({
          counterparty: s.name.trim(),
          amount: Math.round(Number(s.amount.replace(/[^\d]/g, "")) || 0),
          due_date: s.due || null,
        }))
        .filter((s) => s.counterparty.length > 0 && s.amount > 0);

      if (validShares.length === 0) {
        setFormError("Isi minimal 1 nama teman dan nominal patungannya.");
        return;
      }

      setSubmitting(true);
      const splitRes = await addSplitBill({
        account_id: accountId,
        category_id: categoryId || null,
        total_amount: numericTotal,
        merchant,
        note,
        occurred_at: occurredIso,
        shares: validShares,
      });
      setSubmitting(false);

      if (!splitRes.ok) {
        setFormError(splitRes.error ?? "Gagal menyimpan split bill.");
        return;
      }

      resetForm();
      return;
    }

    setSubmitting(true);
    const payload = {
      type: txType,
      account_id: accountId,
      to_account_id: txType === "transfer" ? resolvedToAccountId : null,
      category_id: txType === "transfer" ? null : categoryId || null,
      amount: numericTotal,
      merchant,
      note,
      occurred_at: occurredIso,
    };

    const res = editingId
      ? await editTransaction({ id: editingId, ...payload })
      : await addTransaction(payload);

    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? "Gagal menyimpan transaksi.");
      return;
    }

    resetForm();
  };

  const filteredSummary = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filteredTxs) {
      if (tx.type === "income" && !tx.is_debt_settlement && !tx.is_investment_flow) {
        inc += Number(tx.amount);
      } else if (
        tx.type === "expense" &&
        !tx.is_debt_settlement &&
        !tx.is_investment_flow
      ) {
        exp += Math.max(0, Number(tx.amount) - Number(tx.split_receivable_total ?? 0));
      }
    }
    return { inc, exp, net: inc - exp };
  }, [filteredTxs]);

  const totalPages = Math.max(1, Math.ceil(filteredTxs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageStartIdx = (safePage - 1) * pageSize;
  const paginatedTxs = useMemo(
    () => filteredTxs.slice(pageStartIdx, pageStartIdx + pageSize),
    [filteredTxs, pageStartIdx, pageSize]
  );

  const pageNumbers = useMemo(() => {
    const pages: Array<number | "ellipsis"> = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (safePage > 3) pages.push("ellipsis");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (safePage < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
    return pages;
  }, [safePage, totalPages]);

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setPage(clamped);
    ledgerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (filterType !== "all") params.set("type", filterType);
    if (filterAccount) params.set("accountId", filterAccount);
    if (filterCategory) params.set("categoryId", filterCategory);
    const qs = params.toString();
    return `/api/export/csv${qs ? `?${qs}` : ""}`;
  }, [filterType, filterAccount, filterCategory]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            BUKU KAS · PEMASUKAN, PENGELUARAN, TRANSFER &amp; SPLIT BILL
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Transaksi &amp; Transfer
          </h1>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <a
            href={exportUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-mono-label text-[11px] uppercase tracking-[0.12em] text-ink-black hover:bg-eclipse-green"
          >
            <Download size={14} strokeWidth={1.5} /> CSV
          </a>
          <button
            type="button"
            onClick={() => {
              if (showForm && editingId) {
                resetForm();
              } else {
                setShowForm((prev) => !prev);
              }
            }}
            className="inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            {showForm ? <X size={15} strokeWidth={1.75} /> : <Plus size={15} strokeWidth={1.75} />}
            {showForm ? "TUTUP FORM" : "CATAT TRANSAKSI"}
          </button>
        </div>
      </div>

      {/* Minimalist AI Quick-Add & Receipt Scanner */}
      <SmartAiInput compact />

      {/* Filtered Summary Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            PEMASUKAN (TERFILTER)
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            +{formatMoney(filteredSummary.inc)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            PENGELUARAN
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            -{formatMoney(filteredSummary.exp)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            SELISIH ({filteredTxs.length})
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {filteredSummary.net >= 0 ? "+" : ""}
            {formatMoney(filteredSummary.net)}
          </p>
        </div>
      </section>

      <div className="space-y-6">
        {/* On-Demand Entry / Edit Form */}
        {showForm && (
        <section className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono-label text-[10px] uppercase tracking-[0.18em]">
                {editingId ? "MODE EDIT TRANSAKSI" : "CATAT MUTASI BARU"}
              </p>
              <h2 className="mt-0.5 font-ui text-2xl font-bold uppercase">
                {editingId ? "UBAH TRANSAKSI" : "FORM TRANSAKSI"}
              </h2>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
              aria-label="Tutup form"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          {/* 3-Type Switch */}
          <div className="mt-5 grid grid-cols-3 gap-2" role="group" aria-label="Jenis transaksi">
            {(
              [
                { id: "expense", label: "KELUAR" },
                { id: "income", label: "MASUK" },
                { id: "transfer", label: "TRANSFER" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTypeSwitch(tab.id)}
                aria-pressed={txType === tab.id}
                className={`rounded-[25px] border border-ink-black py-2 font-mono-label text-[11px] uppercase tracking-[0.12em] cursor-pointer transition-colors ${
                  txType === tab.id
                    ? tab.id === "expense"
                      ? "bg-ink-black text-paper-white"
                      : "bg-eclipse-green text-ink-black"
                    : "bg-paper-white text-ink-black hover:bg-eclipse-green/40"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-[25px] border-2 border-dashed border-ink-black p-3.5 font-ui text-base font-bold"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="tx-amount"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                {isSplitBill ? "TOTAL DIBAYAR DARI AKUN (IDR)" : "NOMINAL (IDR)"}
              </label>
              <RupiahInput
                id="tx-amount"
                required
                value={amount}
                onValueChange={setAmount}
                placeholder="Contoh: 300.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-5 py-3 font-ui text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            {txType === "expense" && !editingId && (
              <label className="flex items-center justify-between rounded-[25px] border border-ink-black px-4 py-2.5 cursor-pointer hover:bg-eclipse-green/30">
                <span className="inline-flex items-center gap-2 font-ui text-base font-bold">
                  <Split size={16} strokeWidth={1.5} /> Patungan / Split Bill (Otomatis Buat Piutang)
                </span>
                <input
                  type="checkbox"
                  checked={isSplitBill}
                  onChange={(e) => setIsSplitBill(e.target.checked)}
                  className="h-5 w-5 accent-ink-black"
                />
              </label>
            )}

            {txType === "expense" && isSplitBill && !editingId && (
              <div className="rounded-[25px] border border-ink-black bg-eclipse-green/35 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-mono-label text-[11px] uppercase">
                    DAFTAR PORSI TEMAN (MASUK PIUTANG)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setShares((prev) => [...prev, { name: "", amount: "", due: "" }])
                    }
                    className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-0.5 font-mono-label text-[10px] uppercase cursor-pointer"
                  >
                    <Plus size={12} strokeWidth={1.5} /> TEMAN
                  </button>
                </div>

                {shares.map((s, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Nama teman"
                      value={s.name}
                      onChange={(e) =>
                        setShares((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, name: e.target.value } : row
                          )
                        )
                      }
                      className="sm:col-span-5 rounded-[25px] border border-ink-black bg-paper-white px-3 py-1.5 font-ui text-sm"
                    />
                    <div className="flex gap-2 sm:contents">
                      <RupiahInput
                        placeholder="Nominal (mis. 100.000)"
                        value={s.amount}
                        onValueChange={(raw) =>
                          setShares((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, amount: raw } : row
                            )
                          )
                        }
                        className="flex-1 sm:col-span-5 rounded-[25px] border border-ink-black bg-paper-white px-3 py-1.5 font-ui text-sm font-bold"
                      />
                      <button
                        type="button"
                        disabled={shares.length === 1}
                        onClick={() =>
                          setShares((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Hapus baris teman"
                        className="compact-chip-btn sm:col-span-2 inline-flex h-9 w-9 sm:w-auto items-center justify-center rounded-[25px] border border-ink-black bg-paper-white disabled:opacity-40 cursor-pointer"
                      >
                        <X size={13} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="border-t border-ink-black pt-2 font-mono-label text-[11px] uppercase space-y-0.5">
                  <p>PENGELUARAN PRIBADI ANDA: {formatMoney(personalPortion)}</p>
                  <p>OTOMATIS JADI PIUTANG: {formatMoney(totalSharesNum)}</p>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="tx-src-acc"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                {txType === "transfer" ? "AKUN SUMBER (NON-CC)" : "AKUN / DOMPET"}
              </label>
              <select
                id="tx-src-acc"
                value={accountId}
                onChange={(e) => handleSourceAccountChange(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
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
                  htmlFor="tx-dst-acc"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  AKUN TUJUAN (E-WALLET / BANK / BAYAR CC)
                </label>
                <select
                  id="tx-dst-acc"
                  value={resolvedToAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
                >
                  {destinationAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({formatMoney(a.balance)})
                      {a.type === "credit_card" ? " — Bayar Tagihan CC" : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="tx-cat"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  KATEGORI
                </label>
                <select
                  id="tx-cat"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
                >
                  {matchingCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tx-date"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  TANGGAL
                </label>
                <input
                  id="tx-date"
                  type="date"
                  required
                  value={occurredDate}
                  onChange={(e) => setOccurredDate(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>

              <div>
                <label
                  htmlFor="tx-merchant"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  MERCHANT / JUDUL
                </label>
                <input
                  id="tx-merchant"
                  type="text"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder="Alfamart, Kopi, dll."
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-note"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                CATATAN
              </label>
              <input
                id="tx-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan singkat opsional"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-3.5 font-ui text-lg font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000] disabled:opacity-60"
            >
              {submitting
                ? "MENYIMPAN..."
                : editingId
                  ? "SIMPAN PERUBAHAN"
                  : isSplitBill
                    ? "CATAT SPLIT BILL & PIUTANG"
                    : txType === "transfer"
                      ? "CATAT TRANSFER"
                      : "SIMPAN TRANSAKSI"}
            </button>
          </form>
        </section>
        )}

        {/* Full-Width Filters & Ledger */}
        <section
          ref={ledgerRef}
          className="rounded-[25px] border border-ink-black bg-paper-white p-5 sm:p-6 space-y-4 scroll-mt-6"
        >
          <div className="space-y-3 pb-5 border-b border-ink-black">
            <div className="flex items-center gap-3 rounded-[25px] border border-ink-black px-4 py-2.5">
              <Search size={16} strokeWidth={1.5} />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari merchant, catatan, kategori, atau akun..."
                className="w-full bg-paper-white font-ui text-base focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <select
                aria-label="Filter jenis"
                value={filterType}
                onChange={(e) => {
                  setFilterType(e.target.value as "all" | TransactionType);
                  setPage(1);
                }}
                className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-mono-label text-xs uppercase"
              >
                <option value="all">SEMUA JENIS</option>
                <option value="expense">PENGELUARAN</option>
                <option value="income">PEMASUKAN</option>
                <option value="transfer">TRANSFER</option>
              </select>

              <select
                aria-label="Filter akun"
                value={filterAccount}
                onChange={(e) => {
                  setFilterAccount(e.target.value);
                  setPage(1);
                }}
                className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-mono-label text-xs uppercase"
              >
                <option value="">SEMUA AKUN</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter kategori"
                value={filterCategory}
                onChange={(e) => {
                  setFilterCategory(e.target.value);
                  setPage(1);
                }}
                className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2 font-mono-label text-xs uppercase"
              >
                <option value="">SEMUA KATEGORI</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {(filterAccount || filterCategory || filterType !== "all" || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilterType("all");
                  setFilterAccount("");
                  setFilterCategory("");
                  setPage(1);
                }}
                className="font-mono-label text-[11px] uppercase underline underline-offset-4 cursor-pointer"
              >
                RESET FILTER ({filteredTxs.length} HASIL)
              </button>
            )}
          </div>

          {filteredTxs.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-3xl font-light">
                Tidak ada transaksi yang cocok.
              </p>
            </div>
          ) : (
            <>
            <ul className="divide-y divide-ink-black">
              {paginatedTxs.map((tx) => (
                <li
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-4 py-3.5 sm:py-4"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                    <span
                      className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-[25px] border border-ink-black ${
                        tx.type === "income"
                          ? "bg-eclipse-green text-ink-black"
                          : tx.type === "transfer"
                            ? "bg-paper-white text-ink-black"
                            : "bg-ink-black text-paper-white"
                      }`}
                    >
                      {tx.type === "income" ? (
                        <ArrowDownLeft size={17} strokeWidth={1.5} />
                      ) : tx.type === "transfer" ? (
                        <ArrowLeftRight size={16} strokeWidth={1.5} />
                      ) : (
                        <ArrowUpRight size={17} strokeWidth={1.5} />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-ui text-lg sm:text-xl font-bold truncate">
                          {tx.merchant ||
                            (tx.category_id ? catMap.get(tx.category_id) : "Transfer")}
                        </p>
                        {tx.split_receivable_total > 0 && (
                          <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-2 py-0.5 font-mono-label text-[9px] uppercase">
                            SPLIT (PRIBADI {formatMoney(tx.amount - tx.split_receivable_total)})
                          </span>
                        )}
                      </div>
                      <p className="font-ui text-sm truncate opacity-85">
                        {tx.note || (tx.category_id ? catMap.get(tx.category_id) : "")}
                      </p>
                      <p className="mt-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] opacity-75">
                        {accMap.get(tx.account_id) ?? "Akun"}
                        {tx.type === "transfer" && tx.to_account_id
                          ? ` → ${accMap.get(tx.to_account_id) ?? "Tujuan"}`
                          : tx.category_id
                            ? ` · ${catMap.get(tx.category_id) ?? ""}`
                            : ""}{" "}
                        · {formatShortDate(tx.occurred_at)} · {tx.source}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 pl-12 sm:pl-0 shrink-0">
                    <span className="font-ui text-lg sm:text-xl font-bold">
                      {tx.type === "income"
                        ? "+"
                        : tx.type === "expense"
                          ? "-"
                          : "⇄ "}
                      {formatMoney(tx.amount)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {tx.receipt_path && (
                        <button
                          type="button"
                          onClick={() => void openReceiptImage(tx.receipt_path!)}
                          title="Lihat foto struk"
                          aria-label="Lihat foto struk"
                          className="compact-chip-btn inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[25px] border border-ink-black bg-eclipse-green cursor-pointer"
                        >
                          <FileImage size={14} strokeWidth={1.5} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(tx)}
                        aria-label="Edit transaksi"
                        className="compact-chip-btn inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
                      >
                        <Pencil size={14} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void removeTransaction(tx.id)}
                        aria-label="Hapus transaksi"
                        className="compact-chip-btn inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-[25px] border border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Pagination Bar */}
            <nav
              aria-label="Navigasi halaman transaksi"
              className="pt-4 border-t border-ink-black flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3">
                <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.12em]">
                  MENAMPILKAN{" "}
                  <strong>
                    {pageStartIdx + 1}–
                    {Math.min(pageStartIdx + pageSize, filteredTxs.length)}
                  </strong>{" "}
                  DARI <strong>{filteredTxs.length}</strong> TRANSAKSI
                </p>

                <div className="flex items-center gap-1" role="group" aria-label="Jumlah per halaman">
                  {([10, 20, 50] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        setPageSize(size);
                        setPage(1);
                      }}
                      aria-pressed={pageSize === size}
                      className={`compact-chip-btn rounded-[25px] border border-ink-black px-2.5 py-0.5 font-mono-label text-[10px] cursor-pointer transition-colors ${
                        pageSize === size
                          ? "bg-ink-black text-paper-white"
                          : "bg-paper-white text-ink-black hover:bg-eclipse-green"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-center sm:justify-end gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(safePage - 1)}
                    aria-label="Halaman sebelumnya"
                    className="compact-chip-btn inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft size={15} strokeWidth={1.5} />
                  </button>

                  {pageNumbers.map((num, idx) =>
                    num === "ellipsis" ? (
                      <span
                        key={`el-${idx}`}
                        className="px-1 font-mono-label text-xs opacity-70"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={num}
                        type="button"
                        onClick={() => goToPage(num)}
                        aria-current={safePage === num ? "page" : undefined}
                        className={`compact-chip-btn inline-flex h-9 min-w-9 items-center justify-center rounded-[25px] border border-ink-black px-2.5 font-mono-label text-[11px] font-bold cursor-pointer transition-colors ${
                          safePage === num
                            ? "bg-eclipse-green text-ink-black"
                            : "bg-paper-white text-ink-black hover:bg-eclipse-green/40"
                        }`}
                      >
                        {num}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(safePage + 1)}
                    aria-label="Halaman berikutnya"
                    className="compact-chip-btn inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black bg-paper-white text-ink-black hover:bg-eclipse-green disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronRight size={15} strokeWidth={1.5} />
                  </button>
                </div>
              )}
            </nav>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
