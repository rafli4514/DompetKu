-- ============================================================
-- DompetKu — Demo Data Seeder (Clerk Option A / text user_id)
-- ============================================================
-- Cara pakai di Supabase Dashboard -> SQL Editor:
--   1. Login sekali ke DompetKu (/dashboard) agar profil Clerk kamu terbuat,
--      lalu jalankan file ini langsung (mode 'AUTO' otomatis mendeteksi
--      jika hanya ada 1 profil di public.profiles).
--   2. Jika sudah ada lebih dari 1 user, ganti 'AUTO' di bawah dengan
--      Clerk User ID kamu (mis. 'user_2abc...'), yang bisa dicek via:
--        select id, full_name from public.profiles;
--   3. Ubah v_reset_user_data := true jika ingin menghapus data lama user
--      tersebut lalu isi ulang data demo dari nol.
-- ============================================================

do $$
declare
  -- Ganti 'AUTO' dengan Clerk User ID ('user_...') jika ada > 1 user di public.profiles
  v_uid text := 'AUTO';
  v_reset_user_data boolean := false;

  v_profile_count integer;
  v_month_start date := date_trunc('month', current_date)::date;
  v_prev_month_start date := (date_trunc('month', current_date) - interval '1 month')::date;

  -- Account IDs
  v_acc_cash uuid;
  v_acc_bca uuid;
  v_acc_ef uuid;
  v_acc_gopay uuid;
  v_acc_ovo uuid;
  v_acc_dana uuid;
  v_acc_cc_mandiri uuid;
  v_acc_cc_bca uuid;

  -- Category IDs
  v_cat_makan uuid;
  v_cat_transport uuid;
  v_cat_tagihan uuid;
  v_cat_kesehatan uuid;
  v_cat_belanja uuid;
  v_cat_hiburan uuid;
  v_cat_tabungan uuid;
  v_cat_gaji uuid;
  v_cat_freelance uuid;

  -- Entity IDs
  v_tx_split public.transactions;
  v_debt_laptop uuid;
begin
  -- 1. Resolve target Clerk user_id
  if v_uid = 'AUTO' or trim(v_uid) = '' then
    select count(*) into v_profile_count from public.profiles;
    if v_profile_count = 1 then
      select id into v_uid from public.profiles limit 1;
    elsif v_profile_count = 0 then
      raise exception 'Belum ada profil di public.profiles. Login sekali ke /dashboard dulu, atau isi v_uid dengan Clerk User ID kamu (user_...).';
    else
      raise exception 'Ditemukan % profil di public.profiles. Cek `select id, full_name from public.profiles;` lalu isi v_uid secara eksplisit.', v_profile_count;
    end if;
  end if;

  -- 2. Optional clean reset for this user
  if v_reset_user_data then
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
  elsif exists (
    select 1 from public.transactions
    where user_id = v_uid and idempotency_key = 'seed-v1-tx-01'
  ) then
    raise notice 'Data demo DompetKu sudah pernah di-seed untuk user %. Set v_reset_user_data := true jika ingin reset & seed ulang.', v_uid;
    return;
  end if;

  -- 3. Ensure profile exists
  insert into public.profiles (
    id, username, full_name, currency, timezone, payday,
    emergency_fund_months, target_needs_pct, target_wants_pct, target_savings_pct
  ) values (
    v_uid,
    left('u_' || regexp_replace(lower(v_uid), '[^a-z0-9]', '', 'g'), 20),
    'Pengguna DompetKu', 'IDR', 'Asia/Jakarta', 25, 6, 50, 30, 20
  )
  on conflict (id) do nothing;

  -- 4. Ensure default categories exist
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

  select id into v_cat_makan from public.categories where user_id = v_uid and lower(name) = 'makan & minum' and type = 'expense' limit 1;
  select id into v_cat_transport from public.categories where user_id = v_uid and lower(name) = 'transportasi' and type = 'expense' limit 1;
  select id into v_cat_tagihan from public.categories where user_id = v_uid and lower(name) = 'tagihan & utilitas' and type = 'expense' limit 1;
  select id into v_cat_kesehatan from public.categories where user_id = v_uid and lower(name) = 'kesehatan' and type = 'expense' limit 1;
  select id into v_cat_belanja from public.categories where user_id = v_uid and lower(name) = 'belanja' and type = 'expense' limit 1;
  select id into v_cat_hiburan from public.categories where user_id = v_uid and lower(name) = 'hiburan' and type = 'expense' limit 1;
  select id into v_cat_tabungan from public.categories where user_id = v_uid and lower(name) = 'tabungan & investasi' and type = 'expense' limit 1;
  select id into v_cat_gaji from public.categories where user_id = v_uid and lower(name) = 'gaji' and type = 'income' limit 1;
  select id into v_cat_freelance from public.categories where user_id = v_uid and lower(name) = 'freelance' and type = 'income' limit 1;

  -- 5. Create / reuse multi-accounts (balance starts at opening value, then transactions adjust atomically)
  select id into v_acc_bca from public.accounts where user_id = v_uid and lower(name) in ('bca utama', 'rekening bank') limit 1;
  if v_acc_bca is null then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values (v_uid, 'BCA Utama', 'bank', 4500000, false, 0)
    returning id into v_acc_bca;
  else
    update public.accounts set name = 'BCA Utama', balance = balance + 4500000, sort_order = 0 where id = v_acc_bca;
  end if;

  select id into v_acc_ef from public.accounts where user_id = v_uid and (is_emergency_fund = true or lower(name) = 'dana darurat') limit 1;
  if v_acc_ef is null then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values (v_uid, 'Tabungan Dana Darurat', 'savings', 16500000, true, 1)
    returning id into v_acc_ef;
  else
    update public.accounts set name = 'Tabungan Dana Darurat', balance = balance + 16500000, is_emergency_fund = true, sort_order = 1 where id = v_acc_ef;
  end if;

  select id into v_acc_gopay from public.accounts where user_id = v_uid and lower(name) in ('gopay', 'e-wallet') limit 1;
  if v_acc_gopay is null then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values (v_uid, 'GoPay', 'ewallet', 650000, false, 2)
    returning id into v_acc_gopay;
  else
    update public.accounts set name = 'GoPay', balance = balance + 650000, sort_order = 2 where id = v_acc_gopay;
  end if;

  select id into v_acc_ovo from public.accounts where user_id = v_uid and lower(name) = 'ovo' limit 1;
  if v_acc_ovo is null then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values (v_uid, 'OVO', 'ewallet', 580000, false, 3)
    returning id into v_acc_ovo;
  end if;

  select id into v_acc_dana from public.accounts where user_id = v_uid and lower(name) = 'dana' limit 1;
  if v_acc_dana is null then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values (v_uid, 'DANA', 'ewallet', 685000, false, 4)
    returning id into v_acc_dana;
  end if;

  select id into v_acc_cash from public.accounts where user_id = v_uid and lower(name) in ('dompet tunai', 'dompet utama') limit 1;
  if v_acc_cash is null then
    insert into public.accounts (user_id, name, type, balance, is_emergency_fund, sort_order)
    values (v_uid, 'Dompet Tunai', 'cash', 770000, false, 5)
    returning id into v_acc_cash;
  else
    update public.accounts set name = 'Dompet Tunai', balance = balance + 770000, sort_order = 5 where id = v_acc_cash;
  end if;

  select id into v_acc_cc_mandiri from public.accounts where user_id = v_uid and lower(name) = 'cc mandiri visa' limit 1;
  if v_acc_cc_mandiri is null then
    insert into public.accounts (user_id, name, type, balance, credit_limit, billing_day, due_day, is_emergency_fund, sort_order)
    values (v_uid, 'CC Mandiri Visa', 'credit_card', 870000, 12000000, 10, 27, false, 6)
    returning id into v_acc_cc_mandiri;
  end if;

  select id into v_acc_cc_bca from public.accounts where user_id = v_uid and lower(name) = 'cc bca everyday' limit 1;
  if v_acc_cc_bca is null then
    insert into public.accounts (user_id, name, type, balance, credit_limit, billing_day, due_day, is_emergency_fund, sort_order)
    values (v_uid, 'CC BCA Everyday', 'credit_card', 250000, 8000000, 15, 29, false, 7)
    returning id into v_acc_cc_bca;
  end if;

  -- 6. Seed atomic transactions (previous month + current month) via internal_rpc_record_transaction
  -- Previous month baseline (so month-over-month charts & trends populate!)
  perform public.internal_rpc_record_transaction(
    v_uid, 'income', v_acc_bca, null, v_cat_gaji, 10200000,
    'PT Teknologi Nusantara', 'Gaji bulan lalu',
    ((v_prev_month_start + 1) + time '08:30') at time zone 'Asia/Jakarta', null, '{}'::jsonb, 'web', 'seed-v1-tx-prev-01', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_bca, null, v_cat_tagihan, 1850000,
    'Kost & Listrik', 'Sewa bulanan & token listrik bulan lalu',
    ((v_prev_month_start + 3) + time '09:00') at time zone 'Asia/Jakarta', null, '{}'::jsonb, 'recurring', 'seed-v1-tx-prev-02', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_gopay, null, v_cat_makan, 1250000,
    'Makan & Kopi Bulanan', 'Pengeluaran makan bulan lalu',
    ((v_prev_month_start + 12) + time '13:00') at time zone 'Asia/Jakarta', null, '{}'::jsonb, 'web', 'seed-v1-tx-prev-03', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_ovo, null, v_cat_transport, 340000,
    'Grab & MRT Jakarta', 'Transportasi bulan lalu',
    ((v_prev_month_start + 16) + time '18:00') at time zone 'Asia/Jakarta', null, '{}'::jsonb, 'web', 'seed-v1-tx-prev-04', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'transfer', v_acc_bca, v_acc_ef, null, 2000000,
    'Setor Dana Darurat', 'Alokasi tabungan bulan lalu',
    ((v_prev_month_start + 20) + time '10:00') at time zone 'Asia/Jakarta', null, '{}'::jsonb, 'web', 'seed-v1-tx-prev-05', 0, false, false
  );

  -- Current month transactions
  perform public.internal_rpc_record_transaction(
    v_uid, 'income', v_acc_bca, null, v_cat_gaji, 10500000,
    'PT Teknologi Nusantara', 'Gaji Bulanan',
    greatest(v_month_start::timestamptz, now() - interval '14 days'), null, '{}'::jsonb, 'web', 'seed-v1-tx-01', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_bca, null, v_cat_tagihan, 1850000,
    'Kost & Listrik', 'Bayar sewa bulanan + token listrik',
    greatest(v_month_start::timestamptz, now() - interval '12 days'), null, '{}'::jsonb, 'recurring', 'seed-v1-tx-02', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'transfer', v_acc_bca, v_acc_gopay, null, 1000000,
    'Top Up GoPay', 'Isi saldo harian e-wallet',
    greatest(v_month_start::timestamptz, now() - interval '10 days'), null, '{}'::jsonb, 'web', 'seed-v1-tx-03', 0, false, false
  );

  -- Split bill transaction -> auto piutang below
  v_tx_split := public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_gopay, null, v_cat_makan, 300000,
    'Sushi Tei (Patungan)', 'Makan malam bertiga bareng Aldie & Budi',
    greatest(v_month_start::timestamptz, now() - interval '9 days'), null,
    '{"split_shares":[{"counterparty":"Aldie","amount":100000},{"counterparty":"Budi","amount":100000}]}'::jsonb,
    'web', 'seed-v1-tx-04', 200000, false, false
  );

  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_cc_mandiri, null, v_cat_belanja, 980000,
    'Tokopedia', 'Keyboard mekanikal kerja',
    greatest(v_month_start::timestamptz, now() - interval '7 days'), null, '{}'::jsonb, 'web_ai', 'seed-v1-tx-05', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_ovo, null, v_cat_transport, 260000,
    'Grab & MRT Jakarta', 'Komuter kerja',
    greatest(v_month_start::timestamptz, now() - interval '6 days'), null, '{}'::jsonb, 'web', 'seed-v1-tx-06', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'income', v_acc_bca, null, v_cat_freelance, 2400000,
    'Klien UI/UX Landing Page', 'Termin pelunasan proyek desain',
    greatest(v_month_start::timestamptz, now() - interval '5 days'), null, '{}'::jsonb, 'web', 'seed-v1-tx-07', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_cc_bca, null, v_cat_hiburan, 390000,
    'XXI & Spotify + Netflix', 'Nonton akhir pekan & langganan',
    greatest(v_month_start::timestamptz, now() - interval '4 days'), null, '{}'::jsonb, 'web', 'seed-v1-tx-08', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_gopay, null, v_cat_makan, 425000,
    'Superindo & Warteg', 'Belanja bahan dapur mingguan',
    greatest(v_month_start::timestamptz, now() - interval '3 days'), null, '{}'::jsonb, 'web_ai', 'seed-v1-tx-09', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_dana, null, v_cat_tagihan, 375000,
    'Biznet Home', 'Internet rumah bulanan',
    greatest(v_month_start::timestamptz, now() - interval '2 days'), null, '{}'::jsonb, 'recurring', 'seed-v1-tx-10', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_gopay, null, v_cat_makan, 28000,
    'Kopi Kenangan', 'Es kopi susu harian',
    greatest(v_month_start::timestamptz, now() - interval '1 day'), null, '{}'::jsonb, 'web_ai', 'seed-v1-tx-11', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_cash, null, v_cat_transport, 120000,
    'Pertamina & Parkir', 'Isi bensin motor & parkir',
    now() - interval '3 hours', null, '{}'::jsonb, 'web', 'seed-v1-tx-12', 0, false, false
  );
  perform public.internal_rpc_record_transaction(
    v_uid, 'expense', v_acc_gopay, null, v_cat_kesehatan, 85000,
    'Apotek K-24', 'Vitamin C & obat flu',
    now() - interval '1 hour', null, '{}'::jsonb, 'web', 'seed-v1-tx-13', 0, false, false
  );

  -- 7. Seed monthly budgets for current month
  insert into public.budgets (user_id, category_id, period_month, limit_amount)
  values
    (v_uid, v_cat_makan, v_month_start, 1500000),
    (v_uid, v_cat_tagihan, v_month_start, 2500000),
    (v_uid, v_cat_belanja, v_month_start, 900000),
    (v_uid, v_cat_transport, v_month_start, 600000),
    (v_uid, v_cat_hiburan, v_month_start, 500000),
    (v_uid, v_cat_kesehatan, v_month_start, 350000)
  on conflict (user_id, category_id, period_month) do update
    set limit_amount = excluded.limit_amount;

  -- 8. Seed goals
  insert into public.goals (user_id, title, target_amount, current_amount, deadline, linked_account_id, status, sort_order)
  values
    (v_uid, 'Upgrade MacBook Pro Kerja', 24000000, 15000000, (current_date + interval '5 months')::date, v_acc_bca, 'active', 0),
    (v_uid, 'Liburan Jepang Akhir Tahun', 18000000, 6500000, (current_date + interval '11 months')::date, null, 'active', 1);

  -- 9. Seed wishlist
  insert into public.wishlist_items (user_id, title, estimated_price, priority, sort_order, product_url, notes, status)
  values
    (v_uid, 'Monitor 27" 4K IPS', 4200000, 'high', 0, '', 'Untuk produktivitas coding harian', 'planned'),
    (v_uid, 'Sepatu Lari Daily Trainer', 1650000, 'medium', 1, '', 'Pengganti sepatu olahraga lama', 'planned'),
    (v_uid, 'Coffee Grinder Manual', 750000, 'low', 2, '', 'Hemat jajan kopi harian', 'planned');

  -- 10. Seed investments (with live market providers)
  insert into public.investments (user_id, name, asset_type, cost_basis, current_value, ticker, market_provider, units, sort_order, notes)
  values
    (v_uid, 'Bank Central Asia (BBCA)', 'saham', 8500000, 9450000, 'BBCA.JK', 'yahoo', 1000, 0, 'Saham blue-chip IDX 10 lot'),
    (v_uid, 'Sucorinvest Money Market', 'reksadana', 6000000, 6340000, null, 'manual', null, 1, 'RDPU likuid untuk parkir kas'),
    (v_uid, 'Bitcoin (BTC)', 'kripto', 4000000, 5200000, 'BTC', 'indodax', 0.003500, 2, 'DCA bulanan aset kripto'),
    (v_uid, 'Emas Logam Mulia', 'emas', 5200000, 6100000, 'XAU', 'gold_idr', 4.000000, 3, 'Tabungan emas 4 gram');

  -- 11. Seed debts & receivables (including Split Bill receivables + partial debt with payment log)
  insert into public.debts (user_id, direction, counterparty, total_amount, remaining_amount, start_date, due_date, status, origin_transaction_id, note)
  values
    (v_uid, 'receivable', 'Aldie', 100000, 100000, current_date - 9, current_date + 7, 'open', v_tx_split.id, 'Split bill: Sushi Tei (Patungan)'),
    (v_uid, 'receivable', 'Budi', 100000, 100000, current_date - 9, current_date + 7, 'open', v_tx_split.id, 'Split bill: Sushi Tei (Patungan)');

  insert into public.debts (user_id, direction, counterparty, total_amount, remaining_amount, start_date, due_date, status, note)
  values
    (v_uid, 'debt', 'Cicilan Laptop 0%', 6000000, 3000000, (current_date - interval '3 months')::date, (current_date + interval '3 months')::date, 'partial', 'Cicilan 6x @ Rp1.000.000')
  returning id into v_debt_laptop;

  insert into public.debt_payments (debt_id, user_id, amount, paid_at, note)
  values
    (v_debt_laptop, v_uid, 1000000, now() - interval '60 days', 'Cicilan ke-1'),
    (v_debt_laptop, v_uid, 1000000, now() - interval '30 days', 'Cicilan ke-2'),
    (v_debt_laptop, v_uid, 1000000, now() - interval '2 days', 'Cicilan ke-3');

  -- 12. Seed recurring rules
  insert into public.recurring_rules (user_id, title, type, account_id, category_id, amount, frequency, day_of_month, next_run_date, auto_create, is_active)
  values
    (v_uid, 'Gaji Bulanan', 'income', v_acc_bca, v_cat_gaji, 10500000, 'monthly', 25, (date_trunc('month', current_date + interval '1 month') + interval '24 days')::date, false, true),
    (v_uid, 'Sewa Kost & Listrik', 'expense', v_acc_bca, v_cat_tagihan, 1850000, 'monthly', 3, (date_trunc('month', current_date + interval '1 month') + interval '2 days')::date, false, true),
    (v_uid, 'Biznet Home Internet', 'expense', v_acc_dana, v_cat_tagihan, 375000, 'monthly', 22, (date_trunc('month', current_date + interval '1 month') + interval '21 days')::date, true, true),
    (v_uid, 'Spotify & Netflix', 'expense', v_acc_cc_bca, v_cat_hiburan, 195000, 'monthly', 17, (date_trunc('month', current_date + interval '1 month') + interval '16 days')::date, true, true);

  raise notice 'Seeder DompetKu berhasil dijalankan untuk user_id: %', v_uid;
end;
$$;
