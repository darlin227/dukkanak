-- =====================================================================
-- Migration 002 - per-invoice payment tracking  (version 1 -> version 2)
--
-- WHO NEEDS THIS: only if you already ran the VERSION 1 schema in a Supabase project and that project
-- already contains real customers/debts. A brand-new project does NOT need it.
--
-- ORDER: 1) run the new supabase/schema.sql  (adds the new columns/tables and replaces the functions)
--        2) run this file ONCE.
--
-- WHAT IT DOES (and what it never does):
--   * It never deletes or edits any customer balance, payment, invoice or history row.
--   * It only fills the NEW columns: it marks debt items of already-cancelled invoices as voided, and it
--     distributes each customer's EXISTING payments over that customer's debt items, oldest first
--     (the same rule the app uses from now on), writing payment_allocations rows as an audit trail.
--   * It prints a NOTICE for every customer whose stored balance differs from what the allocation implies
--     (this can happen for cancellations made with version 1, which could not know what was paid on which
--     invoice). Those balances are LEFT UNCHANGED; please review them manually.
--   * Safe to run again: customers that already have allocations are skipped.
-- =====================================================================

do $$
declare
  c        record;
  r        record;
  v_paid   numeric;
  v_left   numeric;
  v_use    numeric;
  v_rem    numeric;
  v_implied numeric;
  v_done   int := 0;
  v_diff   int := 0;
begin
  -- 1) cancelled invoices (version 1 kept the sale as status 'void')
  update public.debt_transactions t
     set voided = true
    from public.sales s
   where t.shop_id = s.shop_id and t.sale_id = s.id and s.status = 'void'
     and t.type = 'debt_added' and not t.voided;

  -- 2) allocate existing payments, customer by customer
  for c in select shop_id, id, total_debt from public.customers loop
    if exists (select 1 from public.payment_allocations a where a.shop_id = c.shop_id and a.payment_tx_id in
                 (select id from public.debt_transactions where shop_id = c.shop_id and customer_id = c.id)
               or (a.shop_id = c.shop_id and a.payment_tx_id = 'legacy' and a.item_tx_id in
                 (select id from public.debt_transactions where shop_id = c.shop_id and customer_id = c.id))) then
      continue; -- already migrated
    end if;

    select coalesce(sum(amount), 0) into v_paid
      from public.debt_transactions
     where shop_id = c.shop_id and customer_id = c.id and type = 'payment_made';

    v_left := v_paid;
    for r in
      select id, amount, sale_id from public.debt_transactions
       where shop_id = c.shop_id and customer_id = c.id and type = 'debt_added' and not voided
       order by created_at, seq
    loop
      exit when v_left <= 0;
      v_rem := r.amount;                       -- nothing was allocated yet
      v_use := least(v_rem, v_left);
      update public.debt_transactions set paid_amount = v_use where shop_id = c.shop_id and id = r.id;
      insert into public.payment_allocations(shop_id, id, payment_tx_id, item_tx_id, sale_id, amount)
      values (c.shop_id, 'legacy:' || r.id, 'legacy', r.id, r.sale_id, v_use)
      on conflict (shop_id, id) do nothing;
      v_left := v_left - v_use;
    end loop;

    select coalesce(sum(amount - paid_amount), 0) into v_implied
      from public.debt_transactions
     where shop_id = c.shop_id and customer_id = c.id and type = 'debt_added' and not voided;

    v_done := v_done + 1;
    if abs(v_implied - c.total_debt) > 0.001 then
      v_diff := v_diff + 1;
      raise notice 'REVIEW customer % (shop %): stored balance % but invoices/payments imply % - left unchanged', c.id, c.shop_id, c.total_debt, v_implied;
    end if;
  end loop;

  raise notice 'migration 002 finished: % customers processed, % need a manual review', v_done, v_diff;
end $$;
