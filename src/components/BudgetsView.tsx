"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { computeMonthlyAnalytics, toLocalDateKey } from "@/lib/analytics";
import {
  BUDGET_GROUP_LABELS,
  type BudgetGroup,
  type Category,
  type CategoryType,
} from "@/types/finance";
import { DynamicExpenseByCategoryBarChart } from "./DynamicCharts";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { FormModal } from "./FormModal";
import { RupiahInput } from "./RupiahInput";
import { useWorkspace } from "./WorkspaceProvider";

export function BudgetsView() {
  const {
    profile,
    accounts,
    categories,
    transactions,
    budgets,
    formatMoney,
    saveBudget,
    removeBudget,
    addCategory,
    editCategory,
    removeCategory,
  } = useWorkspace();

  const activeMonth = useMemo(() => {
    if (transactions.length > 0) {
      return toLocalDateKey(transactions[0].occurred_at, profile.timezone).slice(0, 7);
    }
    return new Date().toISOString().slice(0, 7);
  }, [transactions, profile.timezone]);

  const periodFirst = `${activeMonth}-01`;

  const analytics = useMemo(
    () =>
      computeMonthlyAnalytics(
        transactions,
        categories,
        budgets,
        accounts,
        profile,
        activeMonth
      ),
    [transactions, categories, budgets, accounts, profile, activeMonth]
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const spentMap = useMemo(
    () => new Map(analytics.categoryBreakdown.map((c) => [c.categoryId, c.amount])),
    [analytics.categoryBreakdown]
  );

  const monthBudgets = useMemo(
    () => budgets.filter((b) => b.period_month === periodFirst),
    [budgets, periodFirst]
  );

  const [tab, setTab] = useState<"budgets" | "categories">("budgets");
  const [showForm, setShowForm] = useState(false);

  // Budget form state
  const [budgetCatId, setBudgetCatId] = useState(expenseCategories[0]?.id ?? "");
  const [budgetLimit, setBudgetLimit] = useState("");
  const resolvedBudgetCatId = expenseCategories.some((c) => c.id === budgetCatId)
    ? budgetCatId
    : (expenseCategories[0]?.id ?? "");

  // Category form state
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<CategoryType>("expense");
  const [catGroup, setCatGroup] = useState<BudgetGroup>("wants");
  const [catError, setCatError] = useState<string | null>(null);
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [budgetSubmitting, setBudgetSubmitting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: "budget"; id: string; label: string }
    | { kind: "category"; id: string; label: string }
    | null
  >(null);

  const totalBudgetLimit = monthBudgets.reduce((acc, b) => acc + b.limit_amount, 0);
  const totalBudgetSpent = monthBudgets.reduce(
    (acc, b) => acc + (spentMap.get(b.category_id) ?? 0),
    0
  );
  const overallBudgetPct =
    totalBudgetLimit > 0
      ? Math.round((totalBudgetSpent / totalBudgetLimit) * 100)
      : 0;

  const closeForm = () => {
    if (catSubmitting || budgetSubmitting) return;
    setShowForm(false);
    setEditingCategory(null);
    setCatError(null);
  };

  const openEditBudget = (categoryId: string, currentLimit: number) => {
    setEditingCategory(null);
    setBudgetCatId(categoryId);
    setBudgetLimit(String(currentLimit));
    setTab("budgets");
    setShowForm(true);
  };

  const openEditCategory = (cat: Category) => {
    setEditingCategory(cat);
    setCatName(cat.name);
    setCatType(cat.type);
    setCatGroup(cat.budget_group ?? "wants");
    setCatError(null);
    setTab("categories");
    setShowForm(true);
  };

  const handleSaveBudget = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (budgetSubmitting) return;
    const limitNum = Math.round(Number(budgetLimit.replace(/[^\d]/g, "")));
    if (!resolvedBudgetCatId || limitNum <= 0) return;
    setBudgetSubmitting(true);
    try {
      await saveBudget({
        category_id: resolvedBudgetCatId,
        period_month: periodFirst,
        limit_amount: limitNum,
      });
      setBudgetLimit("");
      setShowForm(false);
    } finally {
      setBudgetSubmitting(false);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (catSubmitting) return;
    setCatError(null);
    const cleanName = catName.trim();
    if (!cleanName) return;

    setCatSubmitting(true);
    try {
      const res = editingCategory
        ? await editCategory({
            id: editingCategory.id,
            name: cleanName,
            budget_group: editingCategory.type === "expense" ? catGroup : null,
          })
        : await addCategory({
            name: cleanName,
            type: catType,
            budget_group: catType === "expense" ? catGroup : null,
          });

      if (!res.ok) {
        setCatError(
          res.error ??
            (editingCategory ? "Gagal memperbarui kategori." : "Gagal membuat kategori.")
        );
        return;
      }
      setCatName("");
      setEditingCategory(null);
      setShowForm(false);
    } catch {
      setCatError("Terjadi gangguan jaringan. Coba lagi.");
    } finally {
      setCatSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-ui text-xs font-medium opacity-65">
            Anggaran ({activeMonth}) &amp; kategori 50/30/20
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Budget &amp; Kategori
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCategory(null);
            setBudgetLimit("");
            setCatName("");
            setCatType("expense");
            setCatGroup("wants");
            setCatError(null);
            setShowForm(true);
          }}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          <Plus size={15} strokeWidth={1.75} />
          {tab === "budgets" ? "Atur Budget" : "Tambah Kategori"}
        </button>
      </div>

      {/* Minimal Tab Switcher */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2" role="tablist" aria-label="Menu budget dan kategori">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "budgets"}
          onClick={() => {
            setTab("budgets");
            closeForm();
          }}
          className={`rounded-[25px] border border-ink-black px-3 sm:px-4 py-2 font-ui text-xs font-medium cursor-pointer transition-colors ${
            tab === "budgets"
              ? "bg-eclipse-green text-ink-black font-bold"
              : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
          }`}
        >
          Budget ({monthBudgets.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "categories"}
          onClick={() => {
            setTab("categories");
            closeForm();
          }}
          className={`rounded-[25px] border border-ink-black px-3 sm:px-4 py-2 font-ui text-xs font-medium cursor-pointer transition-colors ${
            tab === "categories"
              ? "bg-eclipse-green text-ink-black font-bold"
              : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
          }`}
        >
          Kategori ({categories.length})
        </button>
      </div>

      {tab === "budgets" && (
        <div className="space-y-5 sm:space-y-6">
          {/* Compact Budget Summary (2+1 on mobile) */}
          <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
            <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="font-ui text-xs font-medium opacity-80">
                  Total Anggaran
                </p>
                {totalBudgetLimit > 0 && (
                  <span className="font-ui text-xs font-bold">
                    {overallBudgetPct}% terpakai
                  </span>
                )}
              </div>
              <p className="mt-1.5 font-ui text-[clamp(1.35rem,5.2vw,1.85rem)] font-bold leading-tight whitespace-nowrap truncate">
                {formatMoney(totalBudgetLimit)}
              </p>
              {totalBudgetLimit > 0 && (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-[25px] border border-ink-black/40 bg-paper-white/80">
                  <div
                    className="h-full bg-ink-black transition-all"
                    style={{ width: `${Math.min(100, overallBudgetPct)}%` }}
                  />
                </div>
              )}
            </div>
            <div className="rounded-[25px] border border-ink-black bg-paper-white p-3 sm:p-5 min-w-0">
              <p className="font-ui text-xs font-medium opacity-70">
                Terpakai
              </p>
              <p className="mt-1.5 font-ui text-[clamp(0.875rem,3.6vw,1.65rem)] font-bold leading-tight whitespace-nowrap truncate">
                {formatMoney(totalBudgetSpent)}
              </p>
            </div>
            <div className="rounded-[25px] border border-ink-black bg-ink-black p-3 sm:p-5 text-paper-white min-w-0">
              <p className="font-ui text-xs font-medium opacity-75">
                Sisa Anggaran
              </p>
              <p className="mt-1.5 font-ui text-[clamp(0.875rem,3.6vw,1.65rem)] font-bold leading-tight whitespace-nowrap truncate">
                {formatMoney(totalBudgetLimit - totalBudgetSpent)}
              </p>
            </div>
          </section>

          {/* Budget Progress Cards FIRST (mobile-first actionable priority) */}
          {monthBudgets.length === 0 ? (
            <div className="rounded-[25px] border border-dashed border-ink-black bg-paper-white p-8 sm:p-10 text-center space-y-3">
              <p className="font-ui text-base sm:text-lg">
                Belum ada batas anggaran bulan ini. Klik <strong>Atur Budget</strong> untuk mulai.
              </p>
              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2 font-ui text-sm font-semibold text-ink-black cursor-pointer"
              >
                <Plus size={14} strokeWidth={1.75} /> Atur Budget Pertama
              </button>
            </div>
          ) : (
            <section className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2">
              {monthBudgets.map((b) => {
                const cat = catMap.get(b.category_id);
                const spent = spentMap.get(b.category_id) ?? 0;
                const remaining = b.limit_amount - spent;
                const pct = Math.round((spent / Math.max(1, b.limit_amount)) * 100);
                const isOver = pct >= 100;
                const isWarn = pct >= 80 && pct < 100;

                return (
                  <article
                    key={b.id}
                    className={`rounded-[25px] border p-4 sm:p-5 ${
                      isOver
                        ? "border-2 border-dashed border-ink-black bg-paper-white"
                        : "border-ink-black bg-paper-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span
                          className={`inline-block rounded-[25px] border border-ink-black px-2.5 py-0.5 font-ui text-[11px] font-medium ${
                            isOver
                              ? "bg-ink-black text-paper-white"
                              : isWarn
                                ? "bg-eclipse-green text-ink-black font-bold"
                                : "bg-paper-white text-ink-black"
                          }`}
                        >
                          {isOver ? "Lewat batas" : isWarn ? "Waspada" : "Aman"} · {pct}%
                        </span>
                        <h2 className="mt-1.5 font-ui text-xl sm:text-2xl font-bold truncate">
                          {cat?.name ?? "Kategori"}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditBudget(b.category_id, b.limit_amount)}
                          aria-label={`Ubah batas budget ${cat?.name ?? ""}`}
                          title="Ubah batas budget"
                          className="compact-chip-btn inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-eclipse-green cursor-pointer"
                        >
                          <Pencil size={13} strokeWidth={1.5} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: "budget",
                              id: b.id,
                              label: `Budget ${cat?.name ?? "Kategori"} (${formatMoney(b.limit_amount)})`,
                            })
                          }
                          aria-label={`Hapus budget ${cat?.name ?? ""}`}
                          title="Hapus budget"
                          className="compact-chip-btn inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
                        >
                          <Trash2 size={13} strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 h-2.5 sm:h-3 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
                      <div
                        className={`h-full transition-all ${
                          isOver ? "bg-ink-black" : "bg-eclipse-green border-r border-ink-black"
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm sm:text-base font-ui">
                      <span className="truncate">
                        <strong>{formatMoney(spent)}</strong>{" "}
                        <span className="opacity-70">/ {formatMoney(b.limit_amount)}</span>
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-ui text-xs opacity-75">
                          {remaining >= 0
                            ? `Sisa ${formatMoney(remaining)}`
                            : `Lebih ${formatMoney(Math.abs(remaining))}`}
                        </span>
                        <Link
                          href={`/transactions?categoryId=${b.category_id}&type=expense`}
                          className="font-ui text-xs font-semibold underline underline-offset-4"
                        >
                          Detail
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          {/* Expense by Category Bar Chart (positioned below actionable budget cards) */}
          <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-6 space-y-4 min-w-0">
            <div>
              <p className="font-ui text-xs font-medium opacity-65">
                Diagram batang pengeluaran · {activeMonth}
              </p>
              <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight">
                Pengeluaran Setiap Kategori
              </h2>
            </div>
            <DynamicExpenseByCategoryBarChart
              data={analytics.categoryBreakdown}
              allExpenseCategories={expenseCategories}
              budgets={monthBudgets}
              totalExpense={analytics.totalExpense}
              defaultOrientation="vertical"
              defaultCompareBudget={monthBudgets.length > 0}
            />
          </section>
        </div>
      )}

      {tab === "categories" && (
        <div className="space-y-5">
          {catError && (
            <div className="rounded-[25px] border-2 border-dashed border-ink-black p-3.5 font-ui text-base font-bold">
              {catError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-2">
            <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 space-y-3">
              <p className="font-ui text-xs font-semibold opacity-70">
                Kategori Pengeluaran
              </p>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => c.type === "expense")
                  .map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-ui text-sm sm:text-base"
                    >
                      <strong>{c.name}</strong>
                      <span className="font-ui text-[11px] opacity-65 capitalize">
                        {c.budget_group ?? "wants"}
                      </span>
                      {!c.is_default && (
                        <span className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditCategory(c)}
                            aria-label={`Edit kategori ${c.name}`}
                            title={`Edit kategori ${c.name}`}
                            className="hover:bg-eclipse-green rounded-full p-1 cursor-pointer"
                          >
                            <Pencil size={12} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                kind: "category",
                                id: c.id,
                                label: c.name,
                              })
                            }
                            aria-label={`Hapus kategori ${c.name}`}
                            title={`Hapus kategori ${c.name}`}
                            className="hover:bg-eclipse-green rounded-full p-1 cursor-pointer"
                          >
                            <Trash2 size={12} strokeWidth={1.5} />
                          </button>
                        </span>
                      )}
                    </span>
                  ))}
              </div>
            </section>

            <section className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 space-y-3">
              <p className="font-ui text-xs font-semibold opacity-70">
                Kategori Pemasukan
              </p>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => c.type === "income")
                  .map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-1.5 font-ui text-sm sm:text-base"
                    >
                      <strong>{c.name}</strong>
                      {!c.is_default && (
                        <span className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => openEditCategory(c)}
                            aria-label={`Edit kategori ${c.name}`}
                            title={`Edit kategori ${c.name}`}
                            className="hover:bg-paper-white rounded-full p-1 cursor-pointer"
                          >
                            <Pencil size={12} strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                kind: "category",
                                id: c.id,
                                label: c.name,
                              })
                            }
                            aria-label={`Hapus kategori ${c.name}`}
                            title={`Hapus kategori ${c.name}`}
                            className="hover:bg-paper-white rounded-full p-1 cursor-pointer"
                          >
                            <Trash2 size={12} strokeWidth={1.5} />
                          </button>
                        </span>
                      )}
                    </span>
                  ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Budget & Category Modal */}
      <FormModal
        open={showForm}
        onClose={closeForm}
        title={
          tab === "budgets"
            ? "Atur Batas Budget"
            : editingCategory
              ? "Edit Kategori"
              : "Tambah Kategori"
        }
        subtitle={
          tab === "budgets"
            ? `Periode ${activeMonth}`
            : editingCategory
              ? editingCategory.type === "expense"
                ? "Kategori pengeluaran"
                : "Kategori pemasukan"
              : "Master kategori"
        }
        size="md"
        busy={catSubmitting || budgetSubmitting}
      >
        {tab === "budgets" ? (
          <form onSubmit={handleSaveBudget} className="space-y-4">
            <div>
              <label
                htmlFor="b-cat"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Kategori Pengeluaran
              </label>
              <select
                id="b-cat"
                value={resolvedBudgetCatId}
                onChange={(e) => setBudgetCatId(e.target.value)}
                className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
              >
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.budget_group ? BUDGET_GROUP_LABELS[c.budget_group] : "Wants"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="b-limit"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Batas Bulanan (IDR)
              </label>
              <RupiahInput
                id="b-limit"
                required
                autoFocus
                value={budgetLimit}
                onValueChange={setBudgetLimit}
                placeholder="Contoh: 1.500.000"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-xl font-bold"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeForm}
                disabled={budgetSubmitting}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={budgetSubmitting}
                className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                <Plus size={15} strokeWidth={1.75} />
                {budgetSubmitting ? "Menyimpan..." : "Simpan Budget"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSaveCategory} className="space-y-4">
            {catError && (
              <div className="rounded-[20px] border-2 border-dashed border-ink-black p-3 font-ui text-sm font-bold">
                {catError}
              </div>
            )}

            <div>
              <label
                htmlFor="new-cat-name"
                className="block font-ui text-xs font-medium opacity-75"
              >
                Nama Kategori
              </label>
              <input
                id="new-cat-name"
                type="text"
                required
                autoFocus
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Contoh: Kopi & Nongkrong"
                className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="new-cat-type"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Tipe
                </label>
                <select
                  id="new-cat-type"
                  disabled={Boolean(editingCategory)}
                  value={catType}
                  onChange={(e) => setCatType(e.target.value as CategoryType)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base disabled:opacity-40"
                >
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-cat-group"
                  className="block font-ui text-xs font-medium opacity-75"
                >
                  Grup 50/30/20
                </label>
                <select
                  id="new-cat-group"
                  disabled={catType === "income"}
                  value={catGroup}
                  onChange={(e) => setCatGroup(e.target.value as BudgetGroup)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base disabled:opacity-40"
                >
                  <option value="needs">Kebutuhan (Needs)</option>
                  <option value="wants">Keinginan (Wants)</option>
                  <option value="savings">Tabungan &amp; Investasi</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeForm}
                disabled={catSubmitting}
                className="rounded-[25px] border border-ink-black bg-paper-white px-5 py-2.5 font-ui text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={catSubmitting}
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-6 py-2.5 font-ui text-sm font-semibold text-ink-black cursor-pointer disabled:opacity-50"
              >
                {catSubmitting
                  ? "Menyimpan..."
                  : editingCategory
                    ? "Simpan Perubahan"
                    : "Simpan Kategori"}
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
          if (pendingDelete.kind === "budget") {
            await removeBudget(pendingDelete.id);
          } else {
            await removeCategory(pendingDelete.id);
          }
        }}
        title={pendingDelete?.kind === "budget" ? "Hapus Batas Budget?" : "Hapus Kategori?"}
        itemName={pendingDelete?.label}
        description={
          pendingDelete?.kind === "budget"
            ? "Batas anggaran bulan ini akan dihapus. Riwayat transaksimu tidak ikut terhapus."
            : "Kategori custom ini akan dihapus dari daftar kategori. Transaksi lama tetap aman."
        }
      />
    </div>
  );
}
