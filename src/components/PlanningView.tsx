"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDroppable,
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
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Check,
  GripVertical,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import {
  computeAccountTotals,
  computeMonthlyAnalytics,
  toLocalDateKey,
} from "@/lib/analytics";
import {
  PRIORITY_LABELS,
  type Goal,
  type WishlistItem,
  type WishlistPriority,
} from "@/types/finance";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

type PlanningTab = "emergency" | "goals" | "wishlist";

function SortableGoalCard({
  goal,
  formatMoney,
  onOpenDeposit,
  onDelete,
}: {
  goal: Goal;
  formatMoney: (n: number) => string;
  onOpenDeposit: (goal: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: goal.id });

  const pct = Math.min(
    100,
    Math.round((goal.current_amount / Math.max(1, goal.target_amount)) * 100)
  );
  const remaining = Math.max(0, goal.target_amount - goal.current_amount);

  const monthlyRequired = useMemo(() => {
    if (!goal.deadline || remaining <= 0) return null;
    const now = new Date();
    const end = new Date(`${goal.deadline}T00:00:00`);
    const months = Math.max(
      1,
      (end.getFullYear() - now.getFullYear()) * 12 +
        (end.getMonth() - now.getMonth())
    );
    return Math.ceil(remaining / months);
  }, [goal.deadline, remaining]);

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`rounded-[25px] border border-ink-black p-6 flex flex-col justify-between ${
        goal.status === "completed" ? "bg-eclipse-green" : "bg-paper-white"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Geser urutan goal ${goal.title}`}
            className="inline-flex items-center gap-1.5 font-mono-label text-[11px] uppercase tracking-[0.14em] cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={15} strokeWidth={1.5} />
            {goal.status === "completed" ? "TERCAPAI ✓" : `PROGRES ${pct}%`}
          </button>

          <button
            type="button"
            onClick={() => onDelete(goal.id)}
            aria-label={`Hapus goal ${goal.title}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
          >
            <Trash2 size={14} strokeWidth={1.5} />
          </button>
        </div>

        <h3 className="mt-3 font-display text-3xl font-light leading-tight">
          {goal.title}
        </h3>

        <p className="mt-2 font-ui text-2xl font-bold">
          {formatMoney(goal.current_amount)}{" "}
          <span className="font-normal text-base">
            / {formatMoney(goal.target_amount)}
          </span>
        </p>

        <div className="mt-4 h-4 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
          <div
            className="h-full bg-eclipse-green border-r border-ink-black"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-3 flex flex-wrap justify-between gap-2 font-mono-label text-[10px] uppercase tracking-[0.12em]">
          <span>DEADLINE: {goal.deadline ?? "FLEKSIBEL"}</span>
          {monthlyRequired !== null && (
            <span>NABUNG ~{formatMoney(monthlyRequired)}/BLN</span>
          )}
        </div>
      </div>

      {goal.status !== "completed" && (
        <button
          type="button"
          onClick={() => onOpenDeposit(goal)}
          className="mt-5 w-full rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 font-ui text-base font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          + SETOR DANA
        </button>
      )}
    </article>
  );
}

function KanbanWishlistCard({
  item,
  monthlySurplus,
  formatMoney,
  onConvertToGoal,
  onMarkPurchased,
  onDelete,
}: {
  item: WishlistItem;
  monthlySurplus: number;
  formatMoney: (n: number) => string;
  onConvertToGoal: (id: string) => void;
  onMarkPurchased: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: item.id });

  const monthsToAfford =
    monthlySurplus > 0
      ? Math.max(1, Math.ceil(item.estimated_price / monthlySurplus))
      : null;

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="rounded-[25px] border border-ink-black bg-paper-white p-5 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Geser kartu wishlist ${item.title}`}
          className="inline-flex items-center gap-1 font-mono-label text-[10px] uppercase tracking-[0.14em] cursor-grab active:cursor-grabbing"
        >
          <GripVertical size={14} strokeWidth={1.5} /> SERET
        </button>
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          aria-label={`Hapus ${item.title}`}
          className="hover:bg-eclipse-green rounded-full p-1 cursor-pointer"
        >
          <Trash2 size={13} strokeWidth={1.5} />
        </button>
      </div>

      <div>
        <h4 className="font-ui text-xl font-bold leading-snug">{item.title}</h4>
        <p className="mt-1 font-ui text-2xl font-bold">
          {formatMoney(item.estimated_price)}
        </p>
        {item.notes && (
          <p className="mt-1 font-ui text-sm">{item.notes}</p>
        )}
        <p className="mt-2 font-mono-label text-[10px] uppercase tracking-[0.12em]">
          {monthsToAfford
            ? `ESTIMASI SIAP BELI ~${monthsToAfford} BULAN DARI SURPLUS`
            : "BUTUH SURPLUS BULANAN POSITIF"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-ink-black">
        <button
          type="button"
          onClick={() => onConvertToGoal(item.id)}
          className="rounded-[25px] border border-ink-black bg-paper-white py-1.5 font-mono-label text-[10px] uppercase hover:bg-eclipse-green cursor-pointer"
        >
          JADIKAN GOAL
        </button>
        <button
          type="button"
          onClick={() => onMarkPurchased(item.id)}
          className="rounded-[25px] border border-ink-black bg-eclipse-green py-1.5 font-mono-label text-[10px] uppercase text-ink-black cursor-pointer"
        >
          SUDAH DIBELI
        </button>
      </div>
    </div>
  );
}

function WishlistDropColumn({
  priority,
  items,
  monthlySurplus,
  formatMoney,
  onConvertToGoal,
  onMarkPurchased,
  onDelete,
}: {
  priority: WishlistPriority;
  items: WishlistItem[];
  monthlySurplus: number;
  formatMoney: (n: number) => string;
  onConvertToGoal: (id: string) => void;
  onMarkPurchased: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${priority}` });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-[25px] border border-ink-black p-4 min-h-[340px] flex flex-col transition-colors ${
        isOver
          ? "bg-eclipse-green/60"
          : priority === "high"
            ? "bg-eclipse-green/25"
            : "bg-paper-white"
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-ink-black">
        <span className="font-mono-label text-xs uppercase tracking-[0.16em] font-bold">
          {PRIORITY_LABELS[priority]}
        </span>
        <span className="rounded-[25px] border border-ink-black bg-paper-white px-2.5 py-0.5 font-mono-label text-[10px]">
          {items.length}
        </span>
      </div>

      <SortableContext
        items={items.map((w) => w.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="mt-4 space-y-3 flex-1">
          {items.length === 0 ? (
            <p className="py-12 text-center font-mono-label text-[11px] uppercase tracking-[0.14em] opacity-60">
              TARIK WISHLIST KE KOLOM INI
            </p>
          ) : (
            items.map((item) => (
              <KanbanWishlistCard
                key={item.id}
                item={item}
                monthlySurplus={monthlySurplus}
                formatMoney={formatMoney}
                onConvertToGoal={onConvertToGoal}
                onMarkPurchased={onMarkPurchased}
                onDelete={onDelete}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

export function PlanningView() {
  const {
    profile,
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    wishlist,
    investments,
    debts,
    formatMoney,
    saveProfile,
    addGoal,
    contributeGoal,
    removeGoal,
    reorderGoals,
    addWishlistItem,
    moveWishlistItems,
    convertWishlistToGoal,
    purchaseWishlistItem,
    removeWishlistItem,
  } = useWorkspace();

  const [tab, setTab] = useState<PlanningTab>("emergency");
  const [showCreateForm, setShowCreateForm] = useState(false);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.is_archived && a.type !== "credit_card"),
    [accounts]
  );

  const activeMonth = useMemo(() => {
    if (transactions.length > 0) {
      return toLocalDateKey(transactions[0].occurred_at, profile.timezone).slice(0, 7);
    }
    return new Date().toISOString().slice(0, 7);
  }, [transactions, profile.timezone]);

  const totals = useMemo(
    () => computeAccountTotals(accounts, investments, debts),
    [accounts, investments, debts]
  );

  const analytics = useMemo(
    () =>
      computeMonthlyAnalytics(
        transactions,
        categories,
        budgets,
        accounts,
        profile,
        activeMonth,
        debts
      ),
    [transactions, categories, budgets, accounts, profile, activeMonth, debts]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Emergency Fund state
  const [efMonthsInput, setEfMonthsInput] = useState(
    String(profile.emergency_fund_months)
  );
  const [efManualInput, setEfManualInput] = useState(
    profile.emergency_fund_manual_target
      ? String(profile.emergency_fund_manual_target)
      : ""
  );

  // Goal state
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalAccount, setGoalAccount] = useState("");
  const [depositGoal, setDepositGoal] = useState<Goal | null>(null);
  const [depositAmt, setDepositAmt] = useState("");
  const [depositSrcAcc, setDepositSrcAcc] = useState(activeAccounts[0]?.id ?? "");

  // Wishlist state
  const [wTitle, setWTitle] = useState("");
  const [wPrice, setWPrice] = useState("");
  const [wPriority, setWPriority] = useState<WishlistPriority>("medium");
  const [wNotes, setWNotes] = useState("");

  const efTarget = analytics.efTarget;
  const efPct = Math.min(
    100,
    Math.round((totals.emergencyFundBalance / Math.max(1, efTarget)) * 100)
  );

  const plannedWishlist = useMemo(
    () => wishlist.filter((w) => w.status === "planned"),
    [wishlist]
  );

  const handleSaveEmergencyConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const manualNum = Number(efManualInput.replace(/[^\d]/g, ""));
    await saveProfile({
      emergency_fund_months: Math.max(1, Math.min(24, Number(efMonthsInput) || 6)),
      emergency_fund_manual_target: manualNum > 0 ? manualNum : null,
    });
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(goalTarget.replace(/[^\d]/g, ""));
    if (!goalTitle.trim() || num <= 0) return;
    const res = await addGoal({
      title: goalTitle,
      target_amount: num,
      deadline: goalDeadline || null,
      linked_account_id: goalAccount || null,
    });
    if (res.ok) {
      setGoalTitle("");
      setGoalTarget("");
      setGoalDeadline("");
      setShowCreateForm(false);
    }
  };

  const handleDepositGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositGoal) return;
    const num = Number(depositAmt.replace(/[^\d]/g, ""));
    if (num <= 0) return;
    const res = await contributeGoal({
      goal_id: depositGoal.id,
      amount: num,
      source_account_id: depositSrcAcc || null,
    });
    if (res.ok) {
      setDepositGoal(null);
      setDepositAmt("");
    }
  };

  const handleGoalDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const sorted = [...goals].sort((a, b) => a.sort_order - b.sort_order);
    const ids = sorted.map((g) => g.id);
    const oldIdx = ids.indexOf(String(active.id));
    const newIdx = ids.indexOf(String(over.id));
    if (oldIdx < 0 || newIdx < 0) return;
    void reorderGoals(arrayMove(ids, oldIdx, newIdx));
  };

  const handleWishlistDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const dragged = wishlist.find((w) => w.id === activeId);
    if (!dragged) return;

    let targetPriority: WishlistPriority = dragged.priority;
    if (overId.startsWith("col:")) {
      targetPriority = overId.replace("col:", "") as WishlistPriority;
    } else {
      const overItem = wishlist.find((w) => w.id === overId);
      if (overItem) targetPriority = overItem.priority;
    }

    const updated = wishlist.map((w) =>
      w.id === activeId ? { ...w, priority: targetPriority } : w
    );

    const byPriority = (p: WishlistPriority) => {
      const list = updated
        .filter((w) => w.status === "planned" && w.priority === p)
        .sort((a, b) => a.sort_order - b.sort_order);
      if (p === targetPriority && !overId.startsWith("col:")) {
        const fromIdx = list.findIndex((x) => x.id === activeId);
        const toIdx = list.findIndex((x) => x.id === overId);
        if (fromIdx >= 0 && toIdx >= 0) {
          return arrayMove(list, fromIdx, toIdx);
        }
      }
      return list;
    };

    const reorderedPlanned = [
      ...byPriority("high").map((w, i) => ({ ...w, sort_order: i })),
      ...byPriority("medium").map((w, i) => ({ ...w, sort_order: i })),
      ...byPriority("low").map((w, i) => ({ ...w, sort_order: i })),
    ];
    const nonPlanned = updated.filter((w) => w.status !== "planned");
    void moveWishlistItems([...reorderedPlanned, ...nonPlanned]);
  };

  const handleCreateWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(wPrice.replace(/[^\d]/g, ""));
    if (!wTitle.trim() || num <= 0) return;
    const res = await addWishlistItem({
      title: wTitle,
      estimated_price: num,
      priority: wPriority,
      notes: wNotes,
    });
    if (res.ok) {
      setWTitle("");
      setWPrice("");
      setWNotes("");
      setShowCreateForm(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            DANA DARURAT · GOAL MENABUNG · WISHLIST KANBAN
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Perencanaan Keuangan
          </h1>
        </div>

        {tab !== "emergency" && (
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            <Plus size={15} strokeWidth={1.75} />
            {showCreateForm
              ? "TUTUP FORM"
              : tab === "goals"
                ? "BUAT GOAL"
                : "TAMBAH WISHLIST"}
          </button>
        )}
      </div>

      {/* 3 Sub-Tabs */}
      <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2" role="tablist" aria-label="Modul perencanaan">
        {(
          [
            { id: "emergency", label: "DARURAT", icon: ShieldCheck },
            { id: "goals", label: `GOAL (${goals.length})`, icon: Target },
            { id: "wishlist", label: `WISH (${plannedWishlist.length})`, icon: Sparkles },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(t.id);
                setShowCreateForm(false);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black px-2.5 sm:px-4 py-2 font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.06em] sm:tracking-[0.12em] cursor-pointer transition-colors ${
                active
                  ? "bg-eclipse-green text-ink-black font-bold"
                  : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
              }`}
            >
              <Icon size={13} strokeWidth={1.5} className="hidden sm:inline shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: EMERGENCY FUND */}
      {tab === "emergency" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="lg:col-span-7 rounded-[25px] border border-ink-black bg-eclipse-green p-5 sm:p-7 shadow-[0_0_30px_6px_rgba(161,254,160,0.4)] space-y-4">
            <p className="font-mono-label text-[10px] sm:text-xs uppercase tracking-[0.18em]">
              KETAHANAN DANA DARURAT
            </p>
            <h2 className="font-display text-3xl sm:text-5xl font-light leading-tight">
              Aman untuk ~{analytics.efMonthsCovered} bulan hidup.
            </h2>

            <div className="h-5 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
              <div
                className="h-full bg-ink-black transition-all"
                style={{ width: `${efPct}%` }}
              />
            </div>

            <div className="flex flex-wrap justify-between gap-4 font-ui text-xl">
              <span>
                Terkumpul: <strong>{formatMoney(totals.emergencyFundBalance)}</strong>
              </span>
              <span>
                Target ({profile.emergency_fund_months} bln):{" "}
                <strong>{formatMoney(efTarget)}</strong> ({efPct}%)
              </span>
            </div>

            <div className="pt-4 border-t border-ink-black/40">
              <p className="font-mono-label text-[11px] uppercase tracking-[0.16em]">
                AKUN PENYIMPAN DANA DARURAT
              </p>
              <ul className="mt-2 space-y-1.5 font-ui text-lg">
                {accounts
                  .filter((a) => a.is_emergency_fund && !a.is_archived)
                  .map((a) => (
                    <li key={a.id} className="flex justify-between">
                      <span>• {a.name}</span>
                      <strong>{formatMoney(a.balance)}</strong>
                    </li>
                  ))}
              </ul>
              <Link
                href="/accounts"
                className="mt-4 inline-block font-mono-label text-xs uppercase underline underline-offset-4"
              >
                TAMBAH / TANDAI AKUN DANA DARURAT DI MENU AKUN →
              </Link>
            </div>
          </section>

          <form
            onSubmit={handleSaveEmergencyConfig}
            className="lg:col-span-5 rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 space-y-4"
          >
            <p className="font-mono-label text-xs uppercase tracking-[0.2em]">
              KALKULATOR TARGET IDEAL
            </p>
            <h3 className="font-ui text-2xl font-bold uppercase">
              ATUR TARGET DANA DARURAT
            </h3>
            <p className="font-ui text-base">
              Pengeluaran efektif bulan ini:{" "}
              <strong>{formatMoney(analytics.totalExpense)}</strong>. Umumnya lajang 3–6x, berkeluarga 6–12x pengeluaran bulanan.
            </p>

            <div>
              <label
                htmlFor="ef-mult"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                PENGALI BULAN PENGELUARAN (1–24 BULAN)
              </label>
              <div className="mt-2 flex gap-2">
                {[3, 6, 12].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setEfMonthsInput(String(m));
                      setEfManualInput("");
                    }}
                    className={`rounded-[25px] border border-ink-black px-4 py-1.5 font-mono-label text-xs cursor-pointer ${
                      Number(efMonthsInput) === m && !efManualInput
                        ? "bg-eclipse-green"
                        : "bg-paper-white"
                    }`}
                  >
                    {m}X BULAN
                  </button>
                ))}
              </div>
              <input
                id="ef-mult"
                type="number"
                min={1}
                max={24}
                value={efMonthsInput}
                onChange={(e) => setEfMonthsInput(e.target.value)}
                className="mt-2 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg"
              />
            </div>

            <div>
              <label
                htmlFor="ef-manual"
                className="block font-mono-label text-xs uppercase tracking-[0.16em]"
              >
                TARGET MANUAL OPSIONAL (KOSONGKAN UNTUK OTOMATIS)
              </label>
              <RupiahInput
                id="ef-manual"
                value={efManualInput}
                onValueChange={setEfManualInput}
                placeholder="Contoh: 30.000.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-lg"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-[25px] border border-ink-black bg-eclipse-green py-3 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
            >
              SIMPAN KONFIGURASI DARURAT
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: GOALS */}
      {tab === "goals" && (
        <div className="space-y-6">
          {showCreateForm && (
          <form
            onSubmit={handleCreateGoal}
            className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 grid grid-cols-1 gap-4 md:grid-cols-5 items-end"
          >
            <div>
              <label
                htmlFor="g-title"
                className="block font-mono-label text-xs uppercase"
              >
                NAMA GOAL
              </label>
              <input
                id="g-title"
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Contoh: Dana Menikah"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="g-target"
                className="block font-mono-label text-xs uppercase"
              >
                TARGET NOMINAL (IDR)
              </label>
              <RupiahInput
                id="g-target"
                required
                value={goalTarget}
                onValueChange={setGoalTarget}
                placeholder="25.000.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="g-date"
                className="block font-mono-label text-xs uppercase"
              >
                TARGET TANGGAL
              </label>
              <input
                id="g-date"
                type="date"
                value={goalDeadline}
                onChange={(e) => setGoalDeadline(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="g-acc"
                className="block font-mono-label text-xs uppercase"
              >
                AKUN PENYIMPAN (OPSIONAL)
              </label>
              <select
                id="g-acc"
                value={goalAccount}
                onChange={(e) => setGoalAccount(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                <option value="">Virtual (Tanpa Pindah Akun)</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 px-5 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
            >
              <Plus size={16} strokeWidth={1.75} /> BUAT GOAL
            </button>
          </form>
          )}

          {depositGoal && (
            <form
              onSubmit={handleDepositGoal}
              className="rounded-[25px] border-2 border-ink-black bg-eclipse-green p-4 sm:p-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 sm:gap-4"
            >
              <div className="w-full sm:flex-1 sm:min-w-[200px]">
                <p className="font-mono-label text-xs uppercase">
                  SETOR KE GOAL: {depositGoal.title}
                </p>
                <RupiahInput
                  required
                  value={depositAmt}
                  onValueChange={setDepositAmt}
                  placeholder="Contoh: 500.000"
                  className="mt-2 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-lg font-bold"
                />
              </div>
              {depositGoal.linked_account_id && (
                <div className="w-full sm:w-auto sm:min-w-[200px]">
                  <p className="font-mono-label text-xs uppercase">
                    TRANSFER DARI AKUN
                  </p>
                  <select
                    value={depositSrcAcc}
                    onChange={(e) => setDepositSrcAcc(e.target.value)}
                    className="mt-2 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                type="submit"
                className="rounded-[25px] border border-ink-black bg-ink-black text-paper-white px-6 py-2.5 font-ui text-base uppercase cursor-pointer"
              >
                KONFIRMASI SETOR
              </button>
              <button
                type="button"
                onClick={() => setDepositGoal(null)}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-base uppercase cursor-pointer"
              >
                BATAL
              </button>
            </form>
          )}

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleGoalDragEnd}
          >
            <SortableContext
              items={[...goals].sort((a, b) => a.sort_order - b.sort_order).map((g) => g.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {[...goals]
                  .sort((a, b) => a.sort_order - b.sort_order)
                  .map((goal) => (
                    <SortableGoalCard
                      key={goal.id}
                      goal={goal}
                      formatMoney={formatMoney}
                      onOpenDeposit={(g) => setDepositGoal(g)}
                      onDelete={(id) => void removeGoal(id)}
                    />
                  ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {/* TAB 3: WISHLIST KANBAN BOARD */}
      {tab === "wishlist" && (
        <div className="space-y-5">
          {showCreateForm && (
          <form
            onSubmit={handleCreateWishlist}
            className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 grid grid-cols-1 gap-4 md:grid-cols-4 items-end"
          >
            <div>
              <label
                htmlFor="w-title"
                className="block font-mono-label text-xs uppercase"
              >
                BARANG / KEINGINAN
              </label>
              <input
                id="w-title"
                type="text"
                required
                value={wTitle}
                onChange={(e) => setWTitle(e.target.value)}
                placeholder="Contoh: Kamera Mirrorless"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="w-price"
                className="block font-mono-label text-xs uppercase"
              >
                ESTIMASI HARGA (IDR)
              </label>
              <RupiahInput
                id="w-price"
                required
                value={wPrice}
                onValueChange={setWPrice}
                placeholder="8.500.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>
            <div>
              <label
                htmlFor="w-prio"
                className="block font-mono-label text-xs uppercase"
              >
                PRIORITAS AWAL
              </label>
              <select
                id="w-prio"
                value={wPriority}
                onChange={(e) => setWPriority(e.target.value as WishlistPriority)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                <option value="high">Prioritas Tinggi</option>
                <option value="medium">Prioritas Sedang</option>
                <option value="low">Prioritas Rendah</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 px-5 font-ui text-base font-medium uppercase tracking-[0.1em] cursor-pointer"
            >
              <ShoppingBag size={16} strokeWidth={1.5} /> TAMBAH WISHLIST
            </button>
          </form>
          )}

          <p className="font-mono-label text-xs uppercase tracking-[0.16em]">
            KANBAN ALA NOTION — Seret kartu antar kolom untuk mengubah prioritas secara langsung.
          </p>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleWishlistDragEnd}
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {(["high", "medium", "low"] as const).map((prio) => (
                <WishlistDropColumn
                  key={prio}
                  priority={prio}
                  items={plannedWishlist
                    .filter((w) => w.priority === prio)
                    .sort((a, b) => a.sort_order - b.sort_order)}
                  monthlySurplus={Math.max(0, analytics.netCashflow)}
                  formatMoney={formatMoney}
                  onConvertToGoal={(id) => {
                    void convertWishlistToGoal(id, null);
                    setTab("goals");
                  }}
                  onMarkPurchased={(id) => {
                    const firstAcc = activeAccounts[0]?.id;
                    const wantCat =
                      categories.find((c) => c.budget_group === "wants")?.id ?? null;
                    if (firstAcc) {
                      void purchaseWishlistItem(id, firstAcc, wantCat);
                    }
                  }}
                  onDelete={(id) => void removeWishlistItem(id)}
                />
              ))}
            </div>
          </DndContext>

          {wishlist.some((w) => w.status !== "planned") && (
            <div className="rounded-[25px] border border-ink-black bg-paper-white p-5">
              <p className="font-mono-label text-xs uppercase tracking-[0.16em]">
                RIWAYAT WISHLIST TERPENUHI / DIKONVERSI
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {wishlist
                  .filter((w) => w.status !== "planned")
                  .map((w) => (
                    <span
                      key={w.id}
                      className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-1 font-ui text-base"
                    >
                      <Check size={14} strokeWidth={1.75} />
                      {w.title} ({w.status === "purchased" ? "Dibeli" : "Jadi Goal"})
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
