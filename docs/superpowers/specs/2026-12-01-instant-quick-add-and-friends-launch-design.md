# DompetKu — Instant Quick-Add, Thousand-Separator Inputs & Close-Friends Launch Design

**Date:** 2026-12-01  
**Status:** Draft (pending user approval)  
**Target Stack:** Next.js 16.4 (`cacheComponents: true`) · React 19 · TypeScript · Tailwind CSS v4 · Clerk v7 (`@clerk/nextjs`) · Supabase PostgreSQL (Option A — Clerk Native Third-Party Auth)

---

## 1. Intent & Why

DompetKu v1 already implements core personal finance tracking (multi-account + credit cards, transactions, split bills, calendar/charts, budgets, planning, investments, debts, recurring rules, and Clerk + Supabase persistence). The user now wants to **deploy DompetKu online and share it with close friends** for everyday use.

Two real friction points stand between the current codebase and daily adoption by friends:
1. **Recording daily expenses still feels too slow:** Typing `kopi 10000` in `SmartAiInput` currently makes a server round-trip to `/api/ai/quick-add` and opens a confirmation form requiring a second click. Friends also cannot enter quick transactions from `Ctrl+K` or from a mobile floating action button, nor enter multiple items at once.
2. **Reading and typing Rupiah amounts is error-prone:** All 14 Rupiah inputs across the app show raw unformatted digits (`1000000` instead of `1.000.000`), making extra or missing zeros easy to miss.
3. **Production/close-friends polish gaps:** No PWA manifest/icons for phone home screens, no first-run onboarding when a friend lands on 4 empty `Rp 0` wallets, no branded error/404 recovery screens, `/api/investments/prices` lacks Clerk auth protection, and Clerk dev settings currently require a 15-character password and mandatory username.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **One-Enter Instant Recording:** Typing `kopi 10000` (or `kopi 10rb, parkir 2rb gopay kemarin`) parses locally in 0ms with a live preview and saves immediately on Enter, with a 5-second **Undo** action in the toast.
- **Readable Rupiah Inputs Everywhere:** Every Rupiah input across DompetKu formats digits with a dot every 3 digits (`1.000`, `10.000`, `1.500.000`) live as the user types, including standalone numbers ≥ 4 digits inside Quick-Add text boxes.
- **Accessible Input Anywhere:** Quick-Add works from Dashboard, `Ctrl+K` Command Palette, and a mobile floating `+` button, plus optional browser voice input (`id-ID`) and auto-learned 1-tap frequent presets.
- **Close-Friends Launch Ready:** Friends can sign up freely via link (Google or Email, 8-char min password, username optional), install DompetKu to their phone home screen as a PWA, set initial wallet balances + payday in 30 seconds on first visit, and see clean Eclipse error/not-found recovery pages if anything fails.

### Non-Goals
- Hosting or deploying a 24/7 n8n + Telegram Bot server (deferred; existing receipt/n8n fallback continues to work when configured).
- Custom multi-currency or decimal Rupiah support (v1 remains integer `IDR`).
- Invite-only gating or Organizations/shared wallets (user chose open sign-up via link for close friends).

### Anti-Goals
- **Breaking Eclipse Visual Discipline (`DESIGN.md`):** No colors outside `#000000`, `#ffffff`, `#a1fea0`; no radii outside `25px`/`100px`; no drop shadows on normal cards.
- **Wasting AI Quota on Simple Local Text:** Simple Quick-Add text must not call `/api/ai/quick-add` or consume the 30/day `ai_usage_logs` quota unless the user explicitly triggers AI parsing or uploads a receipt photo.
- **Silent Wrong Saves Without Escape Hatch:** Instant 1-Enter saves must always show what was saved (merchant, formatted amount, account) with a working 1-click Undo button that deletes the just-created transaction(s) atomically via `removeTransaction`.
- **Cursor Jumping or Corrupted Values in Formatted Inputs:** Typing or deleting digits in the middle of a formatted Rupiah input must never jump the cursor unpredictably or submit `NaN`/dotted strings to Supabase.
- **Breaking `next build` under `cacheComponents: true`:** All Clerk auth reads and dynamic components must remain properly wrapped in `<Suspense>` / `ClerkUserAvatar`.

---

## 3. Constraints

- **Framework:** Next.js `16.4.6` with `cacheComponents: true` and `partialPrefetching: true` (`next.config.ts`).
- **Auth & DB:** Clerk `@clerk/nextjs` v7 (`src/proxy.ts` bare `clerkMiddleware()`, per-resource `await auth()` / `await auth.protect()`), Supabase Option A (`text` `user_id` via `public.clerk_user_id()`, atomic balance mutations via `rpc_record_transaction` / `rpc_delete_transaction`).
- **Zero Extra Paid APIs:** Instant parsing, frequent presets, and voice input (`SpeechRecognition` / `webkitSpeechRecognition`) run purely client-side with zero external API keys.
- **Environment Hygiene:** Never commit or expose secret keys (`CLERK_SECRET_KEY`, Supabase secret keys); `.env.local` stays gitignored.

---

## 4. Approaches Considered

1. **Approach 1 — Instant Quick-Add Only (Web):** Upgrade parser, `SmartAiInput`, `CommandPalette`, mobile FAB, voice input, presets, and `RupiahInput`, without deployment/onboarding polish. *Trade-off:* Fastest to ship, but leaves PWA, new-friend onboarding, `/api/investments/prices` auth, and error pages unfinished before sharing the link.
2. **Approach 2 — Chat-First Telegram Auto-Save:** Build instant saving primarily through n8n + Telegram Bot. *Trade-off:* Zero browser opens for friends, but requires 24/7 n8n hosting and Gemini API keys before friends can use it.
3. **Approach 3 — Instant Quick-Add + Thousand-Separator Inputs + Close-Friends Launch Package *(Picked by user)*:** Combines Approach 1 with PWA manifest/icons, first-run onboarding card, `/api/investments/prices` auth protection, Eclipse `error.tsx`/`not-found.tsx`, and open-link Clerk auth settings. *Trade-off:* Slightly broader scope, but delivers a complete, deployable experience for close friends in one cohesive milestone.

---

## 5. Detailed Design

### 5.1 Thousand-Separator Formatting (`1.000`, `10.000`, `1.500.000`)

**Decided by user:** Every 3 digits displays a `.` separator (`1000` → `1.000`) so amounts are immediately readable.

- **Shared Formatting Utilities (`src/lib/format.ts`):**
  - `formatThousandsID(value: number | string): string` — strips non-digits, removes leading zeros (keeping `"0"` if explicitly zero only when allowed), inserts `.` every 3 digits from the right (`"10000"` → `"10.000"`).
  - `parseRupiahDigits(formatted: string): number` — strips non-digits and returns an integer (`0` if empty).
  - `formatInlineNumbersInText(text: string): string` — formats standalone integer tokens of **4+ digits** inside natural-language Quick-Add input (`kopi 10000` → `kopi 10.000`, `makan 150000 gopay` → `makan 150.000 gopay`) while leaving shorthand tokens (`10rb`, `1,5jt`, `25k`), dates (`2026-12-01` or `12/11`), and short numbers (`2 hari lalu`, `3x`) untouched.
- **Reusable Component (`src/components/RupiahInput.tsx`):**
  - Renders `<input type="text" inputMode="numeric" ... />` showing formatted thousands (`1.500.000`) while exposing numeric string or integer state cleanly to parent forms.
  - Preserves caret position on edit by counting digits before the cursor before re-formatting and restoring the cursor after the same digit count.
  - Applied to all **14 Rupiah inputs** across:
    - `AccountsView.tsx` (initial balance, credit card limit)
    - `TransactionsView.tsx` (transaction amount, split-bill share amounts)
    - `BudgetsView.tsx` (monthly budget limit)
    - `PlanningView.tsx` (manual emergency fund target, goal target, goal contribution, wishlist estimated price)
    - `InvestmentsView.tsx` (initial investment amount, buy/sell/valuation amount)
    - `DebtsView.tsx` (debt/receivable total amount, payment amount)
    - `RecurringView.tsx` (recurring rule amount)
    - `SmartAiInput.tsx` (editable draft confirmation amount)
  - Non-currency numeric inputs (billing day `1–31`, due day `1–31`, payday `1–28`, emergency fund months `1–24`, 50/30/20 percentages, investment units with decimals) remain plain numeric inputs without thousand dots.

---

### 5.2 Zero-Friction Instant Quick-Add

**Decided by user:** Typing `kopi 10000` should immediately record the transaction without friction, alongside helpful advanced shortcuts.  
**Proposer calls (clearly marked for confirmation):**
- *Proposer call 1 (Local-first + conditional AI fallback):* Parse text locally in 0ms first. Expose a server-derived boolean `aiWebhookEnabled` on `WorkspaceSnapshot` (true only when `N8N_AI_WEBHOOK_URL` and `N8N_WEBHOOK_SECRET` are configured with real values). When `aiWebhookEnabled` is `true`, unparseable text offers a `"Tanya AI"` button calling `/api/ai/quick-add`; when `false`, show an inline syntax hint (e.g. `"Contoh: kopi 10.000 gopay"`) plus a `"Buka Form"` button instead of a dead AI button. Also guard `rpc_check_and_log_ai_usage` in `src/app/api/ai/quick-add/route.ts` so quota is only consumed when `hasRealN8n` is true.
- *Proposer call 2 (Default account memory):* Remember the last-used non-credit-card account ID in `localStorage` (`dompetku_last_quick_account_v1`); if the user doesn't mention an account name in text, default to that account (falling back to the first active non-CC account).

#### A. Upgraded Local Parser (`src/lib/ai-parser.ts`)
- **Multi-item batch parsing (`parseIndonesianQuickAddBatch`):**
  - Splits input on newlines, semicolons (`;`), or commas (`,`) **only when each segment contains a valid amount** (so decimal commas like `1,5jt` are NEVER split!).
  - Shared trailing context: if only the last segment mentions an account or date (e.g. `kopi 10rb, parkir 2rb gopay kemarin`), segments without their own explicit account/date inherit it.
- **Relative date parsing:** Supports `kemarin` (-1 day), `lusa lalu` / `2 hari lalu` (-2 days), `N hari lalu` (-N days, capped 1–30), `hari ini` (today), resolved in the user's `profile.timezone` (`Asia/Jakarta` default).
- **Broader Indonesian keywords & account matching:** Expands common daily keywords (e.g., `parkir`, `es teh`, `mie`, `martabak`, `laundry`, `potong rambut`, `ojol`, `grabcar`, `shopeefood`, `qris`, `tunai`, `cash`, `bca`, `mandiri`, `bri`, `bni`, `jago`, `seabank`, `gopay`, `ovo`, `dana`, `shopeepay`).
- **Formatted inline numbers:** `parseIndonesianAmount` already handles dotted thousands (`10.000`, `1.500.000`); add support for `10k`, `10rb`, `1,5jt`, `1.5jt`, and bare `10000`.

#### B. Instant Save + Live Preview + Undo (`SmartAiInput.tsx` & `WorkspaceProvider.tsx`)
- **Live Preview Bar:** As the user types, immediately renders compact Eclipse pill preview row(s) right beneath the input showing: `[Jenis] · Rp 10.000 · [Merchant] · [Kategori] · [Akun] · [Tanggal]`.
- **1× Enter Instant Save:**
  - When all parsed items have valid `amount > 0` and valid `account_id` (and `to_account_id` for transfers), pressing **Enter** (or clicking **CATAT**) saves immediately via `addTransaction` (sequentially for batch items) without opening the draft modal.
  - Also provides a secondary **Edit Draft** toggle/icon on the preview row if the user wants to tweak category/account/date before saving.
  - Receipt photo uploads (`STRUK` button) still open the editable confirmation card since OCR needs visual verification.
- **5-Second Undo Toast (`WorkspaceProvider.tsx` + `AppShell.tsx`):**
  - Extend `WorkspaceProvider`'s toast state from `string | null` to `{ message: string; undo?: () => Promise<void> } | null` (5-second timeout when `undo` is present).
  - For Instant Quick-Add saves, `addTransaction` returns the created transaction ID(s) (`{ ok: boolean; id?: string; error?: string }`), enabling the toast's `[BATALKAN]` button to call `removeTransaction(id)` (reversing balances atomically in Supabase and local state).
- **1-Tap Frequent Presets:**
  - Computed client-side from the user's own `transactions` (top 4 most frequent `(merchant, amount, account_id, category_id)` expense tuples from the last 60 days; hidden when the user has no repeating transactions yet).
  - Clicking a preset chip saves immediately with the same 5-second Undo toast.
- **Browser Voice Input (`id-ID`):**
  - Feature-detected `window.SpeechRecognition || window.webkitSpeechRecognition`. Only renders the mic button when supported by the browser (so unsupported browsers show zero broken UI).
  - Dictated Indonesian speech populates the input box (formatted with dots), updates live preview, and lets the user press Enter (or tap CATAT) to save.

#### C. Quick-Add Everywhere (`CommandPalette.tsx` & `AppShell.tsx`)
- **Command Palette (`Ctrl+K`):** When the user types text that parses as a valid transaction (`kopi 10000`), show a top highlighted action: **`↵ Catat Instan: Kopi · Rp 10.000 (Makan & Minum · Dompet Utama)`** — pressing Enter immediately saves it, closes the palette, and shows the Undo toast.
- **Mobile Floating Quick-Add Button (`AppShell.tsx`):** On `< md` screens, add a crisp Eclipse `+` pill button above the bottom navigation bar that opens a compact bottom sheet containing `<SmartAiInput compact />` auto-focused so friends on phones can record expenses from any tab in 2 taps.

---

### 5.3 Close-Friends Launch Readiness

- **Clerk Open Sign-Up & Practical Auth Rules (Decided by user — Option 2):**
  - Keep open sign-up enabled so friends with the URL can sign up via Google or Email without manual invitations.
  - Update Clerk dev instance config via `clerk config patch` (previewed with `--dry-run` first):
    - `auth_password.min_length`: `15` → `8`
    - `auth_username.required_for_sign_up`: `true` → `false` (keep email + Google as the clean sign-up flow)
  - Note for production: remind user that Clerk production instance requires a custom domain (`clerk deploy --mode agent --domain <domain>`), and Clerk → Supabase integration (`role: "authenticated"`) + real Supabase Publishable Key (`sb_publishable_...`) must be configured in both dashboards.
- **API Auth Hardening:**
  - Protect `POST /api/investments/prices` ([src/app/api/investments/prices/route.ts](file:///c:/Users/rapp/Documents/Projek/DompetKu/src/app/api/investments/prices/route.ts)) with `const { isAuthenticated } = await auth(); if (!isAuthenticated) return NextResponse.json(..., { status: 401 });`.
- **PWA Manifest & Eclipse App Icons:**
  - Add `src/app/manifest.ts` returning DompetKu PWA metadata (`name: "DompetKu"`, `short_name: "DompetKu"`, `start_url: "/dashboard"`, `display: "standalone"`, `background_color: "#000000"`, `theme_color: "#000000"`, icons).
  - Generate crisp Eclipse-styled PNG/SVG icons (`192x192`, `512x512`, and `apple-touch-icon` `180x180`) in `public/icons/` (crescent/eclipse green `#a1fea0` on `#000000`) and wire `icons` + `appleWebApp` metadata in `src/app/layout.tsx`.
- **First-Run Onboarding Card (`DashboardCanvas.tsx`):**
  - Displayed at the top of `/dashboard` **only** when a user has `0` transactions AND has not dismissed it (`localStorage` key scoped by `profile.id`).
  - Lets a new friend in 30 seconds:
    1. Set starting balance on their starter wallets (using `RupiahInput`). *Proposer call 3 (Zero-migration opening balance):* Because `accounts.balance` is protected by `revoke update (balance)` RLS, record each opening balance via `addTransaction` (`type: "income"`, `merchant: "Saldo Awal"`, `metadata: { is_opening_balance: true }`), expose `metadata?: Record<string, unknown>` on `Transaction` (`src/types/finance.ts` & `src/lib/workspace-server.ts`), and exclude `metadata?.is_opening_balance === true` from `effectiveIncomeAmount()` in `src/lib/analytics.ts`. This avoids any extra SQL migration while ensuring Month-1 Pemasukan KPI, Cashflow charts, and 50/30/20 Health Score are never distorted by existing savings.
    2. Pick their payday (`1–28`) and save via `saveProfile`.
    3. Dismiss ("Lewati / Selesai") anytime.
- **Branded Error & Not-Found Pages:**
  - Add `src/app/error.tsx` (`"use client"`, Eclipse card with retry `reset()` button and link back to `/dashboard`) and `src/app/not-found.tsx` (Eclipse 404 page with navigation back to `/dashboard` and `/`).

---

## 6. Left to the Builder

- Exact component decomposition, internal helper naming, and unit test structure for `formatThousandsID`, `formatInlineNumbersInText`, and `parseIndonesianQuickAddBatch`.
- Exact SVG/PNG icon geometry within the `#000000` / `#a1fea0` Eclipse aesthetic.
- Exact micro-copy and responsive padding tweaks as long as `DESIGN.md` rules (only `#000000`, `#ffffff`, `#a1fea0`, `25px`/`100px` radii, flat surfaces) are respected.
