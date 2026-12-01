"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  CreditCard,
  GripVertical,
  Plus,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { computeAccountTotals } from "@/lib/analytics";
import {
  ACCOUNT_TYPE_LABELS,
  type Account,
  type AccountType,
} from "@/types/finance";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

function SortableAccountCard({
  account,
  formatMoney,
  onArchive,
}: {
  account: Account;
  formatMoney: (n: number) => string;
  onArchive: (id: string, archived: boolean) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: account.id });

  const isCC = account.type === "credit_card";
  const used = isCC ? Math.max(0, account.balance) : 0;
  const limit = account.credit_limit ?? 0;
  const remainingLimit = isCC ? Math.max(0, limit - used) : 0;
  const utilPct = isCC && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <article
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 30 : undefined,
      }}
      className={`rounded-[25px] border border-ink-black p-6 flex flex-col justify-between ${
        isCC
          ? "bg-ink-black text-paper-white"
          : account.is_emergency_fund
            ? "bg-eclipse-green text-ink-black"
            : "bg-paper-white text-ink-black"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`Geser urutan akun ${account.name}`}
              className="cursor-grab active:cursor-grabbing opacity-70 hover:opacity-100"
            >
              <GripVertical size={16} strokeWidth={1.5} />
            </button>
            <span className="font-mono-label text-[11px] uppercase tracking-[0.16em]">
              {ACCOUNT_TYPE_LABELS[account.type]}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {account.is_emergency_fund && (
              <span
                title="Akun Dana Darurat"
                className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-0.5 font-mono-label text-[10px] uppercase text-ink-black"
              >
                <ShieldCheck size={11} strokeWidth={1.5} /> DARURAT
              </span>
            )}
            <button
              type="button"
              onClick={() => onArchive(account.id, !account.is_archived)}
              aria-label={
                account.is_archived ? `Aktifkan ${account.name}` : `Arsipkan ${account.name}`
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[25px] border cursor-pointer ${
                isCC
                  ? "border-paper-white text-paper-white hover:bg-eclipse-green hover:text-ink-black hover:border-eclipse-green"
                  : "border-ink-black text-ink-black hover:bg-ink-black hover:text-paper-white"
              }`}
            >
              {account.is_archived ? (
                <ArchiveRestore size={14} strokeWidth={1.5} />
              ) : (
                <Archive size={14} strokeWidth={1.5} />
              )}
            </button>
          </div>
        </div>

        <h3 className="mt-4 font-display text-3xl font-light leading-tight">
          {account.name}
        </h3>

        <p className="mt-2 font-ui text-3xl font-bold leading-none">
          {formatMoney(account.balance)}
        </p>

        {isCC && limit > 0 && (
          <div className="mt-5 space-y-2 border-t border-paper-white/40 pt-4">
            <div className="flex justify-between font-mono-label text-[10px] uppercase tracking-[0.14em]">
              <span>UTILISASI {utilPct}%</span>
              <span>SISA {formatMoney(remainingLimit)}</span>
            </div>
            <div className="relative h-3 w-full overflow-hidden rounded-[25px] border border-paper-white bg-ink-black">
              <div
                className="h-full bg-eclipse-green"
                style={{ width: `${utilPct}%` }}
              />
              {/* 30% Safe Zone Marker */}
              <span
                aria-hidden="true"
                className="absolute top-0 bottom-0 left-[30%] w-0.5 bg-paper-white"
              />
            </div>
            <p className="font-mono-label text-[10px] uppercase tracking-[0.12em]">
              LIMIT {formatMoney(limit)} · CETAK TGL {account.billing_day ?? "-"} · JATUH TEMPO TGL{" "}
              {account.due_day ?? "-"}
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-2 pt-3 border-t border-current/25">
        <Link
          href={`/transactions?accountId=${account.id}`}
          className="font-mono-label text-[11px] uppercase tracking-[0.14em] underline underline-offset-4"
        >
          LIHAT MUTASI
        </Link>
        {isCC && used > 0 && (
          <Link
            href={`/transactions?type=transfer&toAccountId=${account.id}`}
            className="inline-flex items-center gap-1 rounded-[25px] border border-eclipse-green bg-eclipse-green px-3.5 py-1 font-ui text-xs font-medium uppercase tracking-[0.1em] text-ink-black"
          >
            BAYAR TAGIHAN <ArrowRight size={12} strokeWidth={1.5} />
          </Link>
        )}
      </div>
    </article>
  );
}

export function AccountsView() {
  const {
    accounts,
    formatMoney,
    addAccount,
    toggleArchiveAccount,
    reorderAccounts,
  } = useWorkspace();

  const [showForm, setShowForm] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("ewallet");
  const [initialBalance, setInitialBalance] = useState("");
  const [creditLimit, setCreditLimit] = useState("");
  const [billingDay, setBillingDay] = useState("10");
  const [dueDay, setDueDay] = useState("25");
  const [isEmergencyFund, setIsEmergencyFund] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const totals = useMemo(() => computeAccountTotals(accounts), [accounts]);
  const activeAccounts = useMemo(
    () =>
      [...accounts]
        .filter((a) => !a.is_archived)
        .sort((a, b) => a.sort_order - b.sort_order),
    [accounts]
  );
  const archivedAccounts = useMemo(
    () => accounts.filter((a) => a.is_archived),
    [accounts]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = activeAccounts.map((a) => a.id);
    const oldIdx = ids.indexOf(String(active.id));
    const newIdx = ids.indexOf(String(over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    const nextIds = arrayMove(ids, oldIdx, newIdx);
    void reorderAccounts(nextIds);
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = name.trim();
    if (!cleanName) return;

    const balNum = Number(initialBalance.replace(/[^\d]/g, "") || "0");
    const limitNum = Number(creditLimit.replace(/[^\d]/g, "") || "0");
    if (type === "credit_card" && limitNum <= 0) {
      setFormError("Limit kartu kredit harus lebih dari Rp 0.");
      return;
    }

    setSubmitting(true);
    const res = await addAccount({
      name: cleanName,
      type,
      initial_balance: balNum,
      credit_limit: type === "credit_card" ? limitNum : null,
      billing_day: type === "credit_card" ? Number(billingDay) || 10 : null,
      due_day: type === "credit_card" ? Number(dueDay) || 25 : null,
      is_emergency_fund: type === "credit_card" ? false : isEmergencyFund,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error ?? "Gagal menambah akun.");
      return;
    }

    setName("");
    setInitialBalance("");
    setCreditLimit("");
    setIsEmergencyFund(false);
    setShowForm(false);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            MULTI-AKUN · SERET KARTU UNTUK ATUR URUTAN
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Dompet, E-Wallet &amp; Kartu Kredit
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          <Plus size={15} strokeWidth={1.75} />
          {showForm ? "TUTUP FORM" : "TAMBAH AKUN"}
        </button>
      </div>

      {/* Compact Summary Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            SALDO LIKUID TOTAL
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.liquidBalance)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
            DANA DARURAT
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.emergencyFundBalance)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <div className="flex items-center justify-between gap-1">
            <p className="font-mono-label text-[10px] uppercase tracking-[0.14em] truncate">
              TAGIHAN CC
            </p>
            <CreditCard size={14} strokeWidth={1.25} className="shrink-0" />
          </div>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.creditCardDebt)}
          </p>
        </div>
      </section>

      {/* Add Account Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-[25px] border-2 border-ink-black bg-paper-white p-6 sm:p-8 space-y-5"
        >
          <p className="font-mono-label text-xs uppercase tracking-[0.2em]">
            AKUN BARU (BANK / E-WALLET / KARTU KREDIT / TABUNGAN)
          </p>

          {formError && (
            <div className="rounded-[25px] border-2 border-dashed border-ink-black p-4 font-ui text-base font-bold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label
                htmlFor="acc-name"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                NAMA AKUN
              </label>
              <input
                id="acc-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: ShopeePay / CC BRI"
                className="mt-2 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            <div>
              <label
                htmlFor="acc-type"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                TIPE AKUN
              </label>
              <select
                id="acc-type"
                value={type}
                onChange={(e) => setType(e.target.value as AccountType)}
                className="mt-2 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
              >
                <option value="ewallet">E-Wallet (GoPay, OVO, Dana, dll.)</option>
                <option value="bank">Rekening Bank</option>
                <option value="cash">Tunai</option>
                <option value="savings">Tabungan / Dana Darurat</option>
                <option value="credit_card">Kartu Kredit</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="acc-bal"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                {type === "credit_card" ? "TAGIHAN AWAL (IDR)" : "SALDO AWAL (IDR)"}
              </label>
              <RupiahInput
                id="acc-bal"
                allowZero
                value={initialBalance}
                onValueChange={setInitialBalance}
                placeholder="0"
                className="mt-2 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>
          </div>

          {type === "credit_card" ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="cc-limit"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  LIMIT KARTU KREDIT (IDR)
                </label>
                <RupiahInput
                  id="cc-limit"
                  required
                  value={creditLimit}
                  onValueChange={setCreditLimit}
                  placeholder="Contoh: 10.000.000"
                  className="mt-2 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
              <div>
                <label
                  htmlFor="cc-billing"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  TANGGAL CETAK TAGIHAN (1–31)
                </label>
                <input
                  id="cc-billing"
                  type="number"
                  min={1}
                  max={31}
                  value={billingDay}
                  onChange={(e) => setBillingDay(e.target.value)}
                  className="mt-2 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
              <div>
                <label
                  htmlFor="cc-due"
                  className="block font-mono-label text-xs uppercase tracking-[0.16em]"
                >
                  TANGGAL JATUH TEMPO (1–31)
                </label>
                <input
                  id="cc-due"
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className="mt-2 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
            </div>
          ) : (
            <label className="inline-flex items-center gap-3 font-ui text-lg cursor-pointer">
              <input
                type="checkbox"
                checked={isEmergencyFund}
                onChange={(e) => setIsEmergencyFund(e.target.checked)}
                className="h-5 w-5 accent-ink-black"
              />
              Tandai akun ini sebagai bagian dari <strong>Dana Darurat</strong>
            </label>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-[25px] border border-ink-black bg-paper-white px-6 py-2.5 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
            >
              BATAL
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-[25px] border border-ink-black bg-eclipse-green px-7 py-2.5 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
            >
              {submitting ? "MENYIMPAN..." : "SIMPAN AKUN"}
            </button>
          </div>
        </form>
      )}

      {/* Draggable Active Accounts Grid */}
      {activeAccounts.length === 0 ? (
        <div className="rounded-[25px] border border-ink-black p-12 text-center">
          <Wallet size={28} strokeWidth={1.25} className="mx-auto" />
          <p className="mt-4 font-display text-3xl font-light">
            Belum ada akun aktif.
          </p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={activeAccounts.map((a) => a.id)}
            strategy={rectSortingStrategy}
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {activeAccounts.map((acc) => (
                <SortableAccountCard
                  key={acc.id}
                  account={acc}
                  formatMoney={formatMoney}
                  onArchive={(id, arch) => void toggleArchiveAccount(id, arch)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Archived Accounts Toggle */}
      {archivedAccounts.length > 0 && (
        <section className="pt-4 border-t border-ink-black">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className="font-mono-label text-xs uppercase tracking-[0.18em] underline underline-offset-4 cursor-pointer"
          >
            {showArchived ? "SEMBUNYIKAN" : "TAMPILKAN"} AKUN DIARSIPKAN (
            {archivedAccounts.length})
          </button>

          {showArchived && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {archivedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-[25px] border border-dashed border-ink-black p-5 flex items-center justify-between"
                >
                  <div>
                    <p className="font-ui text-xl font-bold">{acc.name}</p>
                    <p className="font-mono-label text-xs">
                      {formatMoney(acc.balance)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleArchiveAccount(acc.id, false)}
                    className="rounded-[25px] border border-ink-black px-4 py-1.5 font-mono-label text-[11px] uppercase hover:bg-eclipse-green cursor-pointer"
                  >
                    AKTIFKAN
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
