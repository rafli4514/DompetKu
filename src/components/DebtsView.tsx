"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  HandCoins,
  Plus,
  Split,
  Trash2,
} from "lucide-react";
import { computeAccountTotals } from "@/lib/analytics";
import { formatShortDate } from "@/lib/format";
import type { Debt, DebtDirection } from "@/types/finance";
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

  // Pay debt modal state
  const [payingDebt, setPayingDebt] = useState<Debt | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payAccount, setPayAccount] = useState(activeAccounts[0]?.id ?? "");
  const [payCreateTx, setPayCreateTx] = useState(true);
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState<string | null>(null);

  const filteredDebts = useMemo(() => {
    return debts.filter((d) => {
      if (tab === "paid") return d.status === "paid";
      if (d.status === "paid") return false;
      if (tab === "receivable") return d.direction === "receivable";
      if (tab === "debt") return d.direction === "debt";
      return true;
    });
  }, [debts, tab]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const num = Math.round(Number(amount.replace(/[^\d]/g, "")));
    if (!counterparty.trim() || num <= 0) {
      setFormError("Isi nama pihak dan nominal lebih dari Rp 0.");
      return;
    }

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
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    setPayError(null);
    const num = Math.round(Number(payAmount.replace(/[^\d]/g, "")));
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
  };

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            CICILAN, PINJAMAN &amp; PIUTANG SPLIT BILL
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Utang &amp; Piutang
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] cursor-pointer"
        >
          <Plus size={15} strokeWidth={1.75} />
          {showForm ? "TUTUP FORM" : "CATAT UTANG / PIUTANG"}
        </button>
      </div>

      {/* Compact KPI Strip (2+1 on mobile) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            PIUTANG AKTIF
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.activeReceivableTotal)}
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            UTANG SAYA
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.activeDebtTotal)}
          </p>
        </div>

        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            POSISI BERSIH
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {totals.activeReceivableTotal - totals.activeDebtTotal >= 0 ? "+" : ""}
            {formatMoney(totals.activeReceivableTotal - totals.activeDebtTotal)}
          </p>
        </div>
      </section>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-[25px] border-2 border-ink-black bg-paper-white p-6 sm:p-8 space-y-4"
        >
          <p className="font-mono-label text-xs uppercase tracking-[0.2em]">
            CATAT PINJAMAN ATAU PIUTANG BARU
          </p>
          {formError && (
            <div className="rounded-[25px] border-2 border-dashed border-ink-black p-3 font-ui text-base font-bold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 max-w-md">
            <button
              type="button"
              onClick={() => setDirection("receivable")}
              className={`rounded-[25px] border border-ink-black py-2 font-mono-label text-xs uppercase cursor-pointer ${
                direction === "receivable" ? "bg-eclipse-green" : "bg-paper-white"
              }`}
            >
              PIUTANG (ORANG PINJAM)
            </button>
            <button
              type="button"
              onClick={() => setDirection("debt")}
              className={`rounded-[25px] border border-ink-black py-2 font-mono-label text-xs uppercase cursor-pointer ${
                direction === "debt" ? "bg-ink-black text-paper-white" : "bg-paper-white"
              }`}
            >
              UTANG SAYA
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block font-mono-label text-xs uppercase">
                NAMA PIHAK / TEMAN
              </label>
              <input
                type="text"
                required
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder="Contoh: Budi"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label className="block font-mono-label text-xs uppercase">
                NOMINAL (IDR)
              </label>
              <RupiahInput
                required
                value={amount}
                onValueChange={setAmount}
                placeholder="500.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold"
              />
            </div>
            <div>
              <label className="block font-mono-label text-xs uppercase">
                JATUH TEMPO (OPSIONAL)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block font-mono-label text-xs uppercase">
                TANGGAL MULAI
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label className="block font-mono-label text-xs uppercase">
                MUTASI KE AKUN KAS (OPSIONAL)
              </label>
              <select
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
              <label className="block font-mono-label text-xs uppercase">
                CATATAN
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Keterangan singkat"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
          </div>

          <button
            type="submit"
            className="rounded-[25px] border border-ink-black bg-eclipse-green px-7 py-2.5 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
          >
            SIMPAN DATA
          </button>
        </form>
      )}

      {/* Payment Form */}
      {payingDebt && (
        <form
          onSubmit={handlePay}
          className="rounded-[25px] border-2 border-ink-black bg-eclipse-green p-6 space-y-4"
        >
          <p className="font-mono-label text-xs uppercase tracking-[0.18em]">
            CATAT PEMBAYARAN / CICILAN — {payingDebt.counterparty} (SISA{" "}
            {formatMoney(payingDebt.remaining_amount)})
          </p>
          {payError && (
            <p className="font-ui text-base font-bold">{payError}</p>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4 items-end">
            <div>
              <label className="block font-mono-label text-xs uppercase">
                NOMINAL BAYAR (IDR)
              </label>
              <RupiahInput
                required
                value={payAmount}
                onValueChange={setPayAmount}
                placeholder="100.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg font-bold"
              />
            </div>
            <div>
              <label className="block font-mono-label text-xs uppercase">
                AKUN PENERIMA / PEMBAYAR
              </label>
              <select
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
              <label className="block font-mono-label text-xs uppercase">
                CATATAN CICILAN
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Transfer BCA / Tunai"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-[25px] border border-ink-black bg-ink-black text-paper-white py-2.5 font-ui text-base uppercase cursor-pointer"
              >
                SIMPAN
              </button>
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base uppercase cursor-pointer"
              >
                BATAL
              </button>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 font-ui text-base cursor-pointer">
            <input
              type="checkbox"
              checked={payCreateTx}
              onChange={(e) => setPayCreateTx(e.target.checked)}
              className="h-4 w-4 accent-ink-black"
            />
            Otomatis sesuaikan saldo akun yang dipilih (tanpa mendistorsi grafik pengeluaran bulanan)
          </label>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: "AKTIF SEMUA" },
            { id: "receivable", label: "PIUTANG" },
            { id: "debt", label: "UTANG SAYA" },
            { id: "paid", label: "SUDAH LUNAS" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-[25px] border border-ink-black px-5 py-2 font-mono-label text-xs uppercase cursor-pointer ${
              tab === t.id ? "bg-eclipse-green" : "bg-paper-white hover:bg-eclipse-green/40"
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
                        className={`rounded-[25px] border border-ink-black px-3 py-0.5 font-mono-label text-[10px] uppercase ${
                          d.direction === "receivable"
                            ? "bg-eclipse-green text-ink-black"
                            : "bg-ink-black text-paper-white"
                        }`}
                      >
                        {d.direction === "receivable" ? "PIUTANG" : "UTANG SAYA"}
                      </span>
                      {d.origin_transaction_id && (
                        <span className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black px-2.5 py-0.5 font-mono-label text-[10px] uppercase">
                          <Split size={11} strokeWidth={1.5} /> SPLIT BILL
                        </span>
                      )}
                      {isOverdue && (
                        <span className="rounded-[25px] border-2 border-dashed border-ink-black px-2.5 py-0.5 font-mono-label text-[10px] uppercase font-bold">
                          LEWAT JATUH TEMPO
                        </span>
                      )}
                    </div>

                    {payments.length === 0 && (
                      <button
                        type="button"
                        onClick={() => void removeDebt(d.id)}
                        aria-label={`Hapus ${d.counterparty}`}
                        className="hover:bg-eclipse-green rounded-full p-1 cursor-pointer"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    )}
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

                  <div className="mt-2 flex justify-between font-mono-label text-[10px] uppercase">
                    <span>TERBAYAR {pct}%</span>
                    <span>
                      JATUH TEMPO: {d.due_date ? formatShortDate(d.due_date) : "-"}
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
                  <div className="inline-flex items-center gap-2 font-mono-label text-xs uppercase">
                    <CheckCircle2 size={16} strokeWidth={1.5} /> LUNAS PENUH
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPayingDebt(d);
                        setPayAmount(String(d.remaining_amount));
                      }}
                      className="flex-1 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
                    >
                      BAYAR CICIL / LUNASI
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
