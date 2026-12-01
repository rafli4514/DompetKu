"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { computeMonthlyAnalytics, toLocalDateKey } from "@/lib/analytics";
import {
  BUDGET_GROUP_LABELS,
  type BudgetGroup,
  type CategoryType,
} from "@/types/finance";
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

  // Category form state
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<CategoryType>("expense");
  const [catGroup, setCatGroup] = useState<BudgetGroup>("wants");
  const [catError, setCatError] = useState<string | null>(null);

  const totalBudgetLimit = monthBudgets.reduce((acc, b) => acc + b.limit_amount, 0);
  const totalBudgetSpent = monthBudgets.reduce(
    (acc, b) => acc + (spentMap.get(b.category_id) ?? 0),
    0
  );

  const handleSaveBudget = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const limitNum = Math.round(Number(budgetLimit.replace(/[^\d]/g, "")));
    if (!budgetCatId || limitNum <= 0) return;
    await saveBudget({
      category_id: budgetCatId,
      period_month: periodFirst,
      limit_amount: limitNum,
    });
    setBudgetLimit("");
    setShowForm(false);
  };

  const handleAddCategory = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCatError(null);
    if (!catName.trim()) return;
    const res = await addCategory({
      name: catName,
      type: catType,
      budget_group: catType === "expense" ? catGroup : null,
    });
    if (!res.ok) {
      setCatError(res.error ?? "Gagal membuat kategori.");
      return;
    }
    setCatName("");
    setShowForm(false);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.18em]">
            ANGGARAN ({activeMonth}) &amp; KATEGORI 50/30/20
          </p>
          <h1 className="mt-1 font-display eclipse-page-title font-light">
            Budget &amp; Kategori
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] text-ink-black cursor-pointer hover:shadow-[inset_0_0_0_1px_#000000]"
        >
          {showForm ? <X size={15} strokeWidth={1.75} /> : <Plus size={15} strokeWidth={1.75} />}
          {showForm
            ? "TUTUP FORM"
            : tab === "budgets"
              ? "ATUR BUDGET"
              : "TAMBAH KATEGORI"}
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
            setShowForm(false);
          }}
          className={`rounded-[25px] border border-ink-black px-3 sm:px-4 py-2 font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
            tab === "budgets"
              ? "bg-eclipse-green text-ink-black font-bold"
              : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
          }`}
        >
          BUDGET ({monthBudgets.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "categories"}
          onClick={() => {
            setTab("categories");
            setShowForm(false);
          }}
          className={`rounded-[25px] border border-ink-black px-3 sm:px-4 py-2 font-mono-label text-[10px] sm:text-[11px] uppercase tracking-[0.1em] cursor-pointer transition-colors ${
            tab === "categories"
              ? "bg-eclipse-green text-ink-black font-bold"
              : "bg-paper-white text-ink-black hover:bg-eclipse-green/35"
          }`}
        >
          KATEGORI ({categories.length})
        </button>
      </div>

      {tab === "budgets" && (
        <div className="space-y-5 sm:space-y-6">
          {/* Compact Budget Summary (2+1 on mobile) */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            <div className="col-span-2 sm:col-span-1 rounded-[25px] border border-ink-black bg-eclipse-green p-4 sm:p-5 min-w-0">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                TOTAL ANGGARAN
              </p>
              <p className="mt-1.5 font-ui text-2xl sm:text-3xl font-bold leading-none break-words">
                {formatMoney(totalBudgetLimit)}
              </p>
            </div>
            <div className="rounded-[25px] border border-ink-black bg-paper-white p-4 sm:p-5 min-w-0">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                TERPAKAI
              </p>
              <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
                {formatMoney(totalBudgetSpent)}
              </p>
            </div>
            <div className="rounded-[25px] border border-ink-black bg-ink-black p-4 sm:p-5 text-paper-white min-w-0">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.14em]">
                SISA ANGGARAN
              </p>
              <p className="mt-1.5 font-ui text-xl sm:text-3xl font-bold leading-none break-words">
                {formatMoney(totalBudgetLimit - totalBudgetSpent)}
              </p>
            </div>
          </section>

          {/* On-Demand Budget Form */}
          {showForm && (
            <form
              onSubmit={handleSaveBudget}
              className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 grid grid-cols-1 gap-4 md:grid-cols-4 items-end"
            >
              <div className="md:col-span-2">
                <label
                  htmlFor="b-cat"
                  className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
                >
                  KATEGORI PENGELUARAN
                </label>
                <select
                  id="b-cat"
                  value={budgetCatId}
                  onChange={(e) => setBudgetCatId(e.target.value)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.budget_group ? BUDGET_GROUP_LABELS[c.budget_group] : "WANTS"})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="b-limit"
                  className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
                >
                  BATAS BULANAN (IDR)
                </label>
                <RupiahInput
                  id="b-limit"
                  required
                  value={budgetLimit}
                  onValueChange={setBudgetLimit}
                  placeholder="Contoh: 1.500.000"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base font-bold"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] cursor-pointer"
              >
                <Plus size={15} strokeWidth={1.75} /> SIMPAN BUDGET
              </button>
            </form>
          )}

          {/* Budget Progress Cards */}
          {monthBudgets.length === 0 ? (
            <div className="rounded-[25px] border border-dashed border-ink-black p-10 text-center">
              <p className="font-ui text-lg">
                Belum ada batas anggaran bulan ini. Klik <strong>ATUR BUDGET</strong> untuk mulai.
              </p>
            </div>
          ) : (
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {monthBudgets.map((b) => {
                const cat = categories.find((c) => c.id === b.category_id);
                const spent = spentMap.get(b.category_id) ?? 0;
                const pct = Math.round((spent / Math.max(1, b.limit_amount)) * 100);
                const isOver = pct >= 100;
                const isWarn = pct >= 80 && pct < 100;

                return (
                  <article
                    key={b.id}
                    className={`rounded-[25px] border p-5 ${
                      isOver
                        ? "border-2 border-dashed border-ink-black bg-paper-white"
                        : "border-ink-black bg-paper-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block rounded-[25px] border border-ink-black px-2.5 py-0.5 font-mono-label text-[10px] uppercase tracking-[0.12em] ${
                            isOver
                              ? "bg-ink-black text-paper-white"
                              : isWarn
                                ? "bg-eclipse-green text-ink-black"
                                : "bg-paper-white text-ink-black"
                          }`}
                        >
                          {isOver ? "LEWAT BATAS" : isWarn ? "WASPADA" : "AMAN"} · {pct}%
                        </span>
                        <h2 className="mt-1.5 font-ui text-2xl font-bold">
                          {cat?.name ?? "Kategori"}
                        </h2>
                      </div>

                      <button
                        type="button"
                        onClick={() => void removeBudget(b.id)}
                        aria-label={`Hapus budget ${cat?.name ?? ""}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[25px] border border-ink-black hover:bg-ink-black hover:text-paper-white cursor-pointer"
                      >
                        <Trash2 size={13} strokeWidth={1.5} />
                      </button>
                    </div>

                    <div className="mt-3.5 h-3 w-full overflow-hidden rounded-[25px] border border-ink-black bg-paper-white">
                      <div
                        className={`h-full transition-all ${
                          isOver ? "bg-ink-black" : "bg-eclipse-green border-r border-ink-black"
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between font-ui text-base">
                      <span>
                        <strong>{formatMoney(spent)}</strong> / {formatMoney(b.limit_amount)}
                      </span>
                      <Link
                        href={`/transactions?categoryId=${b.category_id}&type=expense`}
                        className="font-mono-label text-[10px] uppercase underline underline-offset-4"
                      >
                        DETAIL
                      </Link>
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      )}

      {tab === "categories" && (
        <div className="space-y-5">
          {catError && (
            <div className="rounded-[25px] border-2 border-dashed border-ink-black p-3.5 font-ui text-base font-bold">
              {catError}
            </div>
          )}

          {showForm && (
            <form
              onSubmit={handleAddCategory}
              className="rounded-[25px] border-2 border-ink-black bg-paper-white p-5 grid grid-cols-1 gap-4 md:grid-cols-4 items-end"
            >
              <div>
                <label
                  htmlFor="new-cat-name"
                  className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
                >
                  NAMA KATEGORI
                </label>
                <input
                  id="new-cat-name"
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Contoh: Kopi & Nongkrong"
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black px-4 py-2.5 font-ui text-base"
                />
              </div>

              <div>
                <label
                  htmlFor="new-cat-type"
                  className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
                >
                  TIPE
                </label>
                <select
                  id="new-cat-type"
                  value={catType}
                  onChange={(e) => setCatType(e.target.value as CategoryType)}
                  className="mt-1.5 w-full rounded-[25px] border border-ink-black bg-paper-white px-4 py-2.5 font-ui text-base"
                >
                  <option value="expense">Pengeluaran</option>
                  <option value="income">Pemasukan</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-cat-group"
                  className="block font-mono-label text-[11px] uppercase tracking-[0.14em]"
                >
                  GRUP 50/30/20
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

              <button
                type="submit"
                className="rounded-[25px] border border-ink-black bg-eclipse-green px-5 py-2.5 font-ui text-sm font-medium uppercase tracking-[0.1em] cursor-pointer"
              >
                SIMPAN KATEGORI
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 space-y-3">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
                KATEGORI PENGELUARAN
              </p>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => c.type === "expense")
                  .map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-paper-white px-3.5 py-1.5 font-ui text-base"
                    >
                      <strong>{c.name}</strong>
                      <span className="font-mono-label text-[9px] uppercase opacity-75">
                        {c.budget_group ?? "WANTS"}
                      </span>
                      {!c.is_default && (
                        <button
                          type="button"
                          onClick={() => void removeCategory(c.id)}
                          aria-label={`Hapus kategori ${c.name}`}
                          className="hover:bg-eclipse-green rounded-full p-0.5 cursor-pointer"
                        >
                          <Trash2 size={12} strokeWidth={1.5} />
                        </button>
                      )}
                    </span>
                  ))}
              </div>
            </section>

            <section className="rounded-[25px] border border-ink-black bg-paper-white p-5 space-y-3">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.16em]">
                KATEGORI PEMASUKAN
              </p>
              <div className="flex flex-wrap gap-2">
                {categories
                  .filter((c) => c.type === "income")
                  .map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-2 rounded-[25px] border border-ink-black bg-eclipse-green px-3.5 py-1.5 font-ui text-base"
                    >
                      <strong>{c.name}</strong>
                      {!c.is_default && (
                        <button
                          type="button"
                          onClick={() => void removeCategory(c.id)}
                          aria-label={`Hapus kategori ${c.name}`}
                          className="hover:bg-paper-white rounded-full p-0.5 cursor-pointer"
                        >
                          <Trash2 size={12} strokeWidth={1.5} />
                        </button>
                      )}
                    </span>
                  ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
