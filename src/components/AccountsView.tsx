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
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
} from "lucide-react";
import { computeAccountTotals } from "@/lib/analytics";
import {
  ACCOUNT_TYPE_LABELS,
  type Account,
  type AccountType,
} from "@/types/finance";
import { FormModal } from "./FormModal";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

function SortableAccountCard({
  account,
  formatMoney,
  onEdit,
  onArchive,
  onRequestDelete,
}: {
  account: Account;
  formatMoney: (n: number) => string;
  onEdit: (account: Account) => void;
  onArchive: (id: string, archived: boolean) => void;
  onRequestDelete: (account: Account) => void;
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
            <span className="font-ui text-xs font-medium opacity-75">
              {ACCOUNT_TYPE_LABELS[account.type]}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {account.is_emergency_fund && (
              <span
                title="Akun Dana Darurat"
                className="inline-flex items-center gap-1 rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-0.5 font-ui text-[11px] font-medium text-ink-black"
              >
                <ShieldCheck size={11} strokeWidth={1.5} /> Darurat
              </span>
            )}
            <button
              type="button"
              onClick={() => onEdit(account)}
              aria-label={`Edit akun ${account.name}`}
              title={`Edit akun ${account.name}`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[25px] border cursor-pointer transition-colors ${
                isCC
                  ? "border-paper-white text-paper-white hover:bg-eclipse-green hover:text-ink-black hover:border-eclipse-green"
                  : "border-ink-black text-ink-black hover:bg-ink-black hover:text-paper-white"
              }`}
            >
              <Pencil size={14} strokeWidth={1.5} />
            </button>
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
            <button
              type="button"
              onClick={() => onRequestDelete(account)}
              aria-label={`Hapus akun ${account.name}`}
              title={`Hapus akun ${account.name}`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[25px] border cursor-pointer transition-colors ${
                isCC
                  ? "border-paper-white text-paper-white hover:bg-paper-white hover:text-ink-black"
                  : "border-ink-black text-ink-black hover:bg-ink-black hover:text-paper-white"
              }`}
            >
              <Trash2 size={14} strokeWidth={1.5} />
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
            <div className="flex justify-between font-ui text-xs opacity-85">
              <span>Utilisasi {utilPct}%</span>
              <span>Sisa {formatMoney(remainingLimit)}</span>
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
            <p className="font-ui text-xs opacity-75">
              Limit {formatMoney(limit)} · Cetak tgl {account.billing_day ?? "-"} · Jatuh tempo tgl{" "}
              {account.due_day ?? "-"}
            </p>
          </div>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-2 pt-3 border-t border-current/25">
        <Link
          href={`/transactions?accountId=${account.id}`}
          className="font-ui text-xs font-semibold underline underline-offset-4"
        >
          Lihat Mutasi
        </Link>
        {isCC && used > 0 && (
          <Link
            href={`/transactions?type=transfer&toAccountId=${account.id}`}
            className="inline-flex items-center gap-1 rounded-[25px] border border-eclipse-green bg-eclipse-green px-3.5 py-1 font-ui text-xs font-semibold text-ink-black"
          >
            Bayar Tagihan <ArrowRight size={12} strokeWidth={1.5} />
          </Link>
        )}
      </div>
    </article>
  );
}

export function AccountsView() {
  const {
    accounts,
    transactions,
    recurringRules,
    formatMoney,
    addAccount,
    editAccount,
    toggleArchiveAccount,
    removeAccount,
    reorderAccounts,
  } = useWorkspace();

  const [showForm, setShowForm] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [editName, setEditName] = useState("");
  const [editCreditLimit, setEditCreditLimit] = useState("");
  const [editBillingDay, setEditBillingDay] = useState("10");
  const [editDueDay, setEditDueDay] = useState("25");
  const [editIsEmergencyFund, setEditIsEmergencyFund] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null);
  const [confirmForceDelete, setConfirmForceDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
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

  const deleteStats = useMemo(() => {
    if (!deletingAccount) return { txCount: 0, ruleCount: 0 };
    const id = deletingAccount.id;
    return {
      txCount: transactions.filter((t) => t.account_id === id || t.to_account_id === id)
        .length,
      ruleCount: recurringRules.filter(
        (r) => r.account_id === id || r.to_account_id === id
      ).length,
    };
  }, [deletingAccount, transactions, recurringRules]);

  const openEditModal = (account: Account) => {
    setEditingAccount(account);
    setEditName(account.name);
    setEditCreditLimit(
      account.credit_limit ? String(Math.round(account.credit_limit)) : ""
    );
    setEditBillingDay(String(account.billing_day ?? 10));
    setEditDueDay(String(account.due_day ?? 25));
    setEditIsEmergencyFund(account.is_emergency_fund);
    setEditError(null);
  };

  const closeEditModal = () => {
    if (editSubmitting) return;
    setEditingAccount(null);
    setEditError(null);
  };

  const handleSaveEditAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingAccount || editSubmitting) return;
    setEditError(null);
    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError("Nama akun wajib diisi.");
      return;
    }

    const isCC = editingAccount.type === "credit_card";
    const limitNum = Number(editCreditLimit.replace(/[^\d]/g, "") || "0");
    if (isCC && limitNum <= 0) {
      setEditError("Limit kartu kredit harus lebih dari Rp 0.");
      return;
    }

    const parsedBilling = Math.min(31, Math.max(1, Number(editBillingDay) || 10));
    const parsedDue = Math.min(31, Math.max(1, Number(editDueDay) || 25));

    setEditSubmitting(true);
    try {
      const res = await editAccount({
        id: editingAccount.id,
        name: cleanName,
        credit_limit: isCC ? limitNum : null,
        billing_day: isCC ? parsedBilling : null,
        due_day: isCC ? parsedDue : null,
        is_emergency_fund: isCC ? false : editIsEmergencyFund,
      });

      if (!res.ok) {
        setEditError(res.error ?? "Gagal memperbarui akun.");
        return;
      }

      setEditingAccount(null);
    } catch {
      setEditError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setEditSubmitting(false);
    }
  };

  const openDeleteModal = (account: Account) => {
    setDeletingAccount(account);
    setConfirmForceDelete(false);
    setDeleteError(null);
  };

  const closeDeleteModal = () => {
    if (deleting) return;
    setDeletingAccount(null);
    setConfirmForceDelete(false);
    setDeleteError(null);
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deletingAccount) return;
    const hasHistory = deleteStats.txCount > 0 || deleteStats.ruleCount > 0;
    if (hasHistory && !confirmForceDelete) return;

    setDeleting(true);
    setDeleteError(null);
    const res = await removeAccount(deletingAccount.id, hasHistory);
    setDeleting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? "Gagal menghapus akun.");
      return;
    }
    setDeletingAccount(null);
    setConfirmForceDelete(false);
  };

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

  const closeCreateModal = () => {
    if (submitting) return;
    setShowForm(false);
    setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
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
    try {
      const res = await addAccount({
        name: cleanName,
        type,
        initial_balance: balNum,
        credit_limit: type === "credit_card" ? limitNum : null,
        billing_day: type === "credit_card" ? Number(billingDay) || 10 : null,
        due_day: type === "credit_card" ? Number(dueDay) || 25 : null,
        is_emergency_fund: type === "credit_card" ? false : isEmergencyFund,
      });

      if (!res.ok) {
        setFormError(res.error ?? "Gagal menambah akun.");
        return;
      }

      setName("");
      setInitialBalance("");
      setCreditLimit("");
      setIsEmergencyFund(false);
      setShowForm(false);
    } catch {
      setFormError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Multi-akun · Seret kartu untuk atur urutan
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Dompet, E-Wallet &amp; Kartu Kredit
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowForm(true);
          }}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          <Plus size={15} strokeWidth={1.75} />
          Tambah Akun
        </button>
      </div>

      {/* Compact Summary Strip (2+1 on mobile, 3-col on sm+) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-80">
            Saldo Likuid Total
          </p>
          <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.liquidBalance)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
          <p className="font-ui text-xs font-medium opacity-70">
            Dana Darurat
          </p>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.emergencyFundBalance)}
          </p>
        </div>
        <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
          <div className="flex items-center justify-between gap-1">
            <p className="font-ui text-xs font-medium opacity-75 truncate">
              Tagihan CC
            </p>
            <CreditCard size={14} strokeWidth={1.25} className="shrink-0" />
          </div>
          <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
            {formatMoney(totals.creditCardDebt)}
          </p>
        </div>
      </section>

      {/* Add Account Modal */}
      <FormModal
        open={showForm}
        onClose={closeCreateModal}
        title="Tambah Akun Baru"
        subtitle="Bank, e-wallet, tunai, tabungan, atau kartu kredit."
        size="lg"
        busy={submitting}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3.5 font-ui text-sm font-bold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="acc-name"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Akun
              </label>
              <input
                id="acc-name"
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: ShopeePay / CC BRI"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            <div>
              <label
                htmlFor="acc-type"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Tipe Akun
              </label>
              <select
                id="acc-type"
                value={type}
                onChange={(e) => setType(e.target.value as AccountType)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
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
                className="block font-ui text-xs font-medium opacity-75"
              >
                {type === "credit_card" ? "Tagihan Awal (IDR)" : "Saldo Awal (IDR)"}
              </label>
              <RupiahInput
                id="acc-bal"
                allowZero
                value={initialBalance}
                onValueChange={setInitialBalance}
                placeholder="0"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>
          </div>

          {type === "credit_card" ? (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="cc-limit"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Limit Kartu Kredit (IDR)
                </label>
                <RupiahInput
                  id="cc-limit"
                  required
                  value={creditLimit}
                  onValueChange={setCreditLimit}
                  placeholder="Contoh: 10.000.000"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cc-billing"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    Tanggal Cetak (1–31)
                  </label>
                  <input
                    id="cc-billing"
                    type="number"
                    min={1}
                    max={31}
                    value={billingDay}
                    onChange={(e) => setBillingDay(e.target.value)}
                    className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cc-due"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    Jatuh Tempo (1–31)
                  </label>
                  <input
                    id="cc-due"
                    type="number"
                    min={1}
                    max={31}
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                  />
                </div>
              </div>
            </div>
          ) : (
            <label className="flex items-start gap-2.5 rounded-[20px] border border-ink-black p-3.5 font-ui text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isEmergencyFund}
                onChange={(e) => setIsEmergencyFund(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-ink-black"
              />
              <span>
                Tandai akun ini sebagai bagian dari <strong>Dana Darurat</strong>
              </span>
            </label>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closeCreateModal}
              disabled={submitting}
              className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Menyimpan..." : "Simpan Akun"}
            </button>
          </div>
        </form>
      </FormModal>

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
                  onEdit={openEditModal}
                  onArchive={(id, arch) => void toggleArchiveAccount(id, arch)}
                  onRequestDelete={openDeleteModal}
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
            className="font-ui text-xs font-semibold underline underline-offset-4 cursor-pointer"
          >
            {showArchived ? "Sembunyikan" : "Tampilkan"} akun diarsipkan (
            {archivedAccounts.length})
          </button>

          {showArchived && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {archivedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="rounded-[25px] border border-dashed border-ink-black p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-ui text-lg sm:text-xl font-bold truncate">{acc.name}</p>
                    <p className="font-mono-label text-xs">
                      {formatMoney(acc.balance)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleArchiveAccount(acc.id, false)}
                      className="rounded-[25px] border border-ink-black px-4 py-1.5 font-ui text-xs font-medium hover:bg-eclipse-green cursor-pointer"
                    >
                      Aktifkan
                    </button>
                    <button
                      type="button"
                      onClick={() => openDeleteModal(acc)}
                      aria-label={`Hapus akun ${acc.name}`}
                      title={`Hapus akun ${acc.name}`}
                      className="compact-chip-btn inline-flex h-9 w-9 items-center justify-center rounded-[25px] border border-ink-black text-ink-black hover:bg-ink-black hover:text-paper-white transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Edit Account Modal */}
      <FormModal
        open={Boolean(editingAccount)}
        onClose={closeEditModal}
        title="Edit Akun"
        subtitle={editingAccount ? ACCOUNT_TYPE_LABELS[editingAccount.type] : undefined}
        size="md"
        busy={editSubmitting}
      >
        {editingAccount && (
          <form onSubmit={handleSaveEditAccount} className="space-y-4">
            <div className="rounded-[20px] border border-ink-black/30 bg-paper-white px-4 py-3">
              <p className="font-ui text-xs opacity-65">
                {editingAccount.type === "credit_card"
                  ? "Tagihan saat ini (hanya berubah lewat transaksi)"
                  : "Saldo saat ini (hanya berubah lewat transaksi)"}
              </p>
              <p className="mt-0.5 font-ui text-lg font-bold">
                {formatMoney(editingAccount.balance)}
              </p>
            </div>

            {editError && (
              <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
                {editError}
              </div>
            )}

            <div>
              <label
                htmlFor="edit-acc-name"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Akun
              </label>
              <input
                id="edit-acc-name"
                type="text"
                required
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Contoh: BCA Utama"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
              />
            </div>

            {editingAccount.type === "credit_card" ? (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="edit-cc-limit"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    Limit Kartu Kredit (IDR)
                  </label>
                  <RupiahInput
                    id="edit-cc-limit"
                    required
                    value={editCreditLimit}
                    onValueChange={setEditCreditLimit}
                    placeholder="Contoh: 10.000.000"
                    className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold focus:outline-none focus:ring-2 focus:ring-ink-black"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="edit-cc-billing"
                      className="block font-ui text-xs font-medium opacity-75"
                    >
                      Tanggal Cetak (1–31)
                    </label>
                    <input
                      id="edit-cc-billing"
                      type="number"
                      min={1}
                      max={31}
                      required
                      value={editBillingDay}
                      onChange={(e) => setEditBillingDay(e.target.value)}
                      className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-cc-due"
                      className="block font-ui text-xs font-medium opacity-75"
                    >
                      Jatuh Tempo (1–31)
                    </label>
                    <input
                      id="edit-cc-due"
                      type="number"
                      min={1}
                      max={31}
                      required
                      value={editDueDay}
                      onChange={(e) => setEditDueDay(e.target.value)}
                      className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base focus:outline-none focus:ring-2 focus:ring-ink-black"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <label className="flex items-start gap-2.5 rounded-[20px] border border-ink-black p-3.5 font-ui text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={editIsEmergencyFund}
                  onChange={(e) => setEditIsEmergencyFund(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-ink-black"
                />
                <span>
                  Tandai akun ini sebagai bagian dari <strong>Dana Darurat</strong>
                </span>
              </label>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeEditModal}
                disabled={editSubmitting}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={editSubmitting}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                {editSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      {/* Delete Account Confirmation Modal */}
      <FormModal
        open={Boolean(deletingAccount)}
        onClose={closeDeleteModal}
        title={deletingAccount?.name ?? "Hapus Akun"}
        subtitle="Hapus akun keuangan"
        size="md"
        busy={deleting}
      >
        {deletingAccount && (
          <div className="space-y-4">
            <div className="rounded-[20px] border border-ink-black p-4 space-y-1">
              <p className="font-ui text-xs font-medium opacity-70">
                {ACCOUNT_TYPE_LABELS[deletingAccount.type]}
              </p>
              <p className="font-ui text-xl font-bold">
                Saldo: {formatMoney(deletingAccount.balance)}
              </p>
            </div>

            {deleteStats.txCount > 0 || deleteStats.ruleCount > 0 ? (
              <div className="space-y-3">
                <div className="rounded-[20px] border border-ink-black bg-eclipse-green/35 p-4 space-y-1.5">
                  <p className="font-ui text-sm font-bold">
                    Akun ini masih memiliki riwayat:
                  </p>
                  <p className="font-ui text-sm">
                    • {deleteStats.txCount} transaksi terkait
                    <br />• {deleteStats.ruleCount} aturan transaksi rutin
                  </p>
                  <p className="font-ui text-xs opacity-85 pt-1">
                    Disarankan <strong>Arsipkan saja</strong> agar histori laporan tetap utuh.
                    Jika dihapus permanen, seluruh transaksi & aturan rutin terkait ikut dihapus
                    (saldo transfer di akun lawan otomatis dikembalikan).
                  </p>
                </div>

                <label className="flex items-start gap-2.5 rounded-[20px] border border-ink-black p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmForceDelete}
                    onChange={(e) => setConfirmForceDelete(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span className="font-ui text-xs leading-relaxed">
                    Saya paham dan ingin menghapus permanen akun{" "}
                    <strong>{deletingAccount.name}</strong> beserta seluruh riwayat terkaitnya.
                  </span>
                </label>
              </div>
            ) : (
              <p className="font-ui text-sm leading-relaxed">
                Akun ini belum memiliki transaksi maupun aturan rutin. Yakin ingin menghapus{" "}
                <strong>{deletingAccount.name}</strong> secara permanen?
              </p>
            )}

            {deleteError && (
              <p className="rounded-[18px] border border-ink-black bg-ink-black px-3.5 py-2 font-ui text-xs text-paper-white">
                {deleteError}
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-1">
              <button
                type="button"
                autoFocus
                onClick={closeDeleteModal}
                disabled={deleting}
                className="rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 sm:py-2 font-ui text-xs font-medium cursor-pointer"
              >
                Batal
              </button>
              {!deletingAccount.is_archived &&
                (deleteStats.txCount > 0 || deleteStats.ruleCount > 0) && (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => {
                      const id = deletingAccount.id;
                      closeDeleteModal();
                      void toggleArchiveAccount(id, true);
                    }}
                    className="rounded-[25px] border border-ink-black bg-eclipse-green px-4 py-2.5 sm:py-2 font-ui text-xs font-semibold text-ink-black cursor-pointer"
                  >
                    Arsipkan Saja
                  </button>
                )}
              <button
                type="button"
                disabled={
                  deleting ||
                  ((deleteStats.txCount > 0 || deleteStats.ruleCount > 0) &&
                    !confirmForceDelete)
                }
                onClick={() => void handleConfirmDeleteAccount()}
                className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-ink-black px-4 py-2.5 sm:py-2 font-ui text-xs font-semibold text-paper-white hover:bg-eclipse-green hover:text-ink-black disabled:opacity-40 transition-colors cursor-pointer"
              >
                <Trash2 size={13} strokeWidth={1.5} aria-hidden="true" />
                {deleting ? "Menghapus..." : "Hapus Permanen"}
              </button>
            </div>
          </div>
        )}
      </FormModal>
    </div>
  );
}
