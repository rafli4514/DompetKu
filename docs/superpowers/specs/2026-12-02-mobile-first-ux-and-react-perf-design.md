# Design Doc: Mobile-First UX, Responsive Layout & React Performance Overhaul (Opsi A)

**Date:** 2026-12-02
**Status:** Ready for User Approval (Builder Check Completed)
**Scope:** Mobile-first UX & responsive layout overhaul for DompetKu's primary shell and 3 highest-traffic pages (Dashboard, Manajemen Budget, Catat Duit / Transaksi), paired with targeted `react-best-practices` performance optimizations.

---

## 1. Intent & Why

DompetKu is heavily used on **mobile devices**, with users most frequently visiting **Dashboard**, **Manajemen Budget (`/budgets`)**, and **Catat Duit / Transaksi (`/transactions`)**, alongside occasional use on tablets and desktops.

Today, several layout and architectural frictions degrade the mobile & tablet experience:
1. **Budget is hidden in mobile navigation** under `Lainnya` (`AppShell.tsx`), despite being one of the top 3 daily views.
2. **Recording money takes too many taps/scrolls:** there is no thumb-zone `+ Catat` action accessible from any screen, and transaction/budget forms render inline mid-page, causing scroll displacement on small screens.
3. **Above-the-fold crowding on mobile (`< 430px`):** long Rupiah figures wrap mid-number in 2-column KPI grids; the 3-row chart control deck pushes charts below the fold; always-expanded transaction filter dropdowns push the ledger down; and in `/budgets`, the category bar chart sits above the actionable budget progress cards.
4. **Tablet (`768px–1023px`) dead space:** `sizeToColSpan` maps every widget (`sm`, `md`, `lg`, `full`) to `md:col-span-6` (100% single column), and the sidebar stays fixed at `240px` wide on `md`.
5. **React render & bundle overhead:** `WorkspaceProvider` passes a fresh unmemoized object literal (including volatile `toast`) to its provider on every render; heavy Recharts components are eagerly bundled in the initial client payload; `TransactionsView` filters synchronously on every search keystroke; and `CommandPalette` stays mounted even when closed.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **One-tap thumb-zone recording from anywhere on mobile:** Replace the mobile bottom nav with `Home · Kas · [+ Catat] · Budget · Lainnya`, where `+ Catat` opens a global `QuickRecordSheet` supporting both **Catat Cepat AI / Scan Struk** and **Manual Cepat**.
- **Above-the-fold clarity on mobile (`360px–430px`):** Prevent Rupiah mid-number wrapping, make chart toolbars horizontally scrollable single-line rails, reorder `/budgets` so budget progress cards come first, and make transaction filters collapsible with an active-count badge.
- **Proper tablet (`md`) & desktop (`lg+`) responsiveness:** Auto-rail sidebar (`76px`) on `md`, true 2-column widget pairing (`md:col-span-3`) for `sm`/`md` widgets on tablet, and balanced spacing across both **Eclipse** and **Fresh Lime** themes (Light & Dark).
- **Measurable React performance wins (`react-best-practices`):** Isolate volatile `toast` from `WorkspaceContext`, memoize provider values, code-split Recharts via `next/dynamic`, defer transaction search filtering with `useDeferredValue`, apply `content-visibility: auto` to ledger rows, and conditionally mount modal/palette components.

### Non-Goals
- Full redesign of secondary pages (`Accounts`, `Calendar`, `Investments`, `Planning`, `Debts`, `Recurring`, `Settings`) beyond benefits they automatically inherit from `AppShell`, `WorkspaceProvider`, `EclipseCharts`, and `globals.css`.
- Backend/database schema changes or new Supabase RPCs.
- Instant 1-Enter Quick-Add / Undo Toast / PWA / Voice Input (covered separately in `2026-12-01-instant-quick-add-and-friends-launch-design.md`).

### Anti-Goals
- Breaking dual-theme compatibility (**Eclipse** strict 3-color + **Fresh Lime** soft fintech) or Dark Mode / Privacy Mode.
- Breaking Next.js 16 `cacheComponents: true` prerendering or causing SSR hydration mismatches.
- Hiding core features behind confusing gestures or removing existing desktop capabilities (drag-and-drop dashboard layout, Split Bill, CSV export, keyboard shortcut `Ctrl+K`).

---

## 3. Constraints

- **Stack:** Next.js `16.4.6` (`cacheComponents: true`, Turbopack), React `19.3.0`, TypeScript, Tailwind CSS v4, Recharts `3.11.1`, `@dnd-kit/*`, Clerk `@clerk/nextjs@^7.10.11`, Supabase JS.
- **Themes & Typography:** Must work seamlessly in both `eclipse` and `fresh` palettes, Light & Dark modes, with `Plus Jakarta Sans` (`--font-ui`), `Outfit` (`--font-display`), and `JetBrains Mono` (`--font-mono-label`), preserving `tabular-nums` and `RupiahInput` live thousand separators.
- **Touch Accessibility:** Maintain `>= 44px` tap targets on coarse pointers (except explicitly marked `.compact-chip-btn` inside segmented controls) and respect `env(safe-area-inset-bottom)` on mobile sheets and bottom nav.
- **No `useEffect` hydration flickers:** Any viewport/storage-dependent UI must remain hydration-safe.

---

## 4. Approaches Considered

1. **Opsi A — Mobile-First Thumb-Zone Overhaul + React Perf *(Selected by User)***
   - Upgrades `AppShell` bottom nav + global `QuickRecordSheet`, re-architects mobile/tablet layouts on Dashboard, Budget, and Transaksi, and applies `react-best-practices` performance fixes.
   - *Trade-off:* Touches 7–8 core components, but delivers the biggest daily UX leap for mobile users while lifting app-wide responsiveness and render speed.
2. **Opsi B — Light Responsive Polish (No Global Bottom Sheet)**
   - Swaps `Invest` -> `Budget` in bottom nav and polishes typography/filters/React perf without a global `+ Catat` sheet.
   - *Trade-off:* Faster to ship, but recording an expense from Dashboard/Budget/Calendar still requires navigation or scrolling.
3. **Opsi C — Full 10-Page Sweep**
   - Opsi A plus redesigning all 7 secondary pages in one pass.
   - *Trade-off:* Highest regression surface and review overhead before validating the core mobile shell.

---

## 5. Detailed Design

### 5.1 Global Navigation & Thumb-Zone Shell (`src/components/AppShell.tsx`)

1. **Mobile Bottom Navigation (`< md`, 5 slots):**
   ```
   [ Home ]  [ Kas ]  [  + Catat  ]  [ Budget ]  [ Lainnya ]
   ```
   - `Home` -> `/dashboard`
   - `Kas` -> `/transactions`
   - **`+ Catat`** -> Elevated pill/circle button in the center (`bg-eclipse-green text-ink-black`), opens `QuickRecordSheet` modal/bottom sheet directly on the current page.
   - `Budget` -> `/budgets`
   - `Lainnya` -> Opens existing `moreDialogRef` bottom sheet, updated so `MOBILE_MORE_ITEMS` includes **Kalender**, **Investasi**, **Akun & CC**, **Rencana**, **Utang & Piutang**, **Berulang**, and **Pengaturan** (removing `Budget` since it moved to the primary bar, and moving `Kalender` & `Investasi` into `Lainnya` so zero routes are lost).
   - `isSecondaryMobileRoute` reflects the updated `MOBILE_MORE_ITEMS`.

2. **Tablet Auto-Rail Sidebar (`md` = `768px–1023px`, `lg+` = `>= 1024px`):**
   - At `md` (`< 1024px`), sidebar automatically renders in compact rail mode (`w-[76px]`) unless the user explicitly toggles it open for the current session; at `lg+`, it reads the persisted `dompetku_sidebar_collapsed` preference (default expanded `w-60 lg:w-64`).
   - Implementation call: derive effective collapse via a `useSyncExternalStore` media query (`(min-width: 64rem)`) or a single responsive state synchronized without SSR mismatch (SSR defaults to non-collapsed on `lg` and CSS `md:w-[76px] lg:w-60` handles initial paint before hydration, or keep CSS-first classes when user has no override so there is zero layout shift!).
   - Concrete CSS-first approach (zero FOUC):
     - Default (`sidebarOverride === null`): sidebar uses `md:w-[76px] lg:w-60 xl:w-64` and main content uses `md:pl-[76px] lg:pl-60 xl:pl-64`; labels inside sidebar use `hidden lg:inline` (and `hidden lg:flex` for expanded footer) when `sidebarOverride === null`.
     - Explicit user override (`"collapsed"` or `"expanded"` via toggle button, persisted in `localStorage` for `lg+` and session state on `md`): switches cleanly to the chosen width.
   - Also keep `max-w-[1240px]` on desktop `<main>` (up slightly from `1160px`) so wide monitors feel airy without stretching lines too long.

3. **Global `+ Catat` Trigger & Conditional Modals (`bundle-conditional`) *(Builder Call)*:**
   - Conditionally render `{cmdOpen ? <CommandPalette open onClose={() => setCmdOpen(false)} onOpenQuickRecord={() => setQuickRecordOpen(true)} /> : null}` so `CommandPalette` does not subscribe to workspace state or render DOM when closed (keep the `Ctrl+K` / `Cmd+K` keydown listener inside `AppShell` so keyboard shortcut still opens it instantaneously!).
   - Conditionally render `{quickRecordOpen ? <QuickRecordSheet onClose={() => setQuickRecordOpen(false)} /> : null}` — `quickRecordOpen` stays cleanly scoped inside `AppShell.tsx`.
   - **Entry points *(Our Call)*:** On mobile (`< md`), triggered via the center `+ Catat` button in the bottom nav. On tablet/desktop (`md+`), triggered via `CommandPalette` (`Ctrl+K` → "Catat Transaksi Cepat") so the minimal sidebar stays uncluttered, while Dashboard's `+ CATAT` link and `/transactions`'s `CATAT TRANSAKSI` button continue opening the full Transactions form (with Split Bill support).
   - Move `toast` banner reading to `useWorkspaceToast()` so toast show/hide only re-renders a tiny `<WorkspaceToastBanner />` component instead of the entire `AppShell`!

### 5.2 Global Quick-Record Bottom Sheet (`src/components/QuickRecordSheet.tsx`)

- **Presentation:** Bottom sheet on mobile (`items-end`, `rounded-t-[25px]`, `max-h-[90dvh]`, safe-area bottom padding, drag-handle bar indicator, Escape & backdrop click to close), centered dialog (`sm:items-center sm:max-w-lg sm:rounded-[25px]`) on `sm+`.
- **Two Modes (Segmented Switcher in sticky header):**
  1. **`MANUAL`** *(default — instant 0-latency offline/online entry with `RupiahInput`)*:
     - 3-type switch: `KELUAR` | `MASUK` | `TRANSFER`.
     - Large focal `RupiahInput` nominal field (`inputMode="numeric"`).
     - Akun Sumber (`sourceAccounts`, non-CC when Transfer) + Akun Tujuan (when Transfer, auto-swapping safely just like `TransactionsView`) OR Kategori (when Keluar/Masuk).
     - Merchant / Judul + Tanggal (defaults to today in `profile.timezone`) + Catatan opsional.
     - Primary sticky submit button (`SIMPAN TRANSAKSI`) — calls `addTransaction(...)` from `useWorkspace()`, closes sheet on success.
     - Footer helper link: `"Perlu Split Bill? Buka Form Lengkap →"` linking to `/transactions?action=new` and closing the sheet.
  2. **`AI & STRUK`**:
     - Renders `<SmartAiInput compact onSaved={onClose} />` (adding an optional `onSaved?: () => void` prop to `SmartAiInput` so confirming a draft automatically closes the bottom sheet!).
- **Builder decision left open:** Whether `MANUAL` or `AI & STRUK` is the default tab — spec picks `MANUAL` as default because manual entry works instantaneously on mobile without network round-trip, while `AI & STRUK` is 1 tap away in the header segmented tab.

### 5.3 Dashboard Layout & Chart Ergonomics (`DashboardCanvas.tsx`, `dashboard-layout.ts`, `EclipseCharts.tsx`)

1. **Tablet & Desktop 12-Column Grid (`src/lib/dashboard-layout.ts` & `DashboardCanvas.tsx`) *(Our Call)*:**
   - Upgrade the grid container in `DashboardCanvas.tsx` from `grid-cols-1 md:grid-cols-6 lg:grid-cols-12` to `grid-cols-1 md:grid-cols-12` and update `sizeToColSpan(size)`:
     - `sm`: `col-span-1 md:col-span-5 lg:col-span-4` (`~260px` on 768px tablet next to `76px` auto-rail; 1/3 on desktop)
     - `md`: `col-span-1 md:col-span-6 lg:col-span-6` (2-per-row on tablet & desktop)
     - `lg`: `col-span-1 md:col-span-7 lg:col-span-8` (`~365px` on 768px tablet, pairing `7 + 5 = 12` cleanly with `sm`!)
     - `full`: `col-span-1 md:col-span-12 lg:col-span-12` (full width on all screens)
   - With `DEFAULT_DASHBOARD_LAYOUT` unchanged (`recent_transactions` = `lg`, `accounts_strip` = `sm`), both pair into a single balanced `7 + 5 = 12` row on tablet with zero dead space and zero layout-version migration required.

2. **Mobile Hero KPI Strip & Inline Quick-Add Visibility (`DashboardCanvas.tsx` — `net_worth_kpi` & `quick_add_ai`):**
   - **Inline Quick-Add AI on Mobile *(User Decision #1)*:** Hide the inline `quick_add_ai` widget on mobile (`< md`, via `hidden md:block` on the widget wrapper when `!editMode`) so the Dashboard chart appears immediately above the fold without duplicating the center `+ Catat` bottom-nav button (which already houses both Manual and AI & Struk). When `editMode` is active, show a compact mobile placeholder note inside the widget shell so users can still reorder/toggle it cleanly; on `md+` (tablet/desktop), the inline `<SmartAiInput compact />` remains visible as usual.
   - Mobile (`< lg`) KPI Strip:
     - **Net Worth** spans full width (`col-span-2 lg:col-span-1`) as the focal spotlight card, showing Net Worth in `text-[clamp(1.5rem,6vw,2rem)]` + Likuid badge cleanly without mid-number word breaks.
     - **Pemasukan** & **Pengeluaran** sit side-by-side (`col-span-1`), with `text-[clamp(1.1rem,4.3vw,1.65rem)]` and `leading-tight` so even 9-digit Rupiah values (`Rp 125.000.000`) never split awkwardly across lines.
     - **Kewajiban** spans full width on `< sm` (`col-span-2 sm:col-span-2 lg:col-span-1`) in a clean compact horizontal row (Kewajiban on left, Investasi on right) on mobile, and reverts to a standard vertical KPI card on `lg+` (4-column row)!
   - Also keep `profile.full_name || profile.username` fallback clean in the greeting header.

3. **Compact Mobile Chart Controls (`EclipseCharts.tsx`):**
   - Add a `.no-scrollbar` utility in `globals.css` (`scrollbar-width: none; &::-webkit-scrollbar { display: none; }`).
   - In `CashflowBarChart`:
     - Row 1 (Timeframe + Chart Type): On mobile (`< sm`), put Timeframe (`Harian / Mingguan / Bulanan`) and Chart Type (`Time Series / Batang / Garis / Kombinasi`) in clean single-line horizontal scroll containers (`flex overflow-x-auto no-scrollbar`) instead of multi-line wrapping grids.
     - Row 2 (Series Filter `Keduanya / Pemasukan / Pengeluaran / Selisih`): Single-line horizontal scroll rail on mobile with `shrink-0` chips; compact legend inline or tucked neatly below.
     - Row 3 (Summary Strip): 2x2 compact grid (`p-2.5 sm:p-3.5`) with `text-[clamp(1rem,3.8vw,1.25rem)]` so Total Masuk, Total Keluar, Selisih, and Rata-rata stay tight and readable, leaving the chart (`h-56 sm:h-72`) visible without excessive vertical scrolling.
   - In `IncomeExpenseBreakdownChart` & `ExpenseByCategoryBarChart`: apply the same horizontal-scroll chip rail pattern on mobile (`< sm`) so header controls never wrap into awkward uneven rows.

4. **Dynamic Chart Loading (`bundle-dynamic-imports`):**
   - Create a thin client loader module `src/components/DynamicCharts.tsx` exporting `next/dynamic(..., { ssr: false, loading: ChartSkeleton })` wrappers for `CashflowBarChart`, `IncomeExpenseBreakdownChart`, `ExpenseByCategoryBarChart`, and `InvestmentPortfolioCharts`.
   - Use `DynamicCharts` in `DashboardCanvas.tsx`, `BudgetsView.tsx`, and `CalendarView.tsx` so Recharts (~150KB+) loads asynchronously with a stable height-matched skeleton (zero CLS!) and doesn't block initial mobile hydration.

### 5.4 Manajemen Budget Mobile-First UX (`src/components/BudgetsView.tsx`)

1. **Actionable-First Ordering on Mobile & Desktop:**
   - Order inside `tab === "budgets"`:
     1. **Compact Budget Summary Strip** (Total Anggaran hero `col-span-2 sm:col-span-1`, Terpakai, Sisa Anggaran — with `clamp()` font sizing and overall usage progress bar right inside the summary strip!).
     2. **Budget Progress Cards Grid** (`grid-cols-1 md:grid-cols-2`) — moved **ABOVE** the bar chart so mobile users immediately see every category's status (`AMAN / WASPADA / LEWAT BATAS`), remaining Rupiah amount (`Sisa Rp ...` or `Lebih Rp ...`), progress bar, quick **Ubah Batas** button, and **Detail** link!
     3. **Diagram Batang Pengeluaran per Kategori** (`ExpenseByCategoryBarChart` via `DynamicCharts`) cleanly positioned below the progress cards.
2. **Bottom Sheet Form (`<dialog>` / fixed overlay sheet):**
   - Clicking `ATUR BUDGET`, `Ubah` on an existing budget card (pre-fills category & existing limit!), or `TAMBAH KATEGORI` opens a clean mobile bottom sheet / desktop modal instead of expanding an inline form mid-page.
3. **React Performance (`js-index-maps`):**
   - Build `catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])` and use `catMap.get(b.category_id)` inside `monthBudgets.map(...)` instead of O(n) `categories.find(...)` per card.

### 5.5 Catat Duit / Transaksi Mobile-First UX (`src/components/TransactionsView.tsx`)

1. **Inline Quick-Add AI & Collapsible Mobile Filter Bar (`TransactionsView.tsx`):**
   - **Inline Quick-Add AI on Mobile *(User Decision #1)*:** Wrap `<SmartAiInput compact />` in `<div className="hidden md:block">` so mobile users get straight to the summary & ledger without duplicating the center `+ Catat` bottom-nav sheet (tablet & desktop keep the inline AI bar).
   - Search bar remains always visible at the top of the ledger card with a clear `×` button when non-empty.
   - Directly below search: a single-line horizontally scrollable **Jenis** pill rail (`Semua · Keluar · Masuk · Transfer`) + a compact **`Filter`** toggle button on `< sm` showing an active count badge (e.g. `FILTER (2)` when account or category filter is active).
   - Account & Category `<select>` dropdowns collapse behind the `Filter` button on mobile (`< sm`) and remain always visible in a 2-col/3-col row on `sm+`.
2. **Bottom Sheet Transaction Form (Add / Edit / Split Bill):**
   - When `showForm` is true (triggered by `CATAT TRANSAKSI`, `/transactions?action=new`, or clicking Edit on a row), render the form inside a responsive Bottom Sheet / Modal (`max-h-[90dvh] overflow-y-auto`, sticky header with title & close button, safe-area bottom padding) so users keep their exact scroll position in the ledger.
3. **Cleaner Mobile Ledger Rows:**
   - Top line of each row: compact type icon (`36px`), Merchant/Category title (truncated cleanly), and **right-aligned Amount** (`whitespace-nowrap font-bold`) on the SAME top row — eliminates the awkward second-row amount indent (`pl-12`) on mobile!
   - Second line: concise metadata (`Akun · Kategori · Tanggal`), Split Bill badge if applicable, and compact action buttons (`Struk`, `Edit`, `Hapus`) aligned neatly on the right.
4. **React Performance (`rerender-use-deferred-value`, `rendering-content-visibility`):**
   - Use `const deferredSearch = useDeferredValue(search)` inside `filteredTxs` `useMemo` so typing on mobile stays smooth even with hundreds of transactions.
   - Add CSS class `.ledger-row` (`content-visibility: auto; contain-intrinsic-size: auto 76px;`) in `globals.css` and apply it to `<li>` rows in `TransactionsView.tsx`.

### 5.6 React Context & Re-render Optimization (`src/components/WorkspaceProvider.tsx`)

1. **Separate Volatile Toast State (`rerender-split-combined-hooks`):**
   - Create a lightweight `WorkspaceToastContext` inside `WorkspaceProvider.tsx` holding `{ toast: string | null }` + export `useWorkspaceToast()`.
   - Keep `notify` stable via `useCallback` (using `toastTimerRef`) so components calling `notify` don't subscribe to `toast` changes!
   - Keep `toast` property on `WorkspaceContext` deprecated/removed OR check all usages of `toast` across `src/` so zero callers break (our recon will confirm only `AppShell.tsx` reads `toast`!).
2. **Memoize `WorkspaceContext.Provider` Value (`rerender-memo`):**
   - Wrap the context value object in `useMemo(...)` with explicit dependencies (all state slices + stable `useCallback` actions) so unrelated renders inside `WorkspaceProvider` never cascade to every consumer.
   - Note: ensure existing action handlers used in `value` are wrapped in `useCallback` or grouped cleanly via refs where appropriate without altering any business logic or Supabase/preview sync behavior.

---

## 6. Verification Plan

1. **Static & Build Checks:**
   - `npx tsc --noEmit` (0 errors)
   - `npm run lint` (0 errors, 0 warnings)
   - `npx next build` (all 22 routes compile & prerender cleanly with `cacheComponents: true`)
2. **Functional & Responsive Checks:**
   - Verify no horizontal overflow (`scrollWidth <= clientWidth`) on mobile (`375px`), tablet (`768px`), and desktop (`1280px`).
   - Verify bottom nav (`Home · Kas · + Catat · Budget · Lainnya`), `QuickRecordSheet` (Manual + AI tabs), Budget progress-first layout + edit sheet, Transaction collapsible filter + bottom sheet + compact row layout, and Theme switching (`Eclipse` & `Fresh Lime`, Light & Dark, Privacy Mode).
3. **React Performance Verification:**
   - Confirm `WorkspaceProvider` value is memoized and `toast` triggers don't re-render consumers.
   - Confirm `DynamicCharts` chunks Recharts via `next/dynamic` without hydration mismatch.

---

## 7. Left to the Builder

- Exact Tailwind utility classes for skeleton pulse dimensions in `DynamicCharts.tsx` matching chart heights (`h-64 sm:h-72`, `h-56`, `h-48`).
- Internal decomposition of `QuickRecordSheet.tsx` sub-sections and ARIA labels in Indonesian.
- Keeping any existing `WorkspaceProvider` public hook signature (`useWorkspace()`) backward-compatible if any other component reads `toast`.
