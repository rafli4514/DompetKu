"use client";

import { useMemo, useState } from "react";
import { Pencil, Play, Plus, Repeat, Trash2 } from "lucide-react";
import { formatShortDate } from "@/lib/format";
import {
  FREQUENCY_LABELS,
  type RecurringFrequency,
  type RecurringRule,
  type TransactionType,
} from "@/types/finance";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { FormModal } from "./FormModal";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

export function RecurringView() {
  const {
    accounts,
    categories,
    recurringRules,
    formatMoney,
    addRecurringRule,
    editRecurringRule,
    toggleRecurringRule,
    executeRecurringNow,
    removeRecurringRule,
  } = useWorkspace();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived),
    [accounts]
  );

  const [showForm, setShowForm] = useState(false);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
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
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingRule, setDeletingRule] = useState<RecurringRule | null>(null);

  const accMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const accountOptions = useMemo(() => {
    if (!accountId || activeAccounts.some((a) => a.id === accountId)) {
      return activeAccounts;
    }
    const existing = accounts.find((a) => a.id === accountId);
    return existing ? [existing, ...activeAccounts] : activeAccounts;
  }, [accounts, activeAccounts, accountId]);

  const matchingCats = useMemo(
    () => categories.filter((c) => c.type === (type === "income" ? "income" : "expense")),
    [categories, type]
  );

  const openAddForm = () => {
    setEditingRule(null);
    setTitle("");
    setType("expense");
    setAccountId(activeAccounts[0]?.id ?? "");
    setCategoryId(categories.find((c) => c.type === "expense")?.id ?? "");
    setAmount("");
    setFrequency("monthly");
    setNextRunDate(new Date().toISOString().slice(0, 10));
    setAutoCreate(true);
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (rule: RecurringRule) => {
    setEditingRule(rule);
    setTitle(rule.title);
    setType(rule.type);
    setAccountId(rule.account_id);
    setCategoryId(
      rule.category_id ??
        categories.find(
          (c) => c.type === (rule.type === "income" ? "income" : "expense")
        )?.id ??
        ""
    );
    setAmount(String(Math.round(rule.amount)));
    setFrequency(rule.frequency);
    setNextRunDate(rule.next_run_date.slice(0, 10));
    setAutoCreate(rule.auto_create);
    setFormError(null);
    setShowForm(true);
  };

  const closeForm = () => {
    if (submitting) return;
    setShowForm(false);
    setEditingRule(null);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    const cleanTitle = title.trim();
    const num = Math.round(Number(amount.replace(/[^\d]/g, "")));
    if (!cleanTitle) {
      setFormError("Nama jadwal wajib diisi.");
      return;
    }
    if (num <= 0) {
      setFormError("Nominal harus lebih dari Rp 0.");
      return;
    }
    if (!accountId) {
      setFormError("Pilih akun terlebih dahulu.");
      return;
    }

    const dayNum = Number(nextRunDate.slice(8, 10)) || 1;
    setSubmitting(true);
    try {
      const res = editingRule
        ? await editRecurringRule({
            id: editingRule.id,
            title: cleanTitle,
            type,
            account_id: accountId,
            to_account_id:
              type === "transfer" ? (editingRule.to_account_id ?? null) : null,
            category_id: type === "transfer" ? null : categoryId || null,
            amount: num,
            frequency,
            day_of_month: frequency === "monthly" ? dayNum : null,
            next_run_date: nextRunDate,
            auto_create: autoCreate,
          })
        : await addRecurringRule({
            title: cleanTitle,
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

      if (!res.ok) {
        setFormError(
          res.error ??
            (editingRule ? "Gagal memperbarui jadwal." : "Gagal menyimpan jadwal.")
        );
        return;
      }

      setTitle("");
      setAmount("");
      setEditingRule(null);
      setShowForm(false);
    } catch {
      setFormError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setSubmitting(false);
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
          <p className="font-ui text-xs font-medium opacity-65">
            Jadwal tagihan &amp; pemasukan rutin
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Transaksi Berulang
          </h1>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          <Plus size={15} strokeWidth={1.75} />
          Tambah Jadwal
        </button>
      </div>

      {/* Compact Summary Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-ui text-xs font-medium opacity-75">
            Tagihan Rutin / bln
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            -{formatMoney(monthlySummary.exp)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-80">
            Masuk Rutin / bln
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            +{formatMoney(monthlySummary.inc)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-70">
            Jadwal Aktif
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none">
            {monthlySummary.activeCount} / {recurringRules.length}
          </p>
        </div>
      </section>

      {/* Add & Edit Recurring Rule Modal */}
      <FormModal
        open={showForm}
        onClose={closeForm}
        title={editingRule ? "Edit Jadwal Rutin" : "Tambah Jadwal Rutin"}
        subtitle={
          editingRule ? "Ubah jadwal transaksi rutin" : "Kos, listrik, langganan, gaji"
        }
        size="lg"
        busy={submitting}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="rec-title"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Jadwal
              </label>
              <input
                id="rec-title"
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Netflix & Spotify"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label
                htmlFor="rec-type"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Jenis
              </label>
              <select
                id="rec-type"
                value={type}
                onChange={(e) => {
                  const next = e.target.value as TransactionType;
                  setType(next);
                  if (next === "transfer") {
                    setCategoryId("");
                  } else {
                    const c = categories.find(
                      (cat) => cat.type === (next === "income" ? "income" : "expense")
                    );
                    setCategoryId(c?.id ?? "");
                  }
                }}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                <option value="expense">Pengeluaran Rutin</option>
                <option value="income">Pemasukan Rutin</option>
                {type === "transfer" && <option value="transfer">Transfer Rutin</option>}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-amount"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nominal (IDR)
              </label>
              <RupiahInput
                id="rec-amount"
                required
                value={amount}
                onValueChange={setAmount}
                placeholder="186.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="rec-account"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Akun
              </label>
              <select
                id="rec-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                {accountOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                    {a.is_archived ? " (Diarsipkan)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-category"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Kategori
              </label>
              <select
                id="rec-category"
                disabled={type === "transfer"}
                value={type === "transfer" ? "" : categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base disabled:opacity-40"
              >
                {type === "transfer" ? (
                  <option value="">Tanpa kategori</option>
                ) : (
                  matchingCats.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-freq"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Frekuensi
              </label>
              <select
                id="rec-freq"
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
              <label
                htmlFor="rec-next-date"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Tanggal Eksekusi Berikutnya
              </label>
              <input
                id="rec-next-date"
                type="date"
                required
                value={nextRunDate}
                onChange={(e) => setNextRunDate(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 font-ui text-sm sm:text-base cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={autoCreate}
              onChange={(e) => setAutoCreate(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-ink-black"
            />
            <span>
              Otomatis catat oleh Cron otomatis saat jatuh tempo (jika mati, kirim tombol konfirmasi ke Telegram)
            </span>
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeForm}
              disabled={submitting}
              className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
            >
              {editingRule ? (
                <Pencil size={15} strokeWidth={1.75} />
              ) : (
                <Plus size={16} strokeWidth={1.75} />
              )}
              {submitting
                ? "Menyimpan..."
                : editingRule
                  ? "Simpan Perubahan"
                  : "Simpan Jadwal"}
            </button>
          </div>
        </form>
      </FormModal>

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
                  <span className="rounded-[25px] border border-ink-black bg-eclipse-green px-3 py-0.5 font-ui text-[11px] font-medium">
                    {FREQUENCY_LABELS[rule.frequency]}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(rule)}
                      aria-label={`Edit ${rule.title}`}
                      title={`Edit ${rule.title}`}
                      className="compact-chip-btn inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-eclipse-green cursor-pointer"
                    >
                      <Pencil size={14} strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingRule(rule)}
                      aria-label={`Hapus ${rule.title}`}
                      title={`Hapus ${rule.title}`}
                      className="compact-chip-btn inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-eclipse-green cursor-pointer"
                    >
                      <Trash2 size={14} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                <h3 className="mt-2.5 font-ui text-2xl font-bold leading-snug break-words">
                  {rule.title}
                </h3>
                <p className="mt-1 font-ui text-2xl sm:text-3xl font-bold break-words">
                  {rule.type === "income" ? "+" : "-"}
                  {formatMoney(rule.amount)}
                </p>
                <p className="mt-1.5 font-ui text-xs opacity-75 truncate">
                  Akun: {accMap.get(rule.account_id) ?? "-"}
                </p>
                <p className="mt-0.5 font-ui text-xs opacity-75">
                  Berikutnya: {formatShortDate(rule.next_run_date)}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void toggleRecurringRule(rule.id, {
                        auto_create: !rule.auto_create,
                      })
                    }
                    className={`compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-ui text-[11px] font-medium cursor-pointer ${
                      rule.auto_create ? "bg-ink-black text-paper-white" : "bg-paper-white"
                    }`}
                  >
                    {rule.auto_create ? "Auto-catat aktif" : "Konfirmasi manual"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void toggleRecurringRule(rule.id, {
                        is_active: !rule.is_active,
                      })
                    }
                    className="compact-chip-btn rounded-[25px] border border-ink-black px-3 py-1 font-ui text-[11px] font-medium cursor-pointer hover:bg-eclipse-green"
                  >
                    {rule.is_active ? "Jeda" : "Aktifkan"}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void executeRecurringNow(rule.id)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 font-ui text-sm font-semibold cursor-pointer"
              >
                <Play size={14} strokeWidth={1.75} /> Catat Sekarang
              </button>
            </article>
          ))}
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deletingRule)}
        onClose={() => setDeletingRule(null)}
        onConfirm={async () => {
          if (deletingRule) {
            await removeRecurringRule(deletingRule.id);
          }
        }}
        title="Hapus Jadwal Rutin?"
        itemName={
          deletingRule
            ? `${deletingRule.title} · ${formatMoney(deletingRule.amount)}`
            : undefined
        }
        description="Jadwal transaksi otomatis ini akan dihapus. Transaksi yang sudah pernah tercatat tidak ikut terhapus."
        confirmLabel="Hapus Jadwal"
      />
    </div>
  );
}
