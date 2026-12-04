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
  Pencil,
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
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { FormModal } from "./FormModal";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

type PlanningTab = "emergency" | "goals" | "wishlist";

function SortableGoalCard({
  goal,
  formatMoney,
  onOpenDeposit,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  formatMoney: (n: number) => string;
  onOpenDeposit: (goal: Goal) => void;
  onEdit: (goal: Goal) => void;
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
            className="inline-flex items-center gap-1.5 font-ui text-xs font-medium cursor-grab active:cursor-grabbing"
          >
            <GripVertical size={15} strokeWidth={1.5} />
            {goal.status === "completed" ? "Tercapai ✓" : `Progres ${pct}%`}
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(goal)}
              aria-label={`Edit goal ${goal.title}`}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black cursor-pointer ${
                goal.status === "completed"
                  ? "bg-paper-white hover:bg-ink-black hover:text-paper-white"
                  : "hover:bg-eclipse-green"
              }`}
            >
              <Pencil size={13} strokeWidth={1.5} />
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

        <div className="mt-3 flex flex-wrap justify-between gap-2 font-ui text-xs opacity-75">
          <span>Target: {goal.deadline ?? "Fleksibel"}</span>
          {monthlyRequired !== null && (
            <span>Nabung ~{formatMoney(monthlyRequired)}/bln</span>
          )}
        </div>
      </div>

      {goal.status !== "completed" && (
        <button
          type="button"
          onClick={() => onOpenDeposit(goal)}
          className="mt-5 w-full rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          + Setor Dana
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
  onEdit,
  onDelete,
}: {
  item: WishlistItem;
  monthlySurplus: number;
  formatMoney: (n: number) => string;
  onConvertToGoal: (id: string) => void;
  onMarkPurchased: (id: string) => void;
  onEdit: (item: WishlistItem) => void;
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
          className="inline-flex items-center gap-1 font-ui text-xs opacity-70 cursor-grab active:cursor-grabbing"
        >
          <GripVertical size={14} strokeWidth={1.5} /> Seret
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(item)}
            aria-label={`Edit ${item.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink-black/30 hover:border-ink-black hover:bg-eclipse-green cursor-pointer"
          >
            <Pencil size={12} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label={`Hapus ${item.title}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-ink-black/30 hover:border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
          >
            <Trash2 size={13} strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div>
        <h4 className="font-ui text-xl font-bold leading-snug">{item.title}</h4>
        <p className="mt-1 font-ui text-2xl font-bold">
          {formatMoney(item.estimated_price)}
        </p>
        {item.notes && (
          <p className="mt-1 font-ui text-sm">{item.notes}</p>
        )}
        <p className="mt-2 font-ui text-xs opacity-70">
          {monthsToAfford
            ? `Estimasi siap beli ~${monthsToAfford} bulan dari surplus`
            : "Butuh surplus bulanan positif"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-ink-black">
        <button
          type="button"
          onClick={() => onConvertToGoal(item.id)}
          className="rounded-[25px] border border-ink-black bg-paper-white py-1.5 font-ui text-xs font-medium hover:bg-eclipse-green cursor-pointer"
        >
          Jadikan Goal
        </button>
        <button
          type="button"
          onClick={() => onMarkPurchased(item.id)}
          className="rounded-[25px] border border-ink-black bg-eclipse-green py-1.5 font-ui text-xs font-semibold text-ink-black cursor-pointer"
        >
          Sudah Dibeli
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
  onEdit,
  onDelete,
}: {
  priority: WishlistPriority;
  items: WishlistItem[];
  monthlySurplus: number;
  formatMoney: (n: number) => string;
  onConvertToGoal: (id: string) => void;
  onMarkPurchased: (id: string) => void;
  onEdit: (item: WishlistItem) => void;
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
        <span className="font-ui text-xs font-bold">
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
            <p className="py-12 text-center font-ui text-xs opacity-60">
              Tarik wishlist ke kolom ini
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
                onEdit={onEdit}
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
    editGoal,
    contributeGoal,
    removeGoal,
    reorderGoals,
    addWishlistItem,
    editWishlistItem,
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
  const [createGoalSaving, setCreateGoalSaving] = useState(false);
  const [depositGoal, setDepositGoal] = useState<Goal | null>(null);
  const [depositAmt, setDepositAmt] = useState("");
  const [depositSrcAcc, setDepositSrcAcc] = useState(activeAccounts[0]?.id ?? "");
  const [depositSaving, setDepositSaving] = useState(false);

  // Wishlist state
  const [wTitle, setWTitle] = useState("");
  const [wPrice, setWPrice] = useState("");
  const [wPriority, setWPriority] = useState<WishlistPriority>("medium");
  const [wNotes, setWNotes] = useState("");
  const [createWSaving, setCreateWSaving] = useState(false);

  // Edit Goal modal state
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [editGoalTitle, setEditGoalTitle] = useState("");
  const [editGoalTarget, setEditGoalTarget] = useState("");
  const [editGoalDeadline, setEditGoalDeadline] = useState("");
  const [editGoalAccount, setEditGoalAccount] = useState("");
  const [editGoalError, setEditGoalError] = useState<string | null>(null);
  const [editGoalSaving, setEditGoalSaving] = useState(false);

  // Edit Wishlist modal state
  const [editingWishlist, setEditingWishlist] = useState<WishlistItem | null>(null);
  const [editWTitle, setEditWTitle] = useState("");
  const [editWPrice, setEditWPrice] = useState("");
  const [editWPriority, setEditWPriority] = useState<WishlistPriority>("medium");
  const [editWNotes, setEditWNotes] = useState("");
  const [editWError, setEditWError] = useState<string | null>(null);
  const [editWSaving, setEditWSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "goal"; id: string; label: string }
    | { kind: "wishlist"; id: string; label: string }
    | null
  >(null);

  const openEditGoalModal = (goal: Goal) => {
    setEditingGoal(goal);
    setEditGoalTitle(goal.title);
    setEditGoalTarget(String(Math.round(goal.target_amount)));
    setEditGoalDeadline(goal.deadline ?? "");
    setEditGoalAccount(goal.linked_account_id ?? "");
    setEditGoalError(null);
  };

  const closeEditGoalModal = () => {
    if (editGoalSaving) return;
    setEditingGoal(null);
    setEditGoalError(null);
  };

  const handleEditGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoal || editGoalSaving) return;
    setEditGoalError(null);
    const trimmed = editGoalTitle.trim();
    const num = Math.round(Number(editGoalTarget.replace(/[^\d]/g, "")));
    if (!trimmed || num <= 0) {
      setEditGoalError("Isi nama goal dan target nominal lebih dari Rp 0.");
      return;
    }

    setEditGoalSaving(true);
    try {
      const res = await editGoal({
        id: editingGoal.id,
        title: trimmed,
        target_amount: num,
        deadline: editGoalDeadline || null,
        linked_account_id: editGoalAccount || null,
      });
      if (!res.ok) {
        setEditGoalError(res.error ?? "Gagal memperbarui goal.");
        return;
      }
      setEditingGoal(null);
    } catch {
      setEditGoalError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setEditGoalSaving(false);
    }
  };

  const openEditWishlistModal = (item: WishlistItem) => {
    setEditingWishlist(item);
    setEditWTitle(item.title);
    setEditWPrice(String(Math.round(item.estimated_price)));
    setEditWPriority(item.priority);
    setEditWNotes(item.notes ?? "");
    setEditWError(null);
  };

  const closeEditWishlistModal = () => {
    if (editWSaving) return;
    setEditingWishlist(null);
    setEditWError(null);
  };

  const handleEditWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWishlist || editWSaving) return;
    setEditWError(null);
    const trimmed = editWTitle.trim();
    const num = Math.round(Number(editWPrice.replace(/[^\d]/g, "")));
    if (!trimmed || num <= 0) {
      setEditWError("Isi nama barang dan estimasi harga lebih dari Rp 0.");
      return;
    }

    setEditWSaving(true);
    try {
      const res = await editWishlistItem({
        id: editingWishlist.id,
        title: trimmed,
        estimated_price: num,
        priority: editWPriority,
        notes: editWNotes.trim(),
      });
      if (!res.ok) {
        setEditWError(res.error ?? "Gagal memperbarui wishlist.");
        return;
      }
      setEditingWishlist(null);
    } catch {
      setEditWError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setEditWSaving(false);
    }
  };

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
    if (createGoalSaving) return;
    const num = Number(goalTarget.replace(/[^\d]/g, ""));
    if (!goalTitle.trim() || num <= 0) return;
    setCreateGoalSaving(true);
    try {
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
    } finally {
      setCreateGoalSaving(false);
    }
  };

  const handleDepositGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!depositGoal || depositSaving) return;
    const num = Number(depositAmt.replace(/[^\d]/g, ""));
    if (num <= 0) return;
    setDepositSaving(true);
    try {
      const res = await contributeGoal({
        goal_id: depositGoal.id,
        amount: num,
        source_account_id: depositSrcAcc || null,
      });
      if (res.ok) {
        setDepositGoal(null);
        setDepositAmt("");
      }
    } finally {
      setDepositSaving(false);
    }
  };

  const handleGoalDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const sorted = goals.toSorted((a, b) => a.sort_order - b.sort_order);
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
    if (createWSaving) return;
    const num = Number(wPrice.replace(/[^\d]/g, ""));
    if (!wTitle.trim() || num <= 0) return;
    setCreateWSaving(true);
    try {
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
    } finally {
      setCreateWSaving(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Dana darurat · Goal menabung · Wishlist kanban
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Perencanaan Keuangan
          </h1>
        </div>

        {tab !== "emergency" && (
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
          >
            <Plus size={15} strokeWidth={1.75} />
            {tab === "goals" ? "Buat Goal" : "Tambah Wishlist"}
          </button>
        )}
      </div>

      {/* 3 Sub-Tabs */}
      <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-2" role="tablist" aria-label="Modul perencanaan">
        {(
          [
            { id: "emergency", label: "Darurat", icon: ShieldCheck },
            { id: "goals", label: `Goal (${goals.length})`, icon: Target },
            { id: "wishlist", label: `Wishlist (${plannedWishlist.length})`, icon: Sparkles },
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black px-2.5 sm:px-4 py-2 font-ui text-xs font-medium cursor-pointer transition-colors ${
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
            <p className="font-ui text-xs font-medium opacity-80">
              Ketahanan dana darurat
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
              <p className="font-ui text-xs font-semibold opacity-80">
                Akun penyimpan dana darurat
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
                className="mt-4 inline-block font-ui text-xs font-semibold underline underline-offset-4"
              >
                Tambah / tandai akun dana darurat di menu Akun →
              </Link>
            </div>
          </section>

          <form
            onSubmit={handleSaveEmergencyConfig}
            className="lg:col-span-5 rounded-[25px] border border-ink-black bg-paper-white p-6 sm:p-8 space-y-4"
          >
            <p className="font-ui text-xs font-medium opacity-65">
              Kalkulator target ideal
            </p>
            <h3 className="font-display text-2xl font-bold tracking-tight">
              Atur Target Dana Darurat
            </h3>
            <p className="font-ui text-base">
              Pengeluaran efektif bulan ini:{" "}
              <strong>{formatMoney(analytics.totalExpense)}</strong>. Umumnya lajang 3–6x, berkeluarga 6–12x pengeluaran bulanan.
            </p>

            <div>
              <label
                htmlFor="ef-mult"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Pengali bulan pengeluaran (1–24 bulan)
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
                    className={`rounded-[25px] border border-ink-black px-4 py-1.5 font-ui text-xs font-medium cursor-pointer ${
                      Number(efMonthsInput) === m && !efManualInput
                        ? "bg-eclipse-green font-bold"
                        : "bg-paper-white"
                    }`}
                  >
                    {m}x bulan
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
                className="block font-ui text-xs font-medium opacity-75"
              >
                Target manual opsional (kosongkan untuk otomatis)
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
              className="w-full rounded-[25px] border border-ink-black bg-eclipse-green py-3 font-ui text-sm font-semibold cursor-pointer"
            >
              Simpan Konfigurasi Darurat
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: GOALS */}
      {tab === "goals" && (
        <div className="space-y-6">
          <FormModal
            open={showCreateForm}
            onClose={() => {
              if (!createGoalSaving) setShowCreateForm(false);
            }}
            title="Buat Goal Baru"
            subtitle="Tentukan target tabungan, tenggat waktu, dan akun penyimpan."
            size="md"
            busy={createGoalSaving}
          >
            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label
                  htmlFor="g-title"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Nama Goal
                </label>
                <input
                  id="g-title"
                  type="text"
                  required
                  autoFocus
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="Contoh: Dana Menikah"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="g-target"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Target Nominal (IDR)
                </label>
                <RupiahInput
                  id="g-target"
                  required
                  value={goalTarget}
                  onValueChange={setGoalTarget}
                  placeholder="25.000.000"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-xl font-bold"
                />
              </div>
              <div>
                <label
                  htmlFor="g-date"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Target Tanggal (Opsional)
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
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Akun Penyimpan (Opsional)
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
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={createGoalSaving}
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createGoalSaving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 px-6 font-ui text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Plus size={15} strokeWidth={1.75} />
                  {createGoalSaving ? "Menyimpan..." : "Buat Goal"}
                </button>
              </div>
            </form>
          </FormModal>

          <FormModal
            open={Boolean(depositGoal)}
            onClose={() => {
              if (!depositSaving) setDepositGoal(null);
            }}
            title="Setor Dana ke Goal"
            subtitle={depositGoal ? depositGoal.title : undefined}
            size="md"
            busy={depositSaving}
          >
            {depositGoal && (
              <form onSubmit={handleDepositGoal} className="space-y-4">
                <div>
                  <label
                    htmlFor="deposit-amt"
                    className="block font-ui text-xs font-medium opacity-75"
                  >
                    Nominal Setoran (IDR)
                  </label>
                  <RupiahInput
                    id="deposit-amt"
                    required
                    autoFocus
                    value={depositAmt}
                    onValueChange={setDepositAmt}
                    placeholder="Contoh: 500.000"
                    className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-xl font-bold"
                  />
                </div>
                {depositGoal.linked_account_id && (
                  <div>
                    <label
                      htmlFor="deposit-src"
                      className="block font-ui text-xs font-medium opacity-75"
                    >
                      Transfer dari Akun
                    </label>
                    <select
                      id="deposit-src"
                      value={depositSrcAcc}
                      onChange={(e) => setDepositSrcAcc(e.target.value)}
                      className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
                    >
                      {activeAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={depositSaving}
                    onClick={() => setDepositGoal(null)}
                    className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={depositSaving}
                    className="rounded-[25px] border border-ink-black bg-eclipse-green text-ink-black px-6 py-2.5 font-ui text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {depositSaving ? "Menyimpan..." : "Konfirmasi Setor"}
                  </button>
                </div>
              </form>
            )}
          </FormModal>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleGoalDragEnd}
          >
            <SortableContext
              items={goals.toSorted((a, b) => a.sort_order - b.sort_order).map((g) => g.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {goals
                  .toSorted((a, b) => a.sort_order - b.sort_order)
                  .map((goal) => (
                    <SortableGoalCard
                      key={goal.id}
                      goal={goal}
                      formatMoney={formatMoney}
                      onOpenDeposit={(g) => setDepositGoal(g)}
                      onEdit={openEditGoalModal}
                      onDelete={(id) => {
                        const target = goals.find((g) => g.id === id);
                        setPendingDelete({
                          kind: "goal",
                          id,
                          label: target
                            ? `${target.title} (${formatMoney(target.target_amount)})`
                            : "Goal",
                        });
                      }}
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
          <FormModal
            open={showCreateForm}
            onClose={() => {
              if (!createWSaving) setShowCreateForm(false);
            }}
            title="Tambah Wishlist"
            subtitle="Catat barang atau keinginan untuk diatur prioritasnya di papan kanban."
            size="md"
            busy={createWSaving}
          >
            <form onSubmit={handleCreateWishlist} className="space-y-4">
              <div>
                <label
                  htmlFor="w-title"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Barang / Keinginan
                </label>
                <input
                  id="w-title"
                  type="text"
                  required
                  autoFocus
                  value={wTitle}
                  onChange={(e) => setWTitle(e.target.value)}
                  placeholder="Contoh: Kamera Mirrorless"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="w-price"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Estimasi Harga (IDR)
                </label>
                <RupiahInput
                  id="w-price"
                  required
                  value={wPrice}
                  onValueChange={setWPrice}
                  placeholder="8.500.000"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-xl font-bold"
                />
              </div>
              <div>
                <label
                  htmlFor="w-prio"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Prioritas Awal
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
              <div>
                <label
                  htmlFor="w-notes"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Catatan (Opsional)
                </label>
                <textarea
                  id="w-notes"
                  rows={2}
                  value={wNotes}
                  onChange={(e) => setWNotes(e.target.value)}
                  placeholder="Link, spesifikasi, atau pertimbangan"
                  className="mt-1.5 w-full rounded-[20px] border border-ink-black px-4 py-2.5 font-ui text-base"
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={createWSaving}
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createWSaving}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green py-2.5 px-6 font-ui text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  <ShoppingBag size={15} strokeWidth={1.5} />
                  {createWSaving ? "Menyimpan..." : "Tambah Wishlist"}
                </button>
              </div>
            </form>
          </FormModal>

          <p className="font-ui text-xs opacity-70">
            Seret kartu antar kolom untuk mengubah prioritas secara langsung.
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
                  onEdit={openEditWishlistModal}
                  onDelete={(id) => {
                    const target = wishlist.find((w) => w.id === id);
                    setPendingDelete({
                      kind: "wishlist",
                      id,
                      label: target
                        ? `${target.title} (${formatMoney(target.estimated_price)})`
                        : "Wishlist",
                    });
                  }}
                />
              ))}
            </div>
          </DndContext>

          {wishlist.some((w) => w.status !== "planned") && (
            <div className="rounded-[25px] border border-ink-black bg-paper-white p-5">
              <p className="font-ui text-xs font-semibold opacity-70">
                Riwayat wishlist terpenuhi / dikonversi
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

      {/* Edit Goal Modal */}
      <FormModal
        open={Boolean(editingGoal)}
        onClose={closeEditGoalModal}
        title="Edit Goal"
        subtitle="Goal menabung"
        size="md"
        busy={editGoalSaving}
      >
        {editingGoal && (
          <form onSubmit={handleEditGoal} className="space-y-4">
            {editGoalError && (
              <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
                {editGoalError}
              </div>
            )}

            <div>
              <label
                htmlFor="edit-goal-title"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Goal
              </label>
              <input
                id="edit-goal-title"
                type="text"
                required
                autoFocus
                value={editGoalTitle}
                onChange={(e) => setEditGoalTitle(e.target.value)}
                placeholder="Contoh: Dana Menikah"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label
                htmlFor="edit-goal-target"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Target Nominal (IDR)
              </label>
              <RupiahInput
                id="edit-goal-target"
                required
                value={editGoalTarget}
                onValueChange={setEditGoalTarget}
                placeholder="25.000.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-xl font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="edit-goal-deadline"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Target Tanggal (Opsional)
              </label>
              <input
                id="edit-goal-deadline"
                type="date"
                value={editGoalDeadline}
                onChange={(e) => setEditGoalDeadline(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label
                htmlFor="edit-goal-account"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Akun Penyimpan (Opsional)
              </label>
              <select
                id="edit-goal-account"
                value={editGoalAccount}
                onChange={(e) => setEditGoalAccount(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                <option value="">Virtual (Tanpa Pindah Akun)</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                {editGoalAccount &&
                  !activeAccounts.some((a) => a.id === editGoalAccount) &&
                  (() => {
                    const archived = accounts.find((a) => a.id === editGoalAccount);
                    return archived ? (
                      <option key={archived.id} value={archived.id}>
                        {archived.name} (Diarsipkan)
                      </option>
                    ) : null;
                  })()}
              </select>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeEditGoalModal}
                disabled={editGoalSaving}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={editGoalSaving}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                {editGoalSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      {/* Edit Wishlist Modal */}
      <FormModal
        open={Boolean(editingWishlist)}
        onClose={closeEditWishlistModal}
        title="Edit Wishlist"
        subtitle="Wishlist kanban"
        size="md"
        busy={editWSaving}
      >
        {editingWishlist && (
          <form onSubmit={handleEditWishlist} className="space-y-4">
            {editWError && (
              <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
                {editWError}
              </div>
            )}

            <div>
              <label
                htmlFor="edit-w-title"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Barang / Keinginan
              </label>
              <input
                id="edit-w-title"
                type="text"
                required
                autoFocus
                value={editWTitle}
                onChange={(e) => setEditWTitle(e.target.value)}
                placeholder="Contoh: Kamera Mirrorless"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div>
              <label
                htmlFor="edit-w-price"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Estimasi Harga (IDR)
              </label>
              <RupiahInput
                id="edit-w-price"
                required
                value={editWPrice}
                onValueChange={setEditWPrice}
                placeholder="8.500.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-xl font-bold"
              />
            </div>

            <div>
              <label
                htmlFor="edit-w-priority"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Prioritas
              </label>
              <select
                id="edit-w-priority"
                value={editWPriority}
                onChange={(e) => setEditWPriority(e.target.value as WishlistPriority)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                <option value="high">{PRIORITY_LABELS.high}</option>
                <option value="medium">{PRIORITY_LABELS.medium}</option>
                <option value="low">{PRIORITY_LABELS.low}</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-w-notes"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Catatan (Opsional)
              </label>
              <textarea
                id="edit-w-notes"
                rows={3}
                value={editWNotes}
                onChange={(e) => setEditWNotes(e.target.value)}
                placeholder="Link, spesifikasi, atau pertimbangan"
                className="mt-1.5 w-full rounded-[20px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeEditWishlistModal}
                disabled={editWSaving}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={editWSaving}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                {editWSaving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </FormModal>

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === "goal") {
            await removeGoal(pendingDelete.id);
          } else {
            await removeWishlistItem(pendingDelete.id);
          }
        }}
        title={pendingDelete?.kind === "goal" ? "Hapus Goal Menabung?" : "Hapus Item Wishlist?"}
        itemName={pendingDelete?.label}
        description={
          pendingDelete?.kind === "goal"
            ? "Target menabung ini akan dihapus dari daftar perencanaan. Saldo di akun kasmu tetap aman."
            : "Item wishlist ini akan dihapus dari papan kanban."
        }
      />
    </div>
  );
}
