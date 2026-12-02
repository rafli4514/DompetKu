# Mobile-First UX, Responsive Layout & React Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a mobile-first thumb-zone navigation shell with global quick-recording, balanced tablet/desktop grids, cleaner mobile hierarchies on Dashboard, Manajemen Budget, and Catat Duit/Transaksi, and targeted React performance optimizations across DompetKu.

**Architecture:** Six self-contained tasks layered bottom-up: (1) global CSS utilities + `WorkspaceProvider` toast isolation & context memoization, (2) `DynamicCharts` Recharts code-splitting + compact mobile chart control rails in `EclipseCharts`, (3) global `QuickRecordSheet` + `SmartAiInput` `onSaved` callback, (4) `AppShell` mobile 5-slot thumb-zone nav, tablet auto-rail sidebar, `CommandPalette` lazy mount & quick-record action, (5) `DashboardCanvas` + `dashboard-layout` 12-column tablet grid & mobile KPI hero strip, (6) `BudgetsView` progress-first mobile layout + edit sheet and `TransactionsView` collapsible filter + bottom sheet + deferred search + `content-visibility`.

**Tech Stack:** Next.js 16.4.6 (`cacheComponents: true`, Turbopack), React 19.3.0, TypeScript, Tailwind CSS v4, Recharts 3.11.1, `@dnd-kit/*`, Lucide React, Clerk `@clerk/nextjs@^7.10.11`, Supabase JS.

**Spec:** `docs/superpowers/specs/2026-12-02-mobile-first-ux-and-react-perf-design.md`

## Global Constraints

- Dual themes (`eclipse` and `fresh`) + Light/Dark modes + Privacy Mode (`formatMoney` / `privacyMode`) must remain intact across every modified surface and chart.
- Typography stays on `Plus Jakarta Sans` (`--font-ui`), `Outfit` (`--font-display`), and `JetBrains Mono` (`--font-mono-label`) with `tabular-nums` preserved.
- Touch targets maintain `>= 44px` on coarse pointers (except `.compact-chip-btn` segmented chips) and mobile sheets/bottom nav respect `env(safe-area-inset-bottom)`.
- Zero SSR hydration mismatches; Next.js 16 `cacheComponents: true` production build (`npx next build`) must pass all 22 routes cleanly.
- All monetary inputs use `RupiahInput` with live Indonesian thousand separators; transfers enforce non-credit-card source accounts and auto-swap destination if source equals destination.
- No backend schema changes, no new RPCs, and no modifications to `.env*` files.

## Review Focus

1. **Zero-account or single-account user opens `QuickRecordSheet` and switches to `TRANSFER`:** must disable/block submission cleanly with a clear Indonesian message instead of crashing or submitting identical `account_id === to_account_id`.
2. **Toast notification fires while user is typing in `QuickRecordSheet`, `BudgetsView`, or `TransactionsView`:** isolating `toast` into `WorkspaceToastContext` must prevent parent/child form re-renders and keep focus & input values intact.
3. **Tablet viewport (`768px–1023px`) with default `DEFAULT_DASHBOARD_LAYOUT` (`recent_transactions` = `lg`, `accounts_strip` = `sm`) and auto-rail sidebar:** `7 + 5 = 12` row must fit without horizontal scroll overflow (`scrollWidth <= clientWidth`) and `sizeToColSpan` unit assertions must lock all 4 sizes.
4. **Mobile (`375px`) with 9-digit Rupiah amounts (`Rp 125.000.000`) and Dashboard `editMode` toggled on:** KPI numbers must not break mid-digit, and `quick_add_ai` must remain visible/editable as a compact placeholder in `editMode` while hidden in normal `< md` view.
5. **Rapid typing in `TransactionsView` search + active account/category filters + pagination on page > 1:** `useDeferredValue(search)` must not leave stale out-of-range page numbers or empty pages when results shrink.

---

## File Structure

- **Modify:** `src/app/globals.css` — add `.no-scrollbar` utility and `.ledger-row` (`content-visibility: auto; contain-intrinsic-size: auto 76px;`).
- **Modify:** `src/components/WorkspaceProvider.tsx` — split `WorkspaceToastContext` + export `useWorkspaceToast()`, memoize `WorkspaceContext.Provider` value.
- **Modify:** `src/components/EclipseCharts.tsx` — compact horizontally scrollable mobile control rails (`< sm`) and tight responsive summary strip for `CashflowBarChart`, `IncomeExpenseBreakdownChart`, and `ExpenseByCategoryBarChart`.
- **Create:** `src/components/DynamicCharts.tsx` — `next/dynamic` (`ssr: false`) wrappers with height-matched loading skeletons for all Recharts chart components.
- **Modify:** `src/components/SmartAiInput.tsx` — add optional `onSaved?: () => void` callback invoked after draft save succeeds.
- **Create:** `src/components/QuickRecordSheet.tsx` — responsive mobile bottom sheet / desktop centered dialog with `MANUAL` (Keluar/Masuk/Transfer + `RupiahInput`) and `AI & STRUK` (`SmartAiInput`) tabs.
- **Modify:** `src/components/CommandPalette.tsx` — add optional `onOpenQuickRecord?: () => void` prop and "Catat Transaksi Cepat" command item.
- **Modify:** `src/components/AppShell.tsx` — 5-slot mobile bottom nav (`Home · Kas · + Catat · Budget · Lainnya`), updated `MOBILE_MORE_ITEMS`, CSS-first tablet auto-rail sidebar, `WorkspaceToastBanner` using `useWorkspaceToast()`, and conditional mount of `CommandPalette` & `QuickRecordSheet`.
- **Modify:** `src/lib/dashboard-layout.ts` — update `sizeToColSpan` to 12-column `md` mapping (`sm: 5`, `md: 6`, `lg: 7`, `full: 12`).
- **Modify:** `src/components/DashboardCanvas.tsx` — `md:grid-cols-12`, mobile hero KPI strip with `clamp()` font sizing, `< md` hidden `quick_add_ai` (with editMode placeholder), and `DynamicCharts` usage.
- **Modify:** `src/components/BudgetsView.tsx` — progress cards above bar chart, `catMap` `Map` lookup, tap-to-edit budget prefill, bottom sheet form on mobile, and `DynamicCharts` usage.
- **Modify:** `src/components/CalendarView.tsx` — switch chart imports to `DynamicCharts`.
- **Modify:** `src/components/TransactionsView.tsx` — `hidden md:block` inline `SmartAiInput`, collapsible mobile filter bar with active count badge + quick type pill rail, bottom sheet add/edit form, compact single-top-row mobile ledger items with `.ledger-row`, and `useDeferredValue(search)`.

---

### Task 1: CSS Utilities + `WorkspaceProvider` Toast Isolation & Context Memoization

**Files:**
- Modify: `src/app/globals.css:295-315`
- Modify: `src/components/WorkspaceProvider.tsx:1-20,160-175,345-410,1815-1895`

**Interfaces:**
- Produces:
  - CSS utilities `.no-scrollbar` and `.ledger-row` in `src/app/globals.css`
  - `export function useWorkspaceToast(): string | null` from `src/components/WorkspaceProvider.tsx`
  - `WorkspaceContextValue` without volatile `toast` dependency triggering full-tree re-renders (or `toast` removed from `WorkspaceContextValue` once `AppShell` switches in Task 4 — keep `toast` optional/removed cleanly when Task 4 lands, or expose `useWorkspaceToast()` now and keep `toast` out of the memoized data provider).

- [ ] **Step 1: Add `.no-scrollbar` and `.ledger-row` utilities to `src/app/globals.css`**
  - `.no-scrollbar`: `scrollbar-width: none; -ms-overflow-style: none;` and `::-webkit-scrollbar { display: none; }`.
  - `.ledger-row`: `content-visibility: auto; contain-intrinsic-size: auto 76px;`.

- [ ] **Step 2: Split `WorkspaceToastContext` and memoize `WorkspaceContext.Provider` value in `src/components/WorkspaceProvider.tsx`**
  - Create `const WorkspaceToastContext = createContext<string | null>(null);` and export `useWorkspaceToast()` returning `useContext(WorkspaceToastContext)`.
  - Wrap `WorkspaceProvider` children in `<WorkspaceContext.Provider value={contextValue}><WorkspaceToastContext.Provider value={toast}>{children}</WorkspaceToastContext.Provider></WorkspaceContext.Provider>`.
  - Keep `toast` in `WorkspaceContextValue` temporarily only if needed, OR update `AppShell.tsx` toast consumer immediately via a tiny internal `<WorkspaceToastBanner />` using `useWorkspaceToast()` so `toast` is completely removed from `contextValue` dependencies!
  - Store latest action functions via stable `useCallback` or a single `actionsRef` pattern / `useMemo` over `[mode, profile, accounts, categories, transactions, budgets, goals, wishlist, investments, debts, debtPayments, recurringRules, telegramLink, dashboardLayout, privacyMode, togglePrivacyMode, formatMoney, notify, ...]` so `toast` updates never produce a new `contextValue` reference.

- [ ] **Step 3: Verify `tsc --noEmit` and `npm run lint`**
  - Run: `npx tsc --noEmit; if ($LASTEXITCODE -eq 0) { npm run lint }`
  - Expected: exit code 0.

---

### Task 2: `DynamicCharts` Code-Splitting + Mobile-Compact Chart Controls

**Files:**
- Modify: `src/components/EclipseCharts.tsx`
- Create: `src/components/DynamicCharts.tsx`

**Interfaces:**
- Consumes: `.no-scrollbar` from `src/app/globals.css`, all exports from `src/components/EclipseCharts.tsx`
- Produces:
  - `src/components/DynamicCharts.tsx` exporting:
    - `DynamicCashflowBarChart`
    - `DynamicIncomeExpenseBreakdownChart`
    - `DynamicExpenseByCategoryBarChart`
    - `DynamicInvestmentPortfolioCharts`
    each wrapped with `next/dynamic(..., { ssr: false, loading: ... })` and matching chart heights (`h-64 sm:h-72`, `h-56`, `h-60`, `h-52`) to prevent CLS.

- [ ] **Step 1: Compact mobile control rails in `src/components/EclipseCharts.tsx`**
  - In `CashflowBarChart`:
    - Make Row 1 (Timeframe + 6/12 bln + Chart Type) use `flex items-center gap-2 overflow-x-auto no-scrollbar` on `< sm` (`sm:flex-wrap sm:justify-between sm:overflow-visible`), with `shrink-0` on each segmented group and pill button.
    - Make Row 2 (Series Filter `KEDUANYA / PEMASUKAN / PENGELUARAN / SELISIH`) a single-line `overflow-x-auto no-scrollbar` rail on `< sm` with `shrink-0` chips.
    - Tighten Row 3 summary cards on mobile (`p-2.5 sm:p-3.5`, `text-[clamp(0.95rem,3.6vw,1.25rem)]`, `whitespace-nowrap`) and chart height `h-56 sm:h-72`.
  - In `IncomeExpenseBreakdownChart` and `ExpenseByCategoryBarChart`:
    - Convert header control groups to `flex items-center gap-2 overflow-x-auto no-scrollbar` with `shrink-0` pills on `< sm`.

- [ ] **Step 2: Create `src/components/DynamicCharts.tsx`**
  - Mark `"use client";`.
  - Implement clean Eclipse/Fresh-compatible `ChartSkeleton({ heightClass }: { heightClass: string })` using `rounded-[25px] border border-ink-black/20 bg-paper-white animate-pulse`.
  - Export `DynamicCashflowBarChart`, `DynamicIncomeExpenseBreakdownChart`, `DynamicExpenseByCategoryBarChart`, `DynamicInvestmentPortfolioCharts` via `next/dynamic` with `ssr: false`.

- [ ] **Step 3: Verify `tsc --noEmit` and `npm run lint`**
  - Run: `npx tsc --noEmit; if ($LASTEXITCODE -eq 0) { npm run lint }`
  - Expected: exit code 0.

---

### Task 3: Global `QuickRecordSheet` + `SmartAiInput` `onSaved` Hook

**Files:**
- Modify: `src/components/SmartAiInput.tsx:65,235-242`
- Create: `src/components/QuickRecordSheet.tsx`

**Interfaces:**
- Consumes: `useWorkspace()`, `RupiahInput`, `SmartAiInput`, `toLocalDateKey` from `@/lib/analytics`
- Produces:
  - `SmartAiInput({ compact?: boolean; onSaved?: () => void })`
  - `QuickRecordSheet({ onClose: () => void; initialMode?: "manual" | "ai" })`

- [ ] **Step 1: Add optional `onSaved?: () => void` prop to `SmartAiInput`**
  - Invoke `onSaved?.()` inside `handleConfirmSave` right after `setQuickText("")` on successful save.

- [ ] **Step 2: Create `src/components/QuickRecordSheet.tsx`**
  - Responsive sheet overlay (`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/60 p-0 sm:p-4`), clicking backdrop or pressing `Escape` calls `onClose()`.
  - Sheet panel (`w-full sm:max-w-lg rounded-t-[25px] sm:rounded-[25px] border-t-2 sm:border-2 border-ink-black bg-paper-white max-h-[90dvh] flex flex-col overflow-hidden`) with top mobile drag-handle indicator and sticky header containing:
    - Segmented tab switcher: `MANUAL` (default) | `AI & STRUK`
    - Close button (`X`, `aria-label="Tutup form catat cepat"`).
  - **`MANUAL` tab:**
    - 3-type switch: `KELUAR` | `MASUK` | `TRANSFER`.
    - Handle zero accounts (show clear prompt linking to `/accounts`) and single non-CC account on `TRANSFER` (show clear message `"Butuh minimal 2 akun aktif untuk transfer."` and disable submit — Review Focus #1).
    - Large focal `RupiahInput` (`autoFocus`), Akun Sumber + Akun Tujuan (with safe auto-swap when equal) or Kategori, Tanggal (today via `toLocalDateKey`), Merchant/Judul, Catatan opsional.
    - Sticky footer submit button with `pb-[max(1rem,env(safe-area-inset-bottom,0px))]` calling `addTransaction(...)` and calling `onClose()` on `res.ok`.
    - Subtle link `"Butuh Split Bill? Buka Form Lengkap →"` to `/transactions?action=new` (calls `onClose()` on click).
  - **`AI & STRUK` tab:**
    - Renders `<SmartAiInput compact onSaved={onClose} />` inside padded scrollable body.

- [ ] **Step 3: Verify `tsc --noEmit` and `npm run lint`**
  - Run: `npx tsc --noEmit; if ($LASTEXITCODE -eq 0) { npm run lint }`
  - Expected: exit code 0.

---

### Task 4: `AppShell` Thumb-Zone Bottom Nav, Tablet Auto-Rail Sidebar & Lazy `CommandPalette`

**Files:**
- Modify: `src/components/CommandPalette.tsx:35-100`
- Modify: `src/components/AppShell.tsx`

**Interfaces:**
- Consumes: `useWorkspaceToast()` from `WorkspaceProvider.tsx`, `QuickRecordSheet` from `QuickRecordSheet.tsx`
- Produces:
  - `CommandPalette({ open: boolean; onClose: () => void; onOpenQuickRecord?: () => void })`
  - 5-slot mobile bottom nav: `Home (/dashboard)`, `Kas (/transactions)`, `+ Catat (opens QuickRecordSheet)`, `Budget (/budgets)`, `Lainnya (sheet with Kalender, Investasi, Akun & CC, Rencana, Utang & Piutang, Berulang, Pengaturan)`.

- [ ] **Step 1: Add `onOpenQuickRecord` action to `CommandPalette.tsx`**
  - Accept optional `onOpenQuickRecord?: () => void`.
  - When provided, insert `"Catat Transaksi Cepat (Manual / AI / Struk)"` (`group: "AKSI CEPAT"`, `Plus` icon) as the first item; running it calls `onClose()` then `onOpenQuickRecord()`.

- [ ] **Step 2: Upgrade `AppShell.tsx`**
  - Extract `<WorkspaceToastBanner />` reading `useWorkspaceToast()` so `AppShell` does not re-render when `toast` changes.
  - Update `MOBILE_PRIMARY_TABS` / mobile bottom nav to render the 5 slots:
    - Left 2: `Home` (`/dashboard`), `Kas` (`/transactions`)
    - Center: elevated **`+ Catat`** button (`bg-eclipse-green text-ink-black border border-ink-black font-bold`, opens `QuickRecordSheet`)
    - Right 2: `Budget` (`/budgets`), `Lainnya` (opens `moreDialogRef`)
  - Update `MOBILE_MORE_ITEMS`: remove `Budget`, add `Kalender` (`/calendar`) and `Investasi` (`/investments`) at the top alongside `Akun & CC`, `Rencana`, `Utang & Piutang`, `Berulang`, `Pengaturan`.
  - Implement CSS-first tablet auto-rail sidebar:
    - Track `sidebarOverride: "collapsed" | "expanded" | null` (starts `null` on SSR; reads stored `"1"` / `"0"` for `lg+` only on mount, leaving `md` in `76px` auto-rail by default).
    - When `sidebarOverride === null`: `<aside>` uses `md:w-[76px] lg:w-60 xl:w-64`, content wrapper uses `md:pl-[76px] lg:pl-60 xl:pl-64`, and text labels/expanded footer toggle cleanly via `hidden lg:inline` / `hidden lg:flex` + `lg:hidden` rail footer.
    - When user explicitly clicks collapse/expand toggle: applies explicit width/rail state cleanly.
    - Update main content container to `max-w-[1240px]`.
  - Conditionally mount `{cmdOpen ? <CommandPalette open onClose={() => setCmdOpen(false)} onOpenQuickRecord={() => setQuickRecordOpen(true)} /> : null}` and `{quickRecordOpen ? <QuickRecordSheet onClose={() => setQuickRecordOpen(false)} /> : null}`.

- [ ] **Step 3: Verify `tsc --noEmit` and `npm run lint`**
  - Run: `npx tsc --noEmit; if ($LASTEXITCODE -eq 0) { npm run lint }`
  - Expected: exit code 0.

---

### Task 5: `DashboardCanvas` & `dashboard-layout` Tablet 12-Col Grid, Mobile KPI Hero & Dynamic Charts

**Files:**
- Modify: `src/lib/dashboard-layout.ts:203-214`
- Modify: `src/components/DashboardCanvas.tsx`
- Modify: `src/components/CalendarView.tsx:20,775-810`

**Interfaces:**
- Consumes: `DynamicCashflowBarChart`, `DynamicIncomeExpenseBreakdownChart` from `src/components/DynamicCharts.tsx`
- Produces:
  - `sizeToColSpan(size: WidgetSize): string` returning `md:col-span-5 | md:col-span-6 | md:col-span-7 | md:col-span-12` (so `lg + sm = 7 + 5 = 12` on tablet).

- [ ] **Step 1: Write & run unit test for `sizeToColSpan` tablet & desktop column sums**
  - Write scratch test verifying:
    - `sizeToColSpan("sm")` includes `md:col-span-5` and `lg:col-span-4`
    - `sizeToColSpan("md")` includes `md:col-span-6` and `lg:col-span-6`
    - `sizeToColSpan("lg")` includes `md:col-span-7` and `lg:col-span-8`
    - `sizeToColSpan("full")` includes `md:col-span-12` and `lg:col-span-12`
  - Run with `npx tsx` -> expected FAIL before edit.

- [ ] **Step 2: Update `sizeToColSpan` in `src/lib/dashboard-layout.ts` and re-run test**
  - Implement exact 12-col `md` and `lg` spans; re-run `npx tsx` test -> expected PASS.

- [ ] **Step 3: Upgrade `DashboardCanvas.tsx` and switch `CalendarView.tsx` to `DynamicCharts`**
  - In `DashboardCanvas.tsx`:
    - Change widget grid from `md:grid-cols-6 lg:grid-cols-12` to `grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-stretch`.
    - Replace `CashflowBarChart` / `IncomeExpenseBreakdownChart` imports with `DynamicCashflowBarChart` / `DynamicIncomeExpenseBreakdownChart`.
    - Upgrade `net_worth_kpi` for mobile hero ergonomics:
      - Net Worth: `col-span-2 lg:col-span-1`, amount `text-[clamp(1.45rem,5.8vw,1.9rem)] whitespace-nowrap` (Review Focus #4).
      - Pemasukan & Pengeluaran: `col-span-1`, amount `text-[clamp(1.05rem,4.1vw,1.65rem)] whitespace-nowrap`.
      - Kewajiban: `col-span-2 lg:col-span-1`, horizontal compact flex layout on `< lg` (Kewajiban left, Investasi right) and vertical KPI card on `lg+`.
    - Hide `quick_add_ai` on mobile (`< md`) when `!editMode` (apply `hidden md:block` to `SortableWidgetShell` when `widget.id === "quick_add_ai" && !editMode`), and inside `editMode` render a crisp mobile note (`"Tersembunyi di layar HP — gunakan tombol + Catat di bawah"`) below `< md` so users can still reorder/toggle it cleanly (Review Focus #4).
    - Fix greeting fallback to `profile.full_name || profile.username`.
  - In `CalendarView.tsx`:
    - Replace eager `CashflowBarChart` / `IncomeExpenseBreakdownChart` with `DynamicCashflowBarChart` / `DynamicIncomeExpenseBreakdownChart`.

- [ ] **Step 4: Verify `tsc --noEmit` and `npm run lint`**
  - Run: `npx tsc --noEmit; if ($LASTEXITCODE -eq 0) { npm run lint }`
  - Expected: exit code 0.

---

### Task 6: `BudgetsView` Progress-First Mobile Layout & `TransactionsView` Collapsible Filters + Bottom Sheet + Deferred Search

**Files:**
- Modify: `src/components/BudgetsView.tsx`
- Modify: `src/components/TransactionsView.tsx`

**Interfaces:**
- Consumes: `DynamicExpenseByCategoryBarChart` from `src/components/DynamicCharts.tsx`, `.no-scrollbar` and `.ledger-row` from `src/app/globals.css`
- Produces: Mobile-first `BudgetsView` and `TransactionsView` with bottom-sheet forms, collapsible mobile filters, `useDeferredValue` search, and `Map` category lookup.

- [ ] **Step 1: Upgrade `BudgetsView.tsx`**
  - Replace eager `ExpenseByCategoryBarChart` with `DynamicExpenseByCategoryBarChart`.
  - Add `catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])` and replace `categories.find(...)` inside `monthBudgets.map(...)`.
  - Reorder `tab === "budgets"`:
    1. Compact Budget Summary Strip (with `clamp()` anti-wrap typography + overall budget usage progress bar).
    2. **Budget Progress Cards Grid** FIRST (`grid-cols-1 md:grid-cols-2`), showing remaining/over-budget Rupiah (`Sisa Rp ...` / `Lebih Rp ...`), plus a quick **Ubah** button on each card that opens the budget sheet pre-filled with that category & current limit.
    3. **Diagram Batang Pengeluaran** (`DynamicExpenseByCategoryBarChart`) below the progress cards.
  - Move both `Atur Budget` and `Tambah Kategori` forms (`showForm`) into a responsive Bottom Sheet (`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/60`) with sticky header, safe-area padding, backdrop/Escape close.

- [ ] **Step 2: Upgrade `TransactionsView.tsx`**
  - Hide inline `<SmartAiInput compact />` on mobile (`<div className="hidden md:block"><SmartAiInput compact /></div>`).
  - Wrap `search` with `const deferredSearch = useDeferredValue(search);` and use `deferredSearch` inside `filteredTxs` `useMemo`; clamp `safePage = Math.min(page, totalPages)` (already exists — verify pagination never shows an empty out-of-range page, Review Focus #5).
  - Add quick 1-tap horizontal scrollable **Jenis** pill rail (`SEMUA · KELUAR · MASUK · TRANSFER`) + collapsible mobile **`FILTER`** toggle button showing active count badge (`(filterAccount ? 1 : 0) + (filterCategory ? 1 : 0)`), revealing Account & Category selects on `< sm` when toggled (always visible on `sm+`), plus clear `×` button inside search input.
  - Render Add/Edit/Split Bill form (`showForm`) inside a responsive Bottom Sheet (`fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-black/60`) with `max-h-[92dvh] overflow-y-auto`, sticky header, and safe-area bottom padding.
  - Tighten mobile ledger rows (`<li>` with `.ledger-row` class): place icon, truncated title, and right-aligned `whitespace-nowrap` amount on the top line; place metadata + Split badge + compact action buttons cleanly on the second line so rows fit compactly on 360px–430px screens.
  - Tighten summary strip typography with `clamp()` so large filtered amounts never wrap mid-digit.

- [ ] **Step 3: Full Final Verification (`tsc`, `lint`, `next build`, unit assertions)**
  - Run: `npx tsc --noEmit; if ($LASTEXITCODE -eq 0) { npm run lint }; if ($LASTEXITCODE -eq 0) { npx next build }`
  - Expected: All 3 pass with exit code 0 (22/22 Next.js routes cleanly built).

---

## Self-Review Check
- **Spec coverage:** Every item from Sections 5.1–5.6 (`AppShell`, `QuickRecordSheet`, `DashboardCanvas`, `dashboard-layout`, `EclipseCharts`, `DynamicCharts`, `BudgetsView`, `TransactionsView`, `WorkspaceProvider`, `globals.css`) maps 1-to-1 to Tasks 1–6.
- **Type consistency:** `useWorkspaceToast()`, `DynamicCashflowBarChart`, `DynamicIncomeExpenseBreakdownChart`, `DynamicExpenseByCategoryBarChart`, `DynamicInvestmentPortfolioCharts`, `SmartAiInput.onSaved`, `CommandPalette.onOpenQuickRecord`, `QuickRecordSheet.onClose` match across all tasks.
- **Review Focus pinned:** All 5 failure modes are explicitly verified inside Tasks 1, 3, 5, and 6.
