"use client";

import { useMemo, useState } from "react";
import { Play, Plus, Repeat, Trash2, X } from "lucide-react";
import { formatShortDate } from "@/lib/format";
import {
  FREQUENCY_LABELS,
  type RecurringFrequency,
  type TransactionType,
} from "@/types/finance";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

export function RecurringView() {
  const {
    accounts,
    categories,
    recurringRules,
    formatMoney,
    addRecurringRule,
    toggleRecurringRule,
    executeRecurringNow,
    removeRecurringRule,
  } = useWorkspace();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id ?? "");
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === "expense")?.id ?? ""
  );
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [nextRunDate, setNextRunDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [autoCreate, setAutoCreate] = useState(true);

  const accMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const matchingCats = useMemo(
    () => categories.filter((c) => c.type === (type === "income" ? "income" : "expense")),
    [categories, type]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.round(Number(amount.replace(/[^\d]/g, "")));
    if (!title.trim() || num <= 0 || !accountId) return;

    const dayNum = Number(nextRunDate.slice(8, 10)) || 1;
    const res = await addRecurringRule({
      title,
      type,
      account_id: accountId,
      to_account_id: null,
      category_id: type === "transfer" ? null : categoryId || null,
      amount: num,
      frequency,
      day_of_month: frequency === "monthly" ? dayNum : null,
      next_run_date: nextRunDate,
      auto_create: autoCreate,
    });

    if (res.ok) {
      setTitle("");
      setAmount("");
      setShowForm(false);
    }
  };

  const monthlySummary = useMemo(() => {
    let exp = 0;
    let inc = 0;
    let activeCount = 0;
    for (const r of recurringRules) {
      if (!r.is_active) continue;
      activeCount++;
      const factor =
        r.frequency === "daily"
          ? 30
          : r.frequency === "weekly"
            ? 4
            : r.frequency === "yearly"
              ? 1 / 12
              : 1;
      if (r.type === "income") inc += Math.round(r.amount * factor);
      else if (r.type === "expense") exp += Math.round(r.amount * factor);
    }
    return { exp, inc, activeCount };
  }, [recurringRules]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            JADWAL TAGIHAN &amp; PEMASUKAN RUTIN
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Transaksi Berulang
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          {showForm ? <X size={15} strokeWidth={1.75} /> : <Plus size={15} strokeWidth={1.75} />}
          {showForm ? "TUTUP FORM" : "TAMBAH JADWAL"}
        </button>
      </div>

      {/* Compact Summary Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            TAGIHAN RUTIN / BLN
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            -{formatMoney(monthlySummary.exp)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            MASUK RUTIN / BLN
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            +{formatMoney(monthlySummary.inc)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            JADWAL AKTIF
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none">
            {monthlySummary.activeCount} / {recurringRules.length}
          </p>
        </div>
      </section>

      {/* On-Demand Add Recurring Form */}
      {showForm && (
      <form
        onSubmit={handleCreate}
        className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 sm:p-6 space-y-4"
      >
        <p className="font-mono-label text-xs uppercase tracking-[0.18em]">
          TAMBAH JADWAL RUTIN (KOS, LISTRIK, LANGGANAN, GAJI)
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block font-mono-label text-xs uppercase">
              NAMA JADWAL
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Netflix & Spotify"
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
            />
          </div>

          <div>
            <label className="block font-mono-label text-xs uppercase">
              JENIS
            </label>
            <select
              value={type}
              onChange={(e) => {
                const next = e.target.value as TransactionType;
                setType(next);
                const c = categories.find(
                  (cat) => cat.type === (next === "income" ? "income" : "expense")
                );
                setCategoryId(c?.id ?? "");
              }}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
            >
              <option value="expense">Pengeluaran Rutin</option>
              <option value="income">Pemasukan Rutin</option>
            </select>
          </div>

          <div>
            <label className="block font-mono-label text-xs uppercase">
              NOMINAL (IDR)
            </label>
            <RupiahInput
              required
              value={amount}
              onValueChange={setAmount}
              placeholder="186.000"
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 items-end">
          <div>
            <label className="block font-mono-label text-xs uppercase">
              AKUN
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
            >
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono-label text-xs uppercase">
              KATEGORI
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
            >
              {matchingCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono-label text-xs uppercase">
              FREKUENSI
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
            >
              <option value="monthly">Bulanan</option>
              <option value="weekly">Mingguan</option>
              <option value="daily">Harian</option>
              <option value="yearly">Tahunan</option>
            </select>
          </div>

          <div>
            <label className="block font-mono-label text-xs uppercase">
              TANGGAL EKSEKUSI BERIKUTNYA
            </label>
            <input
              type="date"
              required
              value={nextRunDate}
              onChange={(e) => setNextRunDate(e.target.value)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
          <label className="flex items-start gap-2.5 font-ui text-sm sm:text-base cursor-pointer">
            <input
              type="checkbox"
              checked={autoCreate}
              onChange={(e) => setAutoCreate(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-ink-black"
            />
            <span>Otomatis catat oleh Cron n8n saat jatuh tempo (jika mati, kirim tombol konfirmasi ke Telegram)</span>
          </label>

          <button
            type="submit"
            className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm sm:text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
          >
            <Plus size={16} strokeWidth={1.75} /> SIMPAN JADWAL
          </button>
        </div>
      </form>
      )}

      {/* Rules List */}
      {recurringRules.length === 0 ? (
        <div className="rounded-[25px] border border-ink-black p-8 sm:p-12 text-center">
          <Repeat size={28} strokeWidth={1.25} className="mx-auto" />
          <p className="mt-3 font-display text-2xl sm:text-3xl font-light">
            Belum ada jadwal transaksi berulang.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {recurringRules.map((rule) => (
            <article
              key={rule.id}
              className={`rounded-[25px] border border-ink-black p-4 sm:p-5 flex flex-col justify-between space-y-4 min-w-0 ${
                rule.is_active ? "bg-paper-white" : "bg-paper-white opacity-60 border-dashed"
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-3 py-0.5 font-mono-label text-[10px] uppercase">
                    {FREQUENCY_LABELS[rule.frequency]}
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeRecurringRule(rule.id)}
                    aria-label={`Hapus ${rule.title}`}
                    className="compact-chip-btn inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-eclipse-green cursor-pointer"
                  >
                    <Trash2 size={14} strokeWidth={1.5} />
                  </button>
                </div>

                <h3 className="mt-2.5 font-ui text-2xl font-bold leading-snug break-words">
                  {rule.title}
                </h3>
                <p className="mt-1 font-ui text-2xl sm:text-3xl font-bold break-words">
                  {rule.type === "income" ? "+" : "-"}
                  {formatMoney(rule.amount)}
                </p>
                <p className="mt-1.5 font-mono-label text-[10px] sm:text-[11px] uppercase truncate">
                  AKUN: {accMap.get(rule.account_id) ?? "-"}
                </p>
                <p className="mt-0.5 font-mono-label text-[10px] sm:text-[11px] uppercase">
                  BERIKUTNYA: {formatShortDate(rule.next_run_date)}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void toggleRecurringRule(rule.id, {
                        auto_create: !rule.auto_create,
                      })
                    }
                    className={`compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-mono-label text-[10px] uppercase cursor-pointer ${
                      rule.auto_create ? "bg-ink-black text-paper-white" : "bg-paper-white"
                    }`}
                  >
                    {rule.auto_create ? "AUTO-CATAT ON" : "KONFIRMASI MANUAL"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void toggleRecurringRule(rule.id, {
                        is_active: !rule.is_active,
                      })
                    }
                    className="compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-mono-label text-[10px] uppercase cursor-pointer hover:bg-eclipse-green"
                  >
                    {rule.is_active ? "JEDA" : "AKTIFKAN"}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void executeRecurringNow(rule.id)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 font-ui text-sm sm:text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
              >
                <Play size={14} strokeWidth={1.75} /> CATAT SEKARANG
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
