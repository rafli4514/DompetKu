-- ============================================================
-- DompetKu v1 — Full Production Supabase PostgreSQL Schema
-- Auth: Clerk Native Third-Party Auth (text user_id via JWT sub)
-- Covers: Profiles, Multi-Accounts (incl. Credit Cards), Categories,
-- Transactions, Transfers, Split Bill, Budgets, Goals, Wishlist,
-- Investments, Debts/Receivables, Recurring, Telegram/n8n,
-- Dashboard Layouts, Row Level Security (RLS), and Atomic RPCs.
--
-- Prasyarat di Supabase Dashboard:
--   Authentication -> Sign In / Up -> Third-Party Auth -> Add Clerk
-- Lalu jalankan script ini di Supabase Dashboard -> SQL Editor.
-- ============================================================

create extension if not exists "pgcrypto";

-- Helper: extract Clerk user ID (e.g. 'user_2...') from Supabase Third-Party JWT
create or replace function public.clerk_user_id()
returns text
language sql
stable
as $$
  select nullif(auth.jwt() ->> 'sub', '');
$$;

-- ============================================================
-- 1. TABLES
-- ============================================================

create table if not exists public.profiles (
  id text primary key default public.clerk_user_id(),
  username varchar(20) not null unique check (
    char_length(username) between 3 and 20
    and username ~ '^[a-z0-9_]+$'
  ),
  full_name text not null default '',
  currency text not null default 'IDR',
  timezone text not null default 'Asia/Jakarta',
  payday smallint not null default 1 check (payday between 1 and 28),
  emergency_fund_months smallint not null default 6 check (emergency_fund_months between 1 and 24),
  emergency_fund_manual_target bigint check (emergency_fund_manual_target is null or emergency_fund_manual_target > 0),
  target_needs_pct smallint not null default 50 check (target_needs_pct between 0 and 100),
  target_wants_pct smallint not null default 30 check (target_wants_pct between 0 and 100),
  target_savings_pct smallint not null default 20 check (target_savings_pct between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_budget_ratio_sum_100 check (
    target_needs_pct + target_wants_pct + target_savings_pct = 100
  )
);

-- Idempotent upgrade for existing databases that already had public.profiles without username
alter table public.profiles add column if not exists username varchar(20);
update public.profiles
set username = left(
  'u_' || regexp_replace(lower(id), '[^a-z0-9]', '', 'g'),
  20
)
where username is null or char_length(username) < 3 or username !~ '^[a-z0-9_]+$';
alter table public.profiles alter column username set not null;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_username_format_check'
  ) then
    alter table public.profiles
      add constraint profiles_username_format_check
      check (char_length(username) between 3 and 20 and username ~ '^[a-z0-9_]+$');
  end if;
end $$;
create unique index if not exists profiles_username_lower_uniq
  on public.profiles (lower(username));

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  name text not null,
  type text not null check (type in ('cash', 'bank', 'ewallet', 'savings', 'credit_card')),
  balance bigint not null default 0,
  credit_limit bigint check (
    (type = 'credit_card' and credit_limit is not null and credit_limit > 0)
    or (type <> 'credit_card' and credit_limit is null)
  ),
  billing_day smallint check (billing_day is null or billing_day between 1 and 31),
  due_day smallint check (due_day is null or due_day between 1 and 31),
  is_emergency_fund boolean not null default false,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint accounts_no_cc_emergency check (not (type = 'credit_card' and is_emergency_fund))
);

create index if not exists accounts_user_id_idx on public.accounts(user_id, sort_order);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  name text not null,
  type text not null check (type in ('income', 'expense')),
  budget_group text check (
    (type = 'expense' and budget_group in ('needs', 'wants', 'savings'))
    or (type = 'income' and budget_group is null)
  ),
  icon text not null default 'tag',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists categories_user_name_type_uniq
  on public.categories(user_id, lower(name), type);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  type text not null check (type in ('income', 'expense', 'transfer')),
  account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  amount bigint not null check (amount > 0),
  split_receivable_total bigint not null default 0 check (
    split_receivable_total >= 0 and split_receivable_total < amount
  ),
  is_debt_settlement boolean not null default false,
  is_investment_flow boolean not null default false,
  merchant text not null default '',
  note text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  receipt_path text,
  source text not null default 'web' check (
    source in ('web', 'web_ai', 'telegram_text', 'telegram_receipt', 'recurring')
  ),
  idempotency_key text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint transactions_transfer_accounts_check check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id and category_id is null)
    or (type <> 'transfer' and to_account_id is null)
  )
);

create index if not exists transactions_user_occurred_idx on public.transactions(user_id, occurred_at desc);
create index if not exists transactions_user_type_occurred_idx on public.transactions(user_id, type, occurred_at desc);
create index if not exists transactions_user_category_idx on public.transactions(user_id, category_id);
create unique index if not exists transactions_user_idempotency_uniq
  on public.transactions(user_id, idempotency_key)
  where idempotency_key is not null;

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  category_id uuid not null references public.categories(id) on delete cascade,
  period_month date not null,
  limit_amount bigint not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  constraint budgets_period_first_day check (extract(day from period_month) = 1)
);

create unique index if not exists budgets_user_category_period_uniq
  on public.budgets(user_id, category_id, period_month);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  title text not null,
  target_amount bigint not null check (target_amount > 0),
  current_amount bigint not null default 0 check (current_amount >= 0),
  deadline date,
  linked_account_id uuid references public.accounts(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists goals_user_id_idx on public.goals(user_id, sort_order);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  title text not null,
  estimated_price bigint not null check (estimated_price > 0),
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  sort_order integer not null default 0,
  product_url text not null default '',
  notes text not null default '',
  status text not null default 'planned' check (status in ('planned', 'converted_to_goal', 'purchased')),
  goal_id uuid references public.goals(id) on delete set null,
  transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists wishlist_user_id_idx on public.wishlist_items(user_id, priority, sort_order);

create table if not exists public.investments (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  name text not null,
  asset_type text not null check (
    asset_type in ('reksadana', 'saham', 'emas', 'deposito', 'sbn', 'kripto', 'lainnya')
  ),
  cost_basis bigint not null default 0 check (cost_basis >= 0),
  current_value bigint not null default 0 check (current_value >= 0),
  ticker text,
  market_provider text not null default 'manual' check (
    market_provider in ('manual', 'yahoo', 'coingecko', 'indodax', 'gold_idr', 'n8n_custom')
  ),
  units numeric(20, 6),
  sort_order integer not null default 0,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.investments add column if not exists ticker text;
alter table public.investments add column if not exists market_provider text not null default 'manual';
alter table public.investments add column if not exists units numeric(20, 6);

create table if not exists public.investment_logs (
  id uuid primary key default gen_random_uuid(),
  investment_id uuid not null references public.investments(id) on delete cascade,
  user_id text not null default public.clerk_user_id(),
  action text not null check (action in ('buy', 'sell', 'valuation_update')),
  amount bigint not null check (amount > 0),
  account_id uuid references public.accounts(id) on delete set null,
  transaction_id uuid references public.transactions(id) on delete set null,
  occurred_at timestamptz not null default now(),
  note text not null default ''
);

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  direction text not null check (direction in ('debt', 'receivable')),
  counterparty text not null,
  total_amount bigint not null check (total_amount > 0),
  remaining_amount bigint not null check (remaining_amount >= 0),
  start_date date not null default current_date,
  due_date date,
  status text not null default 'open' check (status in ('open', 'partial', 'paid')),
  origin_transaction_id uuid references public.transactions(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists debts_user_status_idx on public.debts(user_id, status, due_date);

create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  debt_id uuid not null references public.debts(id) on delete cascade,
  user_id text not null default public.clerk_user_id(),
  amount bigint not null check (amount > 0),
  transaction_id uuid references public.transactions(id) on delete set null,
  paid_at timestamptz not null default now(),
  note text not null default ''
);

create table if not exists public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  title text not null,
  type text not null check (type in ('income', 'expense', 'transfer')),
  account_id uuid not null references public.accounts(id) on delete restrict,
  to_account_id uuid references public.accounts(id) on delete restrict,
  category_id uuid references public.categories(id) on delete set null,
  amount bigint not null check (amount > 0),
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  day_of_month smallint check (day_of_month is null or day_of_month between 1 and 31),
  next_run_date date not null,
  last_run_date date,
  auto_create boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.telegram_links (
  user_id text primary key default public.clerk_user_id(),
  telegram_chat_id bigint not null unique,
  telegram_username text not null default '',
  notify_reminders boolean not null default true,
  notify_weekly_digest boolean not null default true,
  notify_monthly_digest boolean not null default true,
  linked_at timestamptz not null default now()
);

create table if not exists public.telegram_link_codes (
  code text primary key,
  user_id text not null default public.clerk_user_id(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists public.telegram_pending_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  telegram_chat_id bigint not null,
  telegram_message_id bigint,
  draft_payload jsonb not null,
  receipt_path text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled', 'expired')),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

create table if not exists public.cron_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  job_type text not null check (job_type in ('reminder_daily', 'digest_weekly', 'digest_monthly')),
  period_key text not null,
  sent_at timestamptz not null default now()
);

create unique index if not exists cron_delivery_unique_idx
  on public.cron_delivery_logs(user_id, job_type, period_key);

create table if not exists public.dashboard_layouts (
  user_id text primary key default public.clerk_user_id(),
  layout jsonb not null default '{"version":1,"widgets":[],"quickNote":""}'::jsonb,
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 2. ROW LEVEL SECURITY (RLS)
-- ============================================================

alter table public.profiles enable row level security;
alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.goals enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.investments enable row level security;
alter table public.investment_logs enable row level security;
alter table public.debts enable row level security;
alter table public.debt_payments enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.telegram_links enable row level security;
alter table public.telegram_link_codes enable row level security;
alter table public.telegram_pending_drafts enable row level security;
alter table public.cron_delivery_logs enable row level security;
alter table public.dashboard_layouts enable row level security;

-- Profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select using (public.clerk_user_id() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert with check (public.clerk_user_id() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update using (public.clerk_user_id() = id);

-- Accounts (read + metadata update only; balance mutated via atomic RPCs)
drop policy if exists "accounts_select_own" on public.accounts;
create policy "accounts_select_own" on public.accounts for select using (public.clerk_user_id() = user_id);
drop policy if exists "accounts_update_own" on public.accounts;
create policy "accounts_update_own" on public.accounts for update using (public.clerk_user_id() = user_id);

-- Categories
drop policy if exists "categories_all_own" on public.categories;
create policy "categories_all_own" on public.categories
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Transactions (SELECT only for client; INSERT/UPDATE/DELETE exclusively via atomic RPCs)
drop policy if exists "transactions_select_own" on public.transactions;
create policy "transactions_select_own" on public.transactions for select using (public.clerk_user_id() = user_id);

-- Budgets
drop policy if exists "budgets_all_own" on public.budgets;
create policy "budgets_all_own" on public.budgets
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Goals
drop policy if exists "goals_all_own" on public.goals;
create policy "goals_all_own" on public.goals
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Wishlist
drop policy if exists "wishlist_all_own" on public.wishlist_items;
create policy "wishlist_all_own" on public.wishlist_items
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Investments
drop policy if exists "investments_all_own" on public.investments;
create policy "investments_all_own" on public.investments
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

drop policy if exists "investment_logs_select_own" on public.investment_logs;
create policy "investment_logs_select_own" on public.investment_logs
  for select using (public.clerk_user_id() = user_id);

-- Debts & Payments
drop policy if exists "debts_select_own" on public.debts;
create policy "debts_select_own" on public.debts for select using (public.clerk_user_id() = user_id);
drop policy if exists "debt_payments_select_own" on public.debt_payments;
create policy "debt_payments_select_own" on public.debt_payments for select using (public.clerk_user_id() = user_id);

-- Recurring rules
drop policy if exists "recurring_all_own" on public.recurring_rules;
create policy "recurring_all_own" on public.recurring_rules
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Telegram links (client cannot directly INSERT or tamper telegram_chat_id)
drop policy if exists "telegram_links_select_own" on public.telegram_links;
create policy "telegram_links_select_own" on public.telegram_links for select using (public.clerk_user_id() = user_id);
drop policy if exists "telegram_links_delete_own" on public.telegram_links;
create policy "telegram_links_delete_own" on public.telegram_links for delete using (public.clerk_user_id() = user_id);

-- Telegram link codes
drop policy if exists "telegram_codes_own" on public.telegram_link_codes;
create policy "telegram_codes_own" on public.telegram_link_codes
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Dashboard layouts
drop policy if exists "dashboard_layouts_all_own" on public.dashboard_layouts;
create policy "dashboard_layouts_all_own" on public.dashboard_layouts
  for all using (public.clerk_user_id() = user_id) with check (public.clerk_user_id() = user_id);

-- Prevent direct balance tampering by authenticated role
revoke update (balance) on public.accounts from authenticated;

-- ============================================================
-- 3. ATOMIC RPC FUNCTIONS (SECURITY DEFINER)
-- ============================================================

create or replace function public.rpc_create_account(
  p_name text,
  p_type text,
  p_initial_balance bigint default 0,
  p_credit_limit bigint default null,
  p_billing_day smallint default null,
  p_due_day smallint default null,
  p_is_emergency_fund boolean default false
)
returns public.accounts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_next_order integer;
  v_row public.accounts;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select coalesce(max(sort_order), -1) + 1 into v_next_order
  from public.accounts where user_id = v_uid;

  insert into public.accounts (
    user_id, name, type, balance, credit_limit, billing_day, due_day, is_emergency_fund, sort_order
  ) values (
    v_uid,
    trim(p_name),
    p_type,
    coalesce(p_initial_balance, 0),
    case when p_type = 'credit_card' then p_credit_limit else null end,
    case when p_type = 'credit_card' then p_billing_day else null end,
    case when p_type = 'credit_card' then p_due_day else null end,
    case when p_type = 'credit_card' then false else coalesce(p_is_emergency_fund, false) end,
    v_next_order
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.rpc_delete_account(
  p_account_id uuid,
  p_force boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_tx_count integer := 0;
  v_rec_count integer := 0;
  v_tx record;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  perform 1 from public.accounts
  where id = p_account_id and user_id = v_uid
  for update;

  if not found then
    raise exception 'Akun tidak ditemukan';
  end if;

  select count(*) into v_tx_count
  from public.transactions
  where user_id = v_uid
    and (account_id = p_account_id or to_account_id = p_account_id);

  select count(*) into v_rec_count
  from public.recurring_rules
  where user_id = v_uid
    and (account_id = p_account_id or to_account_id = p_account_id);

  if (v_tx_count > 0 or v_rec_count > 0) and not coalesce(p_force, false) then
    raise exception 'ACCOUNT_HAS_HISTORY: Akun ini masih dipakai oleh % transaksi dan % aturan rutin. Arsipkan saja atau konfirmasi hapus permanen beserta riwayatnya.', v_tx_count, v_rec_count;
  end if;

  if coalesce(p_force, false) then
    delete from public.recurring_rules
    where user_id = v_uid
      and (account_id = p_account_id or to_account_id = p_account_id);

    for v_tx in
      select id, type, account_id, to_account_id, amount
      from public.transactions
      where user_id = v_uid
        and (account_id = p_account_id or to_account_id = p_account_id)
      for update
    loop
      if v_tx.type = 'transfer' then
        perform public._apply_tx_balance(
          v_tx.type,
          v_tx.account_id,
          v_tx.to_account_id,
          v_tx.amount,
          -1
        );
      end if;
      delete from public.transactions where id = v_tx.id and user_id = v_uid;
    end loop;
  end if;

  delete from public.accounts
  where id = p_account_id and user_id = v_uid;

  return jsonb_build_object(
    'deleted_transactions', v_tx_count,
    'deleted_recurring_rules', v_rec_count
  );
end;
$$;

create or replace function public._apply_tx_balance(
  p_type text,
  p_account_id uuid,
  p_to_account_id uuid,
  p_amount bigint,
  p_sign integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_src_type text;
  v_dst_type text;
  v_amt bigint := p_amount * p_sign;
begin
  select type into v_src_type from public.accounts where id = p_account_id for update;

  if p_type = 'income' then
    if v_src_type = 'credit_card' then
      update public.accounts set balance = balance - v_amt where id = p_account_id;
    else
      update public.accounts set balance = balance + v_amt where id = p_account_id;
    end if;
  elsif p_type = 'expense' then
    if v_src_type = 'credit_card' then
      update public.accounts set balance = balance + v_amt where id = p_account_id;
    else
      update public.accounts set balance = balance - v_amt where id = p_account_id;
    end if;
  elsif p_type = 'transfer' then
    if v_src_type = 'credit_card' then
      raise exception 'Transfer tidak boleh bersumber dari kartu kredit';
    end if;
    select type into v_dst_type from public.accounts where id = p_to_account_id for update;
    update public.accounts set balance = balance - v_amt where id = p_account_id;
    if v_dst_type = 'credit_card' then
      -- Membayar tagihan kartu kredit mengurangi balance tagihan
      update public.accounts set balance = balance - v_amt where id = p_to_account_id;
    else
      update public.accounts set balance = balance + v_amt where id = p_to_account_id;
    end if;
  end if;
end;
$$;

revoke all on function public._apply_tx_balance(text, uuid, uuid, bigint, integer) from public, anon, authenticated;

create or replace function public.internal_rpc_record_transaction(
  p_user_id text,
  p_type text,
  p_account_id uuid,
  p_to_account_id uuid default null,
  p_category_id uuid default null,
  p_amount bigint default 0,
  p_merchant text default '',
  p_note text default '',
  p_occurred_at timestamptz default now(),
  p_receipt_path text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_source text default 'web',
  p_idempotency_key text default null,
  p_split_receivable_total bigint default 0,
  p_is_debt_settlement boolean default false,
  p_is_investment_flow boolean default false
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.transactions;
  v_row public.transactions;
  v_cat_type text;
begin
  if p_idempotency_key is not null then
    select * into v_existing
    from public.transactions
    where user_id = p_user_id and idempotency_key = p_idempotency_key;
    if found then
      return v_existing;
    end if;
  end if;

  if not exists (select 1 from public.accounts where id = p_account_id and user_id = p_user_id) then
    raise exception 'Akun sumber tidak ditemukan';
  end if;

  if p_type = 'transfer' then
    if p_to_account_id is null or p_to_account_id = p_account_id then
      raise exception 'Akun tujuan transfer tidak valid';
    end if;
    if not exists (select 1 from public.accounts where id = p_to_account_id and user_id = p_user_id) then
      raise exception 'Akun tujuan tidak ditemukan';
    end if;
  elsif p_category_id is not null then
    select type into v_cat_type from public.categories where id = p_category_id and user_id = p_user_id;
    if v_cat_type is null or v_cat_type <> p_type then
      raise exception 'Kategori tidak valid untuk jenis transaksi ini';
    end if;
  end if;

  perform public._apply_tx_balance(p_type, p_account_id, p_to_account_id, p_amount, 1);

  insert into public.transactions (
    user_id, type, account_id, to_account_id, category_id, amount,
    split_receivable_total, is_debt_settlement, is_investment_flow,
    merchant, note, metadata, receipt_path, source, idempotency_key, occurred_at
  ) values (
    p_user_id, p_type, p_account_id,
    case when p_type = 'transfer' then p_to_account_id else null end,
    case when p_type = 'transfer' then null else p_category_id end,
    p_amount, coalesce(p_split_receivable_total, 0),
    coalesce(p_is_debt_settlement, false), coalesce(p_is_investment_flow, false),
    coalesce(trim(p_merchant), ''), coalesce(trim(p_note), ''),
    coalesce(p_metadata, '{}'::jsonb), p_receipt_path, coalesce(p_source, 'web'),
    p_idempotency_key, coalesce(p_occurred_at, now())
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.internal_rpc_record_transaction(
  text, text, uuid, uuid, uuid, bigint, text, text, timestamptz, text, jsonb, text, text, bigint, boolean, boolean
) from public, anon, authenticated;
grant execute on function public.internal_rpc_record_transaction(
  text, text, uuid, uuid, uuid, bigint, text, text, timestamptz, text, jsonb, text, text, bigint, boolean, boolean
) to service_role;

create or replace function public.rpc_record_transaction(
  p_type text,
  p_account_id uuid,
  p_to_account_id uuid default null,
  p_category_id uuid default null,
  p_amount bigint default 0,
  p_merchant text default '',
  p_note text default '',
  p_occurred_at timestamptz default now(),
  p_receipt_path text default null,
  p_metadata jsonb default '{}'::jsonb,
  p_source text default 'web',
  p_idempotency_key text default null
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  return public.internal_rpc_record_transaction(
    v_uid, p_type, p_account_id, p_to_account_id, p_category_id,
    p_amount, p_merchant, p_note, p_occurred_at, p_receipt_path,
    p_metadata, p_source, p_idempotency_key, 0, false, false
  );
end;
$$;

create or replace function public.rpc_update_transaction(
  p_tx_id uuid,
  p_type text,
  p_account_id uuid,
  p_to_account_id uuid default null,
  p_category_id uuid default null,
  p_amount bigint default 0,
  p_merchant text default '',
  p_note text default '',
  p_occurred_at timestamptz default now()
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_old public.transactions;
  v_new public.transactions;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_old from public.transactions where id = p_tx_id and user_id = v_uid for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan';
  end if;

  if not exists (select 1 from public.accounts where id = p_account_id and user_id = v_uid) then
    raise exception 'Akun sumber tidak ditemukan';
  end if;

  if p_type = 'transfer' and (p_to_account_id is null or not exists (
    select 1 from public.accounts where id = p_to_account_id and user_id = v_uid
  )) then
    raise exception 'Akun tujuan tidak ditemukan';
  end if;

  -- Reverse old balance effect then apply new
  perform public._apply_tx_balance(v_old.type, v_old.account_id, v_old.to_account_id, v_old.amount, -1);
  perform public._apply_tx_balance(p_type, p_account_id, p_to_account_id, p_amount, 1);

  update public.transactions set
    type = p_type,
    account_id = p_account_id,
    to_account_id = case when p_type = 'transfer' then p_to_account_id else null end,
    category_id = case when p_type = 'transfer' then null else p_category_id end,
    amount = p_amount,
    merchant = coalesce(trim(p_merchant), ''),
    note = coalesce(trim(p_note), ''),
    occurred_at = coalesce(p_occurred_at, v_old.occurred_at)
  where id = p_tx_id and user_id = v_uid
  returning * into v_new;

  return v_new;
end;
$$;

create or replace function public.rpc_delete_transaction(p_tx_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_old public.transactions;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_old from public.transactions where id = p_tx_id and user_id = v_uid for update;
  if not found then
    raise exception 'Transaksi tidak ditemukan';
  end if;

  if exists (select 1 from public.debt_payments where transaction_id = p_tx_id and user_id = v_uid) then
    raise exception 'Transaksi terhubung ke pembayaran utang/piutang. Batalkan dari menu Utang/Piutang.';
  end if;

  if exists (
    select 1 from public.debts
    where origin_transaction_id = p_tx_id and user_id = v_uid and remaining_amount < total_amount
  ) then
    raise exception 'Split bill ini sudah memiliki pembayaran piutang sebagian/lunas.';
  end if;

  delete from public.debts where origin_transaction_id = p_tx_id and user_id = v_uid;

  perform public._apply_tx_balance(v_old.type, v_old.account_id, v_old.to_account_id, v_old.amount, -1);
  delete from public.transactions where id = p_tx_id and user_id = v_uid;

  return v_old.receipt_path;
end;
$$;

-- Split Bill -> Auto Piutang
create or replace function public.rpc_record_split_bill(
  p_account_id uuid,
  p_category_id uuid,
  p_total_amount bigint,
  p_merchant text default '',
  p_note text default '',
  p_occurred_at timestamptz default now(),
  p_shares jsonb default '[]'::jsonb
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_share_sum bigint := 0;
  v_item jsonb;
  v_tx public.transactions;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if jsonb_typeof(p_shares) <> 'array' or jsonb_array_length(p_shares) = 0 then
    raise exception 'Tambahkan minimal 1 peserta patungan';
  end if;

  select coalesce(sum((elem ->> 'amount')::bigint), 0)
  into v_share_sum
  from jsonb_array_elements(p_shares) as elem;

  if v_share_sum <= 0 or v_share_sum >= p_total_amount then
    raise exception 'Total porsi teman harus lebih dari 0 dan kurang dari total tagihan';
  end if;

  v_tx := public.internal_rpc_record_transaction(
    v_uid, 'expense', p_account_id, null, p_category_id, p_total_amount,
    p_merchant, p_note, p_occurred_at, null,
    jsonb_build_object('split_shares', p_shares),
    'web', null, v_share_sum, false, false
  );

  for v_item in select * from jsonb_array_elements(p_shares)
  loop
    insert into public.debts (
      user_id, direction, counterparty, total_amount, remaining_amount,
      start_date, due_date, status, origin_transaction_id, note
    ) values (
      v_uid,
      'receivable',
      trim(coalesce(v_item ->> 'counterparty', 'Teman')),
      (v_item ->> 'amount')::bigint,
      (v_item ->> 'amount')::bigint,
      (coalesce(p_occurred_at, now()))::date,
      nullif(v_item ->> 'due_date', '')::date,
      'open',
      v_tx.id,
      'Split bill: ' || coalesce(nullif(trim(p_merchant), ''), trim(p_note))
    );
  end loop;

  return v_tx;
end;
$$;

-- Utang & Piutang
create or replace function public.rpc_create_debt(
  p_direction text,
  p_counterparty text,
  p_amount bigint,
  p_start_date date default current_date,
  p_due_date date default null,
  p_note text default '',
  p_account_id uuid default null
)
returns public.debts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_tx public.transactions;
  v_row public.debts;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if p_account_id is not null then
    v_tx := public.internal_rpc_record_transaction(
      v_uid,
      case when p_direction = 'debt' then 'income' else 'expense' end,
      p_account_id, null, null, p_amount,
      trim(p_counterparty),
      case when p_direction = 'debt' then 'Pencairan pinjaman' else 'Pemberian piutang' end,
      now(), null, '{}'::jsonb, 'web', null, 0, true, false
    );
  end if;

  insert into public.debts (
    user_id, direction, counterparty, total_amount, remaining_amount,
    start_date, due_date, status, origin_transaction_id, note
  ) values (
    v_uid, p_direction, trim(p_counterparty), p_amount, p_amount,
    coalesce(p_start_date, current_date), p_due_date, 'open',
    v_tx.id, coalesce(trim(p_note), '')
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.rpc_pay_debt(
  p_debt_id uuid,
  p_amount bigint,
  p_account_id uuid default null,
  p_create_tx boolean default true,
  p_note text default ''
)
returns public.debts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_debt public.debts;
  v_next_rem bigint;
  v_next_status text;
  v_tx public.transactions;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_debt from public.debts where id = p_debt_id and user_id = v_uid for update;
  if not found then
    raise exception 'Data utang/piutang tidak ditemukan';
  end if;

  if p_amount <= 0 or p_amount > v_debt.remaining_amount then
    raise exception 'Nominal pembayaran melebihi sisa kewajiban';
  end if;

  if p_create_tx and p_account_id is not null then
    v_tx := public.internal_rpc_record_transaction(
      v_uid,
      case when v_debt.direction = 'debt' then 'expense' else 'income' end,
      p_account_id, null, null, p_amount,
      v_debt.counterparty,
      coalesce(nullif(trim(p_note), ''), 'Pembayaran ' || v_debt.counterparty),
      now(), null, '{}'::jsonb, 'web', null, 0, true, false
    );
  end if;

  v_next_rem := v_debt.remaining_amount - p_amount;
  v_next_status := case when v_next_rem = 0 then 'paid' else 'partial' end;

  update public.debts
  set remaining_amount = v_next_rem, status = v_next_status
  where id = p_debt_id and user_id = v_uid
  returning * into v_debt;

  insert into public.debt_payments (debt_id, user_id, amount, transaction_id, note)
  values (p_debt_id, v_uid, p_amount, v_tx.id, coalesce(trim(p_note), ''));

  return v_debt;
end;
$$;

create or replace function public.rpc_update_debt(
  p_debt_id uuid,
  p_counterparty text,
  p_due_date date default null,
  p_note text default ''
)
returns public.debts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_row public.debts;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if trim(coalesce(p_counterparty, '')) = '' then
    raise exception 'Nama pihak wajib diisi';
  end if;

  update public.debts
  set
    counterparty = trim(p_counterparty),
    due_date = p_due_date,
    note = coalesce(trim(p_note), '')
  where id = p_debt_id and user_id = v_uid
  returning * into v_row;

  if not found then
    raise exception 'Data utang/piutang tidak ditemukan';
  end if;

  return v_row;
end;
$$;

create or replace function public.rpc_delete_debt(p_debt_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if exists (select 1 from public.debt_payments where debt_id = p_debt_id and user_id = v_uid) then
    raise exception 'Tidak dapat menghapus utang/piutang yang sudah memiliki riwayat cicilan';
  end if;

  delete from public.debts where id = p_debt_id and user_id = v_uid;
end;
$$;

-- Goal Contribution
create or replace function public.rpc_contribute_goal(
  p_goal_id uuid,
  p_amount bigint,
  p_source_account_id uuid default null
)
returns public.goals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_goal public.goals;
  v_next bigint;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_goal from public.goals where id = p_goal_id and user_id = v_uid for update;
  if not found then
    raise exception 'Goal tidak ditemukan';
  end if;

  if p_source_account_id is not null
     and v_goal.linked_account_id is not null
     and p_source_account_id <> v_goal.linked_account_id then
    perform public.internal_rpc_record_transaction(
      v_uid, 'transfer', p_source_account_id, v_goal.linked_account_id, null,
      p_amount, 'Setor Goal: ' || v_goal.title, '', now(), null, '{}'::jsonb,
      'web', null, 0, false, false
    );
  end if;

  v_next := v_goal.current_amount + p_amount;
  update public.goals
  set
    current_amount = v_next,
    status = case when v_next >= target_amount then 'completed' else status end
  where id = p_goal_id and user_id = v_uid
  returning * into v_goal;

  return v_goal;
end;
$$;

-- Investment Buy / Sell / Valuation Update
create or replace function public.rpc_record_investment_tx(
  p_investment_id uuid,
  p_action text,
  p_amount bigint,
  p_account_id uuid default null,
  p_note text default ''
)
returns public.investments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_inv public.investments;
  v_tx public.transactions;
  v_new_cost bigint;
  v_new_val bigint;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_inv from public.investments where id = p_investment_id and user_id = v_uid for update;
  if not found then
    raise exception 'Instrumen investasi tidak ditemukan';
  end if;

  if p_action = 'buy' then
    v_new_cost := v_inv.cost_basis + p_amount;
    v_new_val := v_inv.current_value + p_amount;
    if p_account_id is not null then
      v_tx := public.internal_rpc_record_transaction(
        v_uid, 'expense', p_account_id, null, null, p_amount,
        'Beli Investasi: ' || v_inv.name, p_note, now(), null, '{}'::jsonb,
        'web', null, 0, false, true
      );
    end if;
  elsif p_action = 'sell' then
    if p_amount > v_inv.current_value then
      raise exception 'Nominal jual melebihi nilai pasar saat ini';
    end if;
    v_new_val := v_inv.current_value - p_amount;
    v_new_cost := case
      when v_inv.current_value <= 0 or v_new_val = 0 then 0
      else greatest(0, round(v_inv.cost_basis * (1 - (p_amount::numeric / v_inv.current_value::numeric)))::bigint)
    end;
    if p_account_id is not null then
      v_tx := public.internal_rpc_record_transaction(
        v_uid, 'income', p_account_id, null, null, p_amount,
        'Jual Investasi: ' || v_inv.name, p_note, now(), null, '{}'::jsonb,
        'web', null, 0, false, true
      );
    end if;
  elsif p_action = 'valuation_update' then
    v_new_cost := v_inv.cost_basis;
    v_new_val := p_amount;
  else
    raise exception 'Aksi investasi tidak valid';
  end if;

  update public.investments
  set cost_basis = v_new_cost, current_value = v_new_val, updated_at = now()
  where id = p_investment_id and user_id = v_uid
  returning * into v_inv;

  insert into public.investment_logs (investment_id, user_id, action, amount, account_id, transaction_id, note)
  values (p_investment_id, v_uid, p_action, p_amount, p_account_id, v_tx.id, coalesce(trim(p_note), ''));

  return v_inv;
end;
$$;

-- Wishlist 1-Click Conversions
create or replace function public.rpc_convert_wishlist_to_goal(
  p_wishlist_id uuid,
  p_deadline date default null,
  p_linked_account_id uuid default null
)
returns public.goals
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_w public.wishlist_items;
  v_goal public.goals;
  v_order integer;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_w from public.wishlist_items where id = p_wishlist_id and user_id = v_uid for update;
  if not found then
    raise exception 'Wishlist tidak ditemukan';
  end if;

  select coalesce(max(sort_order), -1) + 1 into v_order from public.goals where user_id = v_uid;

  insert into public.goals (user_id, title, target_amount, current_amount, deadline, linked_account_id, sort_order)
  values (v_uid, v_w.title, v_w.estimated_price, 0, p_deadline, p_linked_account_id, v_order)
  returning * into v_goal;

  update public.wishlist_items
  set status = 'converted_to_goal', goal_id = v_goal.id
  where id = p_wishlist_id and user_id = v_uid;

  return v_goal;
end;
$$;

create or replace function public.rpc_purchase_wishlist_item(
  p_wishlist_id uuid,
  p_account_id uuid,
  p_category_id uuid default null,
  p_actual_amount bigint default null
)
returns public.transactions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_w public.wishlist_items;
  v_tx public.transactions;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select * into v_w from public.wishlist_items where id = p_wishlist_id and user_id = v_uid for update;
  if not found then
    raise exception 'Wishlist tidak ditemukan';
  end if;

  v_tx := public.internal_rpc_record_transaction(
    v_uid, 'expense', p_account_id, null, p_category_id,
    coalesce(p_actual_amount, v_w.estimated_price),
    v_w.title, 'Pembelian dari Wishlist', now(), null, '{}'::jsonb,
    'web', null, 0, false, false
  );

  update public.wishlist_items
  set status = 'purchased', transaction_id = v_tx.id
  where id = p_wishlist_id and user_id = v_uid;

  return v_tx;
end;
$$;

-- Recurring Rule Execution (with end-of-month clamping)
create or replace function public.internal_rpc_execute_recurring_rule(
  p_user_id text,
  p_rule_id uuid,
  p_run_date date default current_date
)
returns public.recurring_rules
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rule public.recurring_rules;
  v_next_date date;
  v_target_month date;
  v_days_in_next integer;
begin
  select * into v_rule from public.recurring_rules where id = p_rule_id and user_id = p_user_id for update;
  if not found then
    raise exception 'Jadwal berulang tidak ditemukan';
  end if;

  perform public.internal_rpc_record_transaction(
    p_user_id, v_rule.type, v_rule.account_id, v_rule.to_account_id, v_rule.category_id,
    v_rule.amount, v_rule.title, 'Transaksi berulang otomatis',
    (p_run_date::timestamp at time zone 'Asia/Jakarta'),
    null, '{}'::jsonb, 'recurring',
    'recurring:' || v_rule.id::text || ':' || p_run_date::text,
    0, false, false
  );

  if v_rule.frequency = 'daily' then
    v_next_date := p_run_date + 1;
  elsif v_rule.frequency = 'weekly' then
    v_next_date := p_run_date + 7;
  elsif v_rule.frequency = 'yearly' then
    v_next_date := (p_run_date + interval '1 year')::date;
  else
    v_target_month := date_trunc('month', p_run_date + interval '1 month')::date;
    v_days_in_next := extract(day from (v_target_month + interval '1 month - 1 day'))::integer;
    v_next_date := v_target_month + (least(coalesce(v_rule.day_of_month, extract(day from p_run_date)::integer), v_days_in_next) - 1);
  end if;

  update public.recurring_rules
  set last_run_date = p_run_date, next_run_date = v_next_date
  where id = p_rule_id and user_id = p_user_id
  returning * into v_rule;

  return v_rule;
end;
$$;

revoke all on function public.internal_rpc_execute_recurring_rule(text, uuid, date) from public, anon, authenticated;
grant execute on function public.internal_rpc_execute_recurring_rule(text, uuid, date) to service_role;

create or replace function public.rpc_execute_recurring_rule(
  p_rule_id uuid,
  p_run_date date default current_date
)
returns public.recurring_rules
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  return public.internal_rpc_execute_recurring_rule(v_uid, p_rule_id, p_run_date);
end;
$$;

-- ============================================================
-- FASE 3: AI QUOTA LOGS, TELEGRAM LINKING RPC & STORAGE POLICIES
-- ============================================================

create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null default public.clerk_user_id(),
  kind text not null check (kind in ('receipt', 'quick_add')),
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_logs_user_date_idx
  on public.ai_usage_logs(user_id, created_at desc);

alter table public.ai_usage_logs enable row level security;
drop policy if exists "ai_usage_select_own" on public.ai_usage_logs;
create policy "ai_usage_select_own" on public.ai_usage_logs
  for select using (public.clerk_user_id() = user_id);

create or replace function public.rpc_check_and_log_ai_usage(p_kind text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select count(*) into v_count
  from public.ai_usage_logs
  where user_id = v_uid
    and created_at >= date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';

  if v_count >= 30 then
    raise exception 'RATE_LIMITED: Kuota AI harian (30/hari) telah tercapai. Silakan coba lagi besok atau catat manual.';
  end if;

  insert into public.ai_usage_logs (user_id, kind) values (v_uid, p_kind);
  return 30 - (v_count + 1);
end;
$$;

create or replace function public.rpc_update_telegram_prefs(
  p_notify_reminders boolean,
  p_notify_weekly_digest boolean,
  p_notify_monthly_digest boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  update public.telegram_links
  set
    notify_reminders = coalesce(p_notify_reminders, notify_reminders),
    notify_weekly_digest = coalesce(p_notify_weekly_digest, notify_weekly_digest),
    notify_monthly_digest = coalesce(p_notify_monthly_digest, notify_monthly_digest)
  where user_id = v_uid;
end;
$$;

create or replace function public.internal_rpc_link_telegram(
  p_code text,
  p_chat_id bigint,
  p_username text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code_row public.telegram_link_codes;
  v_conflict text;
begin
  select * into v_code_row
  from public.telegram_link_codes
  where upper(code) = upper(trim(p_code))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Kode tautan tidak ditemukan.');
  end if;

  if v_code_row.used_at is not null or v_code_row.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'Kode sudah kedaluwarsa atau sudah dipakai. Buat kode baru di menu Pengaturan DompetKu.');
  end if;

  select user_id into v_conflict
  from public.telegram_links
  where telegram_chat_id = p_chat_id and user_id <> v_code_row.user_id;

  if found then
    return jsonb_build_object('ok', false, 'error', 'Akun Telegram ini masih tertaut ke pengguna DompetKu lain. Putuskan tautan lama terlebih dahulu.');
  end if;

  insert into public.telegram_links (user_id, telegram_chat_id, telegram_username, linked_at)
  values (v_code_row.user_id, p_chat_id, coalesce(trim(p_username), ''), now())
  on conflict (user_id) do update
    set telegram_chat_id = excluded.telegram_chat_id,
        telegram_username = excluded.telegram_username,
        linked_at = now();

  update public.telegram_link_codes
  set used_at = now()
  where code = v_code_row.code;

  return jsonb_build_object('ok', true, 'user_id', v_code_row.user_id);
end;
$$;

revoke all on function public.internal_rpc_link_telegram(text, bigint, text) from public, anon, authenticated;
grant execute on function public.internal_rpc_link_telegram(text, bigint, text) to service_role;

-- Private Supabase Storage bucket for receipt images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "receipts_select_own" on storage.objects;
create policy "receipts_select_own"
  on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.clerk_user_id());

drop policy if exists "receipts_insert_own" on storage.objects;
create policy "receipts_insert_own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.clerk_user_id());

drop policy if exists "receipts_delete_own" on storage.objects;
create policy "receipts_delete_own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = public.clerk_user_id());

-- ============================================================
-- 4. ONBOARDING RPC (IDEMPOTENT WORKSPACE SEED FOR CLERK USERS)
-- ============================================================

create or replace function public.rpc_ensure_user_workspace(
  p_full_name text default '',
  p_username text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
  v_profile public.profiles;
  v_base_username text;
  v_candidate text;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  if not exists (select 1 from public.profiles where id = v_uid) then
    v_base_username := regexp_replace(
      lower(coalesce(nullif(trim(p_username), ''), nullif(trim(p_full_name), ''), '')),
      '[^a-z0-9_]',
      '',
      'g'
    );

    if char_length(v_base_username) < 3 then
      v_base_username := 'u_' || left(regexp_replace(lower(v_uid), '[^a-z0-9]', '', 'g'), 14);
    end if;
    v_candidate := left(v_base_username, 20);

    if exists (select 1 from public.profiles where lower(username) = lower(v_candidate)) then
      v_candidate := left(v_base_username, 15) || '_' || substr(md5(v_uid), 1, 4);
    end if;

    insert into public.profiles (id, username, full_name)
    values (v_uid, v_candidate, coalesce(trim(p_full_name), ''))
    on conflict (id) do nothing;
  end if;

  if not exists (select 1 from public.accounts where user_id = v_uid) then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values
      (v_uid, 'Dompet Utama', 'cash', 0, false, 0),
      (v_uid, 'Rekening Bank', 'bank', 0, false, 1),
      (v_uid, 'E-Wallet', 'ewallet', 0, false, 2),
      (v_uid, 'Dana Darurat', 'savings', 0, true, 3);
  end if;

  if not exists (select 1 from public.categories where user_id = v_uid) then
    insert into public.categories (user_id, name, type, budget_group, icon, is_default)
    values
      (v_uid, 'Makan & Minum', 'expense', 'needs', 'utensils', true),
      (v_uid, 'Transportasi', 'expense', 'needs', 'car', true),
      (v_uid, 'Tagihan & Utilitas', 'expense', 'needs', 'receipt', true),
      (v_uid, 'Kesehatan', 'expense', 'needs', 'heart', true),
      (v_uid, 'Belanja', 'expense', 'wants', 'shopping-bag', true),
      (v_uid, 'Hiburan', 'expense', 'wants', 'sparkles', true),
      (v_uid, 'Tabungan & Investasi', 'expense', 'savings', 'piggy-bank', true),
      (v_uid, 'Lainnya', 'expense', 'wants', 'tag', true),
      (v_uid, 'Gaji', 'income', null, 'briefcase', true),
      (v_uid, 'Freelance', 'income', null, 'laptop', true),
      (v_uid, 'Bisnis', 'income', null, 'store', true),
      (v_uid, 'Investasi', 'income', null, 'trending-up', true),
      (v_uid, 'Hadiah', 'income', null, 'gift', true)
    on conflict do nothing;
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  return v_profile;
end;
$$;

create or replace function public.rpc_delete_user_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := public.clerk_user_id();
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  delete from public.ai_usage_logs where user_id = v_uid;
  delete from public.dashboard_layouts where user_id = v_uid;
  delete from public.cron_delivery_logs where user_id = v_uid;
  delete from public.telegram_pending_drafts where user_id = v_uid;
  delete from public.telegram_link_codes where user_id = v_uid;
  delete from public.telegram_links where user_id = v_uid;
  delete from public.debt_payments where user_id = v_uid;
  delete from public.debts where user_id = v_uid;
  delete from public.investment_logs where user_id = v_uid;
  delete from public.investments where user_id = v_uid;
  delete from public.wishlist_items where user_id = v_uid;
  delete from public.goals where user_id = v_uid;
  delete from public.recurring_rules where user_id = v_uid;
  delete from public.budgets where user_id = v_uid;
  delete from public.transactions where user_id = v_uid;
  delete from public.accounts where user_id = v_uid;
  delete from public.categories where user_id = v_uid;
  delete from public.profiles where id = v_uid;
end;
$$;

-- ============================================================
-- 5. SUPABASE REALTIME PUBLICATION (IDEMPOTENT)
-- ============================================================

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'transactions',
    'accounts',
    'recurring_rules',
    'telegram_links',
    'debts',
    'goals',
    'wishlist_items',
    'categories'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end $$;

-- Refresh PostgREST schema cache so new RPCs are immediately callable
notify pgrst, 'reload schema';
