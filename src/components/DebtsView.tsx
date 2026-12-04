"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  HandCoins,
  Pencil,
  Plus,
  Split,
  Trash2,
} from "lucide-react";
import { computeAccountTotals } from "@/lib/analytics";
import { formatShortDate } from "@/lib/format";
import type { Debt, DebtDirection } from "@/types/finance";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { FormModal } from "./FormModal";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

type DebtTab = "all" | "receivable" | "debt" | "paid";

export function DebtsView() {
  const {
    accounts,
    investments,
    debts,
    debtPayments,
    formatMoney,
    addDebt,
    editDebt,
    payDebt,
    removeDebt,
  } = useWorkspace();

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived && a.type !== "credit_card"),
    [accounts]
  );

  const totals = useMemo(
    () => computeAccountTotals(accounts, investments, debts),
    [accounts, investments, debts]
  );

  const [tab, setTab] = useState<DebtTab>("all");
  const [showForm, setShowForm] = useState(false);

  // Add debt state
  const [direction, setDirection] = useState<DebtDirection>("receivable");
  const [counterparty, setCounterparty] = useState("");
  const [amount, setAmount] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [linkedAccount, setLinkedAccount] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [createSaving, setCreateSaving] = useState(false);

  // Pay debt modal state
  const [payingDebt, setPayingDebt] = useState<Debt | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payAccount, setPayAccount] = useState(activeAccounts[0]?.id ?? "");
  const [payCreateTx, setPayCreateTx] = useState(true);
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [paySaving, setPaySaving] = useState(false);

  // Edit debt modal state
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [editCounterparty, setEditCounterparty] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);
  const [deletingDebt, setDeletingDebt] = useState<Debt | null>(null);

  const openEditModal = (debt: Debt) => {
    setEditingDebt(debt);
    setEditCounterparty(debt.counterparty);
    setEditDueDate(debt.due_date ?? "");
    setEditNote(debt.note ?? "");
    setEditError(null);
  };

  const closeEditModal = () => {
    if (editSaving) return;
    setEditingDebt(null);
    setEditError(null);
  };

  const handleEditDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDebt || editSaving) return;
    setEditError(null);
    const trimmed = editCounterparty.trim();
    if (!trimmed) {
      setEditError("Isi nama pihak / teman.");
      return;
    }

    setEditSaving(true);
    try {
      const res = await editDebt({
        id: editingDebt.id,
        counterparty: trimmed,
        due_date: editDueDate || null,
        note: editNote.trim(),
      });
      if (!res.ok) {
        setEditError(res.error ?? "Gagal memperbarui data.");
        return;
      }
      setEditingDebt(null);
    } finally {
      setEditSaving(false);
    }
  };

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => {
      if (tab === "paid") return d.status === "paid";
      if (d.status === "paid") return false;
      if (tab === "receivable") return d.direction === "receivable";
      if (tab === "debt") return d.direction === "debt";
      return true;
    });
  }, [debts, tab]);

  const closeCreateModal = () => {
    if (createSaving) return;
    setShowForm(false);
    setFormError(null);
  };

  const closePayModal = () => {
    if (paySaving) return;
    setPayingDebt(null);
    setPayError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createSaving) return;
    setFormError(null);
    const num = Math.round(Number(amount.replace(/[^\d]/g, "")));
    if (!counterparty.trim() || num <= 0) {
      setFormError("Isi nama pihak dan nominal lebih dari Rp 0.");
      return;
    }

    setCreateSaving(true);
    try {
      const res = await addDebt({
        direction,
        counterparty,
        amount: num,
        start_date: startDate,
        due_date: dueDate || null,
        note,
        account_id: linkedAccount || null,
      });

      if (!res.ok) {
        setFormError(res.error ?? "Gagal menyimpan.");
        return;
      }

      setCounterparty("");
      setAmount("");
      setDueDate("");
      setNote("");
      setShowForm(false);
    } catch {
      setFormError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setCreateSaving(false);
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt || paySaving) return;
    setPayError(null);
    const num = Math.round(Number(payAmount.replace(/[^\d]/g, "")));
    if (num <= 0) {
      setPayError("Nominal pembayaran harus lebih dari Rp 0.");
      return;
    }
    setPaySaving(true);
    try {
      const res = await payDebt({
        debt_id: payingDebt.id,
        amount: num,
        account_id: payCreateTx ? payAccount || null : null,
        create_tx: payCreateTx,
        note: payNote,
      });
      if (!res.ok) {
        setPayError(res.error ?? "Gagal mencatat pembayaran.");
        return;
      }
      setPayingDebt(null);
      setPayAmount("");
      setPayNote("");
    } catch {
      setPayError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setPaySaving(false);
    }
  };

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Cicilan, pinjaman &amp; piutang split bill
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Utang &amp; Piutang
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowForm(true);
          }}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          <Plus size={15} strokeWidth={1.75} />
          Catat Utang / Piutang
        </button>
      </div>

      {/* Compact KPI Strip (2+1 on mobile) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-80">
            Piutang Aktif
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.activeReceivableTotal)}
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-ui text-xs font-medium opacity-75">
            Utang Saya
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.activeDebtTotal)}
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-70">
            Posisi Bersih
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {totals.activeReceivableTotal - totals.activeDebtTotal >= 0 ? "+" : ""}
            {formatMoney(totals.activeReceivableTotal - totals.activeDebtTotal)}
          </p>
        </div>
      </section>

      {/* Add Debt / Receivable Modal */}
      <FormModal
        open={showForm}
        onClose={closeCreateModal}
        title="Catat Utang / Piutang"
        subtitle="Catat pinjaman baru atau piutang teman beserta jatuh tempo."
        size="lg"
        busy={createSaving}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setDirection("receivable")}
              className={`rounded-[25px] border border-ink-black py-2.5 font-ui text-xs font-medium cursor-pointer ${
                direction === "receivable" ? "bg-eclipse-green font-bold" : "bg-paper-white"
              }`}
            >
              Piutang (Orang Pinjam)
            </button>
            <button
              type="button"
              onClick={() => setDirection("debt")}
              className={`rounded-[25px] border border-ink-black py-2.5 font-ui text-xs font-medium cursor-pointer ${
                direction === "debt" ? "bg-ink-black text-paper-white font-bold" : "bg-paper-white"
              }`}
            >
              Utang Saya
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="debt-counterparty"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Pihak / Teman
              </label>
              <input
                id="debt-counterparty"
                type="text"
                required
                autoFocus
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder="Contoh: Budi"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="debt-amount"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nominal (IDR)
              </label>
              <RupiahInput
                id="debt-amount"
                required
                value={amount}
                onValueChange={setAmount}
                placeholder="500.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold"
              />
            </div>
            <div>
              <label
                htmlFor="debt-start"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Tanggal Mulai
              </label>
              <input
                id="debt-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="debt-due"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Jatuh Tempo (Opsional)
              </label>
              <input
                id="debt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="debt-account"
              className="block font-ui text-xs font-medium opacity-75"
            >
              Mutasi ke Akun Kas (Opsional)
            </label>
            <select
              id="debt-account"
              value={linkedAccount}
              onChange={(e) => setLinkedAccount(e.target.value)}
              className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
            >
              <option value="">Hanya Catat (Tanpa Ubah Saldo Akun)</option>
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="debt-note"
              className="block font-ui text-xs font-medium opacity-75"
            >
              Catatan
            </label>
            <input
              id="debt-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Keterangan singkat"
              className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closeCreateModal}
              disabled={createSaving}
              className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={createSaving}
              className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
            >
              {createSaving ? "Menyimpan..." : "Simpan Data"}
            </button>
          </div>
        </form>
      </FormModal>

      {/* Payment Modal */}
      <FormModal
        open={Boolean(payingDebt)}
        onClose={closePayModal}
        title="Bayar Cicilan / Lunasi"
        subtitle={
          payingDebt
            ? `${payingDebt.counterparty} · Sisa ${formatMoney(payingDebt.remaining_amount)}`
            : undefined
        }
        size="md"
        busy={paySaving}
      >
        {payingDebt && (
          <form onSubmit={handlePay} className="space-y-4">
            {payError && (
              <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
                {payError}
              </div>
            )}

            <div>
              <label
                htmlFor="pay-amount"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nominal Bayar (IDR)
              </label>
              <RupiahInput
                id="pay-amount"
                required
                autoFocus
                value={payAmount}
                onValueChange={setPayAmount}
                placeholder="100.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="pay-account"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Akun Penerima / Pembayar
              </label>
              <select
                id="pay-account"
                disabled={!payCreateTx}
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base disabled:opacity-40"
              >
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="pay-note"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Catatan Cicilan
              </label>
              <input
                id="pay-note"
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Transfer BCA / Tunai"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-[20px] border border-ink-black p-3.5 font-ui text-xs sm:text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={payCreateTx}
                onChange={(e) => setPayCreateTx(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-ink-black"
              />
              <span>
                Otomatis sesuaikan saldo akun yang dipilih (tanpa mendistorsi grafik pengeluaran bulanan)
              </span>
            </label>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closePayModal}
                disabled={paySaving}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={paySaving}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                {paySaving ? "Menyimpan..." : "Simpan Pembayaran"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: "Aktif Semua" },
            { id: "receivable", label: "Piutang" },
            { id: "debt", label: "Utang Saya" },
            { id: "paid", label: "Sudah Lunas" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-[25px] border border-ink-black px-5 py-2 font-ui text-xs font-medium cursor-pointer ${
              tab === t.id ? "bg-eclipse-green font-bold" : "bg-paper-white hover:bg-eclipse-green/40"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Debt Cards */}
      {filteredDebts.length === 0 ? (
        <div className="rounded-[25px] border border-ink-black p-12 text-center">
          <HandCoins size={28} strokeWidth={1.25} className="mx-auto" />
          <p className="mt-3 font-display text-3xl font-light">
            Tidak ada data pada filter ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredDebts.map((d) => {
            const paidAmt = d.total_amount - d.remaining_amount;
            const pct = Math.round((paidAmt / Math.max(1, d.total_amount)) * 100);
            const isOverdue =
              d.status !== "paid" && d.due_date !== null && d.due_date < todayKey;
            const payments = debtPayments.filter((p) => p.debt_id === d.id);

            return (
              <article
                key={d.id}
                className="rounded-[25px] border border-ink-black bg-paper-white p-6 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-[25px] border border-ink-black px-3 py-0.5 font-ui text-[11px] font-medium ${
                          d.direction === "receivable"
                            ? "bg-eclipse-green text-ink-black"
                            : "bg-ink-black text-paper-white"
                        }`}
                      >
                        {d.direction === "receivable" ? "Piutang" : "Utang Saya"}
                      </span>
                      {d.origin_transaction_id && (
                        <span className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black px-2.5 py-0.5 font-ui text-[11px]">
                          <Split size={11} strokeWidth={1.5} /> Split Bill
                        </span>
                      )}
                      {isOverdue && (
                        <span className="rounded-[25px] border-2 border-dashed border-ink-black px-2.5 py-0.5 font-ui text-[11px] font-bold">
                          Lewat Jatuh Tempo
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(d)}
                        aria-label={`Edit ${d.counterparty}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
                      >
                        <Pencil size={13} strokeWidth={1.5} />
                      </button>
                      {payments.length === 0 && (
                        <button
                          type="button"
                          onClick={() => setDeletingDebt(d)}
                          aria-label={`Hapus ${d.counterparty}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
                        >
                          <Trash2 size={14} strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-3 font-display text-3xl font-light">
                    {d.counterparty}
                  </h3>
                  <p className="mt-1 font-ui text-3xl font-bold">
                    Sisa {formatMoney(d.remaining_amount)}{" "}
                    <span className="text-base font-normal">
                      dari {formatMoney(d.total_amount)}
                    </span>
                  </p>
                  {d.note && <p className="mt-1 font-ui text-base">{d.note}</p>}

                  <div className="mt-3 h-3.5 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
                    <div
                      className="h-full bg-eclipse-green border-r border-ink-black"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-2 flex justify-between font-ui text-xs opacity-75">
                    <span>Terbayar {pct}%</span>
                    <span>
                      Jatuh tempo: {d.due_date ? formatShortDate(d.due_date) : "-"}
                    </span>
                  </div>

                  {payments.length > 0 && (
                    <ul className="mt-3 border-t border-ink-black/30 pt-2 space-y-1 font-mono-label text-[11px]">
                      {payments.slice(0, 3).map((p) => (
                        <li key={p.id} className="flex justify-between">
                          <span>
                            • {formatShortDate(p.paid_at)} {p.note ? `(${p.note})` : ""}
                          </span>
                          <span>{formatMoney(p.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {d.status === "paid" ? (
                  <div className="inline-flex items-center gap-2 font-ui text-xs font-semibold">
                    <CheckCircle2 size={16} strokeWidth={1.5} /> Lunas Penuh
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPayingDebt(d);
                        setPayAmount(String(d.remaining_amount));
                      }}
                      className="flex-1 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 font-ui text-sm font-semibold cursor-pointer"
                    >
                      Bayar Cicil / Lunasi
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Edit Debt Modal */}
      <FormModal
        open={Boolean(editingDebt)}
        onClose={closeEditModal}
        title="Edit Catatan"
        subtitle={
          editingDebt
            ? editingDebt.direction === "receivable"
              ? "Edit Piutang"
              : "Edit Utang Saya"
            : undefined
        }
        size="md"
        busy={editSaving}
      >
        {editingDebt && (
          <form onSubmit={handleEditDebt} className="space-y-4">
            {editError && (
              <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
                {editError}
              </div>
            )}

            <p className="font-ui text-xs opacity-70">
              Nominal ({formatMoney(editingDebt.total_amount)}) dan riwayat cicilan tetap terkunci demi akurasi saldo.
            </p>

            <div>
              <label
                htmlFor="edit-debt-counterparty"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Pihak / Teman
              </label>
              <input
                id="edit-debt-counterparty"
                type="text"
                required
                autoFocus
                value={editCounterparty}
                onChange={(e) => setEditCounterparty(e.target.value)}
                placeholder="Contoh: Budi"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label
                htmlFor="edit-debt-due"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Jatuh Tempo (Opsional)
              </label>
              <input
                id="edit-debt-due"
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label
                htmlFor="edit-debt-note"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Catatan
              </label>
              <input
                id="edit-debt-note"
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Keterangan singkat"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeEditModal}
                disabled={editSaving}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                {editSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      <ConfirmDeleteModal
        open={Boolean(deletingDebt)}
        onClose={() => setDeletingDebt(null)}
        onConfirm={async () => {
          if (deletingDebt) {
            await removeDebt(deletingDebt.id);
          }
        }}
        title={deletingDebt?.direction === "receivable" ? "Hapus Piutang?" : "Hapus Catatan Utang?"}
        itemName={
          deletingDebt
            ? `${deletingDebt.counterparty} · ${formatMoney(deletingDebt.total_amount)}`
            : undefined
        }
        description="Catatan utang/piutang ini akan dihapus permanen. Pastikan memang belum ada cicilan tercatat."
        confirmLabel="Hapus Catatan"
      />
    </div>
  );
}
