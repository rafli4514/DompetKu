-- ============================================================
-- DompetKu — Clean Reset for Clerk Option A (Fresh / Dev DB Only!)
-- Jalankan script ini HANYA jika database dev kamu masih kosong
-- dan sebelumnya pernah menjalankan schema Supabase Auth (uuid).
-- Setelah selesai, langsung jalankan supabase/schema.sql.
-- ============================================================

drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user() cascade;

drop function if exists public.rpc_ensure_user_workspace(text) cascade;
drop function if exists public.rpc_ensure_user_workspace(text, text) cascade;
drop function if exists public.rpc_delete_user_account() cascade;
drop function if exists public.rpc_create_account(text, text, bigint, bigint, smallint, smallint, boolean) cascade;
drop function if exists public.rpc_delete_account(uuid, boolean) cascade;
drop function if exists public.rpc_record_transaction(text, uuid, uuid, uuid, bigint, text, text, timestamptz, text, jsonb, text, text) cascade;
drop function if exists public.rpc_update_transaction(uuid, text, uuid, uuid, uuid, bigint, text, text, timestamptz) cascade;
drop function if exists public.rpc_delete_transaction(uuid) cascade;
drop function if exists public.rpc_record_split_bill(uuid, uuid, bigint, text, text, timestamptz, jsonb) cascade;
drop function if exists public.rpc_create_debt(text, text, bigint, date, date, text, uuid) cascade;
drop function if exists public.rpc_pay_debt(uuid, bigint, uuid, boolean, text) cascade;
drop function if exists public.rpc_update_debt(uuid, text, date, text) cascade;
drop function if exists public.rpc_delete_debt(uuid) cascade;
drop function if exists public.rpc_contribute_goal(uuid, bigint, uuid) cascade;
drop function if exists public.rpc_record_investment_tx(uuid, text, bigint, uuid, text) cascade;
drop function if exists public.rpc_convert_wishlist_to_goal(uuid, date, uuid) cascade;
drop function if exists public.rpc_purchase_wishlist_item(uuid, uuid, uuid, bigint) cascade;
drop function if exists public.rpc_execute_recurring_rule(uuid, date) cascade;
drop function if exists public.rpc_check_and_log_ai_usage(text) cascade;
drop function if exists public.rpc_update_telegram_prefs(boolean, boolean, boolean) cascade;
drop function if exists public.internal_rpc_record_transaction(uuid, text, uuid, uuid, uuid, bigint, text, text, timestamptz, text, jsonb, text, text, bigint, boolean, boolean) cascade;
drop function if exists public.internal_rpc_record_transaction(text, text, uuid, uuid, uuid, bigint, text, text, timestamptz, text, jsonb, text, text, bigint, boolean, boolean) cascade;
drop function if exists public.internal_rpc_execute_recurring_rule(uuid, uuid, date) cascade;
drop function if exists public.internal_rpc_execute_recurring_rule(text, uuid, date) cascade;
drop function if exists public.internal_rpc_link_telegram(text, bigint, text) cascade;
drop function if exists public._apply_tx_balance(text, uuid, uuid, bigint, integer) cascade;
drop function if exists public.clerk_user_id() cascade;

drop table if exists public.ai_usage_logs cascade;
drop table if exists public.dashboard_layouts cascade;
drop table if exists public.cron_delivery_logs cascade;
drop table if exists public.telegram_pending_drafts cascade;
drop table if exists public.telegram_link_codes cascade;
drop table if exists public.telegram_links cascade;
drop table if exists public.recurring_rules cascade;
drop table if exists public.debt_payments cascade;
drop table if exists public.debts cascade;
drop table if exists public.investment_logs cascade;
drop table if exists public.investments cascade;
drop table if exists public.wishlist_items cascade;
drop table if exists public.goals cascade;
drop table if exists public.budgets cascade;
drop table if exists public.transactions cascade;
drop table if exists public.categories cascade;
drop table if exists public.accounts cascade;
drop table if exists public.profiles cascade;

notify pgrst, 'reload schema';
