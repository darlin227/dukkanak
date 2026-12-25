-- =====================================================================
-- Dukkanak (دكانتك) - Supabase schema, version 2
-- Run this in: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
-- It is safe to run again, and it also UPGRADES a project that already ran version 1
-- (it only adds missing columns/tables and replaces the functions; it never deletes data).
-- If you ran version 1 and already have real debt data, ALSO run
--   supabase/migrations/002_invoice_payment_allocation.sql   (once, after this file).
--
-- Security model
--   * One Supabase Auth user = one shop. Every row has shop_id = that user's id.
--   * Row Level Security lets a user SELECT only their own rows (policies below).
--   * Nobody can INSERT/UPDATE/DELETE tables directly (no write policies, write privileges revoked).
--     All changes go through public.apply_op(), a SECURITY DEFINER function that
--       - rejects anonymous callers, and uses auth.uid() as the shop id for EVERY statement,
--       - applies each operation id at most once (idempotent) inside ONE transaction,
--       - validates its input.
--   * Stock and debt are changed by adding/subtracting, never overwritten.
--   * Debt accounting: customers.total_debt = sum(amount - paid_amount) over the customer's
--     non-cancelled debt items (debt_transactions of type 'debt_added'). A payment is applied to the
--     oldest unpaid items first and recorded in payment_allocations, so the paid part of EVERY invoice
--     is known exactly. Cancelling an invoice reverses only its unpaid part.
-- This logic MUST match src/lib/ops.ts (applyOp).
-- =====================================================================

-- ---------- tables ----------------------------------------------------

create table if not exists public.shop_settings (
  shop_id     uuid primary key references auth.users(id) on delete cascade,
  shop_name   text not null default '',
  currency    text not null default 'د.ج',
  phone       text not null default '',
  address     text not null default '',
  updated_at  timestamptz not null default now()
);

create table if not exists public.products (
  shop_id            uuid not null references auth.users(id) on delete cascade,
  id                 text not null,
  name               text not null default '',
  category           text not null default '',
  price              numeric not null default 0,
  cost_price         numeric not null default 0,
  quantity           numeric not null default 0,
  min_quantity_alert numeric not null default 5,
  barcode            text,
  unit               text not null default '',
  image_path         text,
  deleted            boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  primary key (shop_id, id)
);

create table if not exists public.customers (
  shop_id          uuid not null references auth.users(id) on delete cascade,
  id               text not null,
  name             text not null default '',
  phone            text not null default '',
  notes            text,
  total_debt       numeric not null default 0,
  deleted          boolean not null default false,
  created_at       timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  primary key (shop_id, id)
);

-- Debt ledger. Rows of type 'debt_added' are the individual debt ITEMS (an invoice on credit, a manual debt,
-- or an opening balance); paid_amount is how much of that exact item has been paid; voided = cancelled invoice.
create table if not exists public.debt_transactions (
  shop_id         uuid not null references auth.users(id) on delete cascade,
  id              text not null,
  customer_id     text not null,
  date            text not null,
  type            text not null check (type in ('debt_added','payment_made','debt_voided')),
  amount          numeric not null default 0,
  remaining_after numeric not null default 0,
  note            text not null default '',
  sale_id         text,
  created_at      timestamptz not null default now(),
  primary key (shop_id, id)
);
-- columns added in version 2 (no-ops on a fresh install; they upgrade a version-1 project)
alter table public.debt_transactions
add column paid_amount numeric not null default 0;
alter table public.debt_transactions
add column voided boolean not null default false;
alter table public.debt_transactions
add column seq bigint generated always as identity;
-- Which payment paid how much of which debt item (audit trail of the allocation).
create table if not exists public.payment_allocations (
  shop_id       uuid not null references auth.users(id) on delete cascade,
  id            text not null,
  payment_tx_id text not null,
  item_tx_id    text not null,
  sale_id       text,
  amount        numeric not null check (amount > 0),
  created_at    timestamptz not null default now(),
  primary key (shop_id, id)
);

create table if not exists public.sales (
  shop_id        uuid not null references auth.users(id) on delete cascade,
  id             text not null,
  invoice_number text not null default '',
  ts             timestamptz not null default now(),
  items          jsonb not null default '[]'::jsonb,
  total_amount   numeric not null default 0,
  total_cost     numeric not null default 0,
  profit         numeric not null default 0,
  payment_type   text not null default 'cash' check (payment_type in ('cash','debt')),
  customer_id    text,
  customer_name  text,
  notes          text,
  status         text not null default 'active' check (status in ('active','void')),
  voided_at      timestamptz,
  primary key (shop_id, id)
);

create table if not exists public.purchases (
  shop_id      uuid not null references auth.users(id) on delete cascade,
  id           text not null,
  product_id   text not null,
  product_name text not null default '',
  quantity     numeric not null default 0,
  cost_price   numeric not null default 0,
  note         text,
  ts           timestamptz not null default now(),
  primary key (shop_id, id)
);

-- Audit trail of every stock change (the "ledger"). products.quantity is the running total.
create table if not exists public.stock_movements (
  shop_id    uuid not null references auth.users(id) on delete cascade,
  id         text not null,
  product_id text not null,
  delta      numeric not null,
  kind       text not null check (kind in ('opening','sale','void','purchase','adjust')),
  ref_id     text,
  ts         timestamptz not null default now(),
  primary key (shop_id, id)
);

-- One row per operation already applied. This is what makes retries safe (idempotency).
create table if not exists public.ops_log (
  shop_id    uuid not null references auth.users(id) on delete cascade,
  op_id      text not null,
  type       text not null,
  created_at timestamptz not null default now(),
  primary key (shop_id, op_id)
);

create index if not exists sales_shop_ts_idx on public.sales (shop_id, ts desc);
create index if not exists debt_tx_customer_idx on public.debt_transactions (shop_id, customer_id);
create index if not exists debt_tx_sale_idx on public.debt_transactions (shop_id, sale_id) where sale_id is not null;
create index if not exists stock_mov_product_idx on public.stock_movements (shop_id, product_id);
create index if not exists pay_alloc_item_idx on public.payment_allocations (shop_id, item_tx_id);

-- ---------- Row Level Security ---------------------------------------

do $$
declare t text;
begin
  foreach t in array array['shop_settings','products','customers','debt_transactions','payment_allocations','sales','purchases','stock_movements','ops_log']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner can read" on public.%I', t);
    execute format('create policy "owner can read" on public.%I for select to authenticated using (shop_id = (select auth.uid()))', t);
    -- No insert/update/delete policies on purpose: writes only happen via apply_op().
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------- internal helper: apply a payment to the oldest unpaid items -------

create or replace function public._allocate_payment(p_shop uuid, p_customer text, p_payment_tx text, p_amount numeric, p_ts timestamptz)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r      record;
  v_left numeric := p_amount;
  v_rem  numeric;
  v_use  numeric;
begin
  for r in
    select id, amount, paid_amount, sale_id
    from debt_transactions
    where shop_id = p_shop and customer_id = p_customer and type = 'debt_added' and not voided
    order by created_at, seq
    for update
  loop
    exit when v_left <= 0;
    v_rem := r.amount - r.paid_amount;
    continue when v_rem <= 0;
    v_use := least(v_rem, v_left);
    update debt_transactions set paid_amount = paid_amount + v_use where shop_id = p_shop and id = r.id;
    insert into payment_allocations(shop_id, id, payment_tx_id, item_tx_id, sale_id, amount, created_at)
    values (p_shop, p_payment_tx || ':' || r.id, p_payment_tx, r.id, r.sale_id, v_use, p_ts)
    on conflict (shop_id, id) do nothing;
    v_left := v_left - v_use;
  end loop;
end;
$$;

-- Only apply_op() may call the helper (it takes the shop id as a parameter, so users must never call it).
revoke all on function public._allocate_payment(uuid, text, text, numeric, timestamptz) from public, anon, authenticated;

-- ---------- the single write entry point -----------------------------

create or replace function public.apply_op(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_id      text := p->>'id';
  v_type    text := p->>'type';
  v_ts      timestamptz := coalesce(nullif(p->>'ts','')::timestamptz, now());
  v_pid     text;
  v_cid     text;
  v_tx      text := p->>'txId';
  v_txid    text;
  s         jsonb;
  pr        jsonb;
  f         jsonb;
  item      jsonb;
  ord       int;
  qty       numeric;
  amt       numeric;
  v_total   numeric;
  v_cur     numeric;
  v_red     numeric;
  v_note    text;
  v_sale    public.sales%rowtype;
  v_item_id     text;
  v_item_amount numeric;
  v_item_paid   numeric;
begin
  -- ---- who is calling, and basic sanity ------------------------------------------------
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' or v_id is null or v_type is null
     or length(v_id) > 100 or length(v_type) > 40 or length(p::text) > 200000 then
    raise exception 'invalid operation' using errcode = '22023';
  end if;

  -- ---- idempotency: an operation id is applied at most once per shop -------------------
  -- (a concurrent duplicate waits for the first one to commit, then sees the conflict)
  insert into ops_log(shop_id, op_id, type) values (v_uid, v_id, v_type)
  on conflict do nothing;
  if not found then
    return jsonb_build_object('status', 'duplicate');
  end if;

  -- ---- products ------------------------------------------------------------------------
  if v_type = 'product_create' then
    pr := p->'product';
    if coalesce(pr->>'id','') = '' or length(pr->>'id') > 100
       or coalesce((pr->>'price')::numeric,0) < 0 or coalesce((pr->>'costPrice')::numeric,0) < 0 then
      raise exception 'invalid product' using errcode = '22023';
    end if;
    if nullif(pr->>'imagePath','') is not null and left(pr->>'imagePath', length(v_uid::text) + 1) <> v_uid::text || '/' then
      raise exception 'invalid image path' using errcode = '22023';
    end if;
    insert into products(shop_id, id, name, category, price, cost_price, quantity, min_quantity_alert, barcode, unit, image_path, updated_at)
    values (v_uid, pr->>'id', coalesce(pr->>'name',''), coalesce(pr->>'category',''),
            coalesce((pr->>'price')::numeric,0), coalesce((pr->>'costPrice')::numeric,0),
            coalesce((pr->>'quantity')::numeric,0), coalesce((pr->>'minQuantityAlert')::numeric,5),
            nullif(pr->>'barcode',''), coalesce(pr->>'unit',''), nullif(pr->>'imagePath',''), v_ts)
    on conflict (shop_id, id) do nothing;
    if found and coalesce((pr->>'quantity')::numeric,0) <> 0 then
      insert into stock_movements(shop_id, id, product_id, delta, kind, ref_id, ts)
      values (v_uid, v_id || ':0', pr->>'id', (pr->>'quantity')::numeric, 'opening', v_id, v_ts);
    end if;

  elsif v_type = 'product_update' then
    f := p->'fields';
    if f is null or jsonb_typeof(f) <> 'object' then
      raise exception 'invalid fields' using errcode = '22023';
    end if;
    update products set
      name               = case when f ? 'name' then coalesce(f->>'name','') else name end,
      category           = case when f ? 'category' then coalesce(f->>'category','') else category end,
      price              = case when f ? 'price' then greatest(0, coalesce((f->>'price')::numeric,0)) else price end,
      cost_price         = case when f ? 'costPrice' then greatest(0, coalesce((f->>'costPrice')::numeric,0)) else cost_price end,
      min_quantity_alert = case when f ? 'minQuantityAlert' then coalesce((f->>'minQuantityAlert')::numeric,5) else min_quantity_alert end,
      barcode            = case when f ? 'barcode' then nullif(f->>'barcode','') else barcode end,
      unit               = case when f ? 'unit' then coalesce(f->>'unit','') else unit end,
      updated_at         = v_ts
    where shop_id = v_uid and id = p->>'productId';

  elsif v_type = 'product_delete' then
    update products set deleted = true, updated_at = v_ts where shop_id = v_uid and id = p->>'productId';

  elsif v_type = 'product_image' then
    -- a photo path must live inside the caller's own storage folder
    if nullif(p->>'imagePath','') is not null and left(p->>'imagePath', length(v_uid::text) + 1) <> v_uid::text || '/' then
      raise exception 'invalid image path' using errcode = '22023';
    end if;
    update products set image_path = nullif(p->>'imagePath',''), updated_at = v_ts
    where shop_id = v_uid and id = p->>'productId';

  elsif v_type = 'stock_adjust' then
    qty := (p->>'delta')::numeric;
    if qty is null or abs(qty) > 1000000000 then
      raise exception 'invalid delta' using errcode = '22023';
    end if;
    update products set quantity = quantity + qty, updated_at = v_ts
    where shop_id = v_uid and id = p->>'productId' and not deleted;
    if found then
      insert into stock_movements(shop_id, id, product_id, delta, kind, ref_id, ts)
      values (v_uid, v_id || ':0', p->>'productId', qty, 'adjust', v_id, v_ts);
    end if;

  elsif v_type = 'purchase_create' then
    pr  := p->'purchase';
    v_pid := pr->>'productId';
    qty := coalesce((pr->>'quantity')::numeric, 0);
    if coalesce(pr->>'id','') = '' or v_pid is null or qty <= 0 or coalesce((pr->>'costPrice')::numeric,0) < 0 then
      raise exception 'invalid purchase' using errcode = '22023';
    end if;
    insert into purchases(shop_id, id, product_id, product_name, quantity, cost_price, note, ts)
    values (v_uid, pr->>'id', v_pid, coalesce(pr->>'productName',''), qty,
            coalesce((pr->>'costPrice')::numeric,0), nullif(pr->>'note',''), v_ts)
    on conflict (shop_id, id) do nothing;
    update products set
      quantity   = quantity + qty,
      cost_price = case when coalesce((pr->>'costPrice')::numeric,0) > 0 then (pr->>'costPrice')::numeric else cost_price end,
      updated_at = v_ts
    where shop_id = v_uid and id = v_pid and not deleted;
    if found then
      insert into stock_movements(shop_id, id, product_id, delta, kind, ref_id, ts)
      values (v_uid, v_id || ':0', v_pid, qty, 'purchase', pr->>'id', v_ts);
    end if;

  -- ---- sales ---------------------------------------------------------------------------
  elsif v_type = 'sale_create' then
    s := p->'sale';
    if coalesce(s->>'id','') = '' or coalesce((s->>'totalAmount')::numeric,0) < 0
       or jsonb_typeof(coalesce(s->'items','[]'::jsonb)) <> 'array' then
      raise exception 'invalid sale' using errcode = '22023';
    end if;
    if coalesce(s->>'paymentType','cash') = 'debt' and coalesce(s->>'customerId','') = '' then
      raise exception 'a credit sale needs a customer' using errcode = '22023';
    end if;
    for item in select value from jsonb_array_elements(coalesce(s->'items','[]'::jsonb))
    loop
      if coalesce((item->>'quantity')::numeric, 0) <= 0 then
        raise exception 'invalid sale quantity' using errcode = '22023';
      end if;
    end loop;

    insert into sales(shop_id, id, invoice_number, ts, items, total_amount, total_cost, profit,
                      payment_type, customer_id, customer_name, notes, status)
    values (v_uid, s->>'id', coalesce(s->>'invoiceNumber',''), coalesce(nullif(s->>'timestamp','')::timestamptz, v_ts),
            coalesce(s->'items','[]'::jsonb), coalesce((s->>'totalAmount')::numeric,0),
            coalesce((s->>'totalCost')::numeric,0), coalesce((s->>'profit')::numeric,0),
            coalesce(s->>'paymentType','cash'), nullif(s->>'customerId',''), nullif(s->>'customerName',''),
            nullif(s->>'notes',''), 'active')
    on conflict (shop_id, id) do nothing;
    if not found then
      return jsonb_build_object('status', 'duplicate_sale');
    end if;

    -- stock: subtract only what was sold (may go below zero on purpose; the app warns the owner)
    for item, ord in select value, ordinality from jsonb_array_elements(coalesce(s->'items','[]'::jsonb)) with ordinality
    loop
      qty := coalesce((item->>'quantity')::numeric, 0);
      update products set quantity = quantity - qty, updated_at = v_ts
      where shop_id = v_uid and id = item->>'productId' and not deleted;
      if found then
        insert into stock_movements(shop_id, id, product_id, delta, kind, ref_id, ts)
        values (v_uid, v_id || ':' || ord, item->>'productId', -qty, 'sale', s->>'id', v_ts);
      end if;
    end loop;

    -- credit sale: create the debt ITEM for this invoice (paid_amount starts at 0)
    if s->>'paymentType' = 'debt' then
      v_cid := s->>'customerId';
      amt   := coalesce((s->>'totalAmount')::numeric, 0);
      insert into customers(shop_id, id, name, created_at, last_activity_at)
      values (v_uid, v_cid, coalesce(nullif(trim(s->>'customerName'),''), 'زبون'), v_ts, v_ts)
      on conflict (shop_id, id) do nothing;
      update customers set total_debt = total_debt + amt, last_activity_at = v_ts
      where shop_id = v_uid and id = v_cid
      returning total_debt into v_total;
      select 'شراء: ' || string_agg((i->>'quantity') || ' × ' || (i->>'productName'), '، ')
        into v_note from jsonb_array_elements(coalesce(s->'items','[]'::jsonb)) i;
      insert into debt_transactions(shop_id, id, customer_id, date, type, amount, remaining_after, note, sale_id, created_at, paid_amount)
      values (v_uid, coalesce(v_tx, v_id || ':tx'), v_cid, to_char(v_ts at time zone 'UTC','YYYY-MM-DD'),
              'debt_added', amt, v_total, coalesce(v_note,'شراء'), s->>'id', v_ts, 0)
      on conflict (shop_id, id) do nothing;
    end if;

  elsif v_type = 'sale_void' then
    -- The status flip is the guard: only the call that changes 'active' -> 'void' reverses anything.
    update sales set status = 'void', voided_at = v_ts
    where shop_id = v_uid and id = p->>'saleId' and status = 'active'
    returning * into v_sale;
    if not found then
      return jsonb_build_object('status', 'already_void_or_missing');
    end if;

    -- stock returns exactly once
    for item, ord in select value, ordinality from jsonb_array_elements(v_sale.items) with ordinality
    loop
      qty := coalesce((item->>'quantity')::numeric, 0);
      update products set quantity = quantity + qty, updated_at = v_ts
      where shop_id = v_uid and id = item->>'productId' and not deleted;
      if found then
        insert into stock_movements(shop_id, id, product_id, delta, kind, ref_id, ts)
        values (v_uid, v_id || ':' || ord, item->>'productId', qty, 'void', v_sale.id, v_ts);
      end if;
    end loop;

    -- credit sale: take back ONLY the unpaid part of THIS invoice. Payments are never touched.
    if v_sale.payment_type = 'debt' and v_sale.customer_id is not null then
      select total_debt into v_cur from customers
      where shop_id = v_uid and id = v_sale.customer_id for update;      -- same lock order as payments: customer first
      if found then
        select id, amount, paid_amount into v_item_id, v_item_amount, v_item_paid
        from debt_transactions
        where shop_id = v_uid and customer_id = v_sale.customer_id and type = 'debt_added'
              and sale_id = v_sale.id and not voided
        for update;
        if found then
          v_red   := least(greatest(0, v_item_amount - v_item_paid), v_cur);
          v_total := v_cur - v_red;
          update debt_transactions set voided = true where shop_id = v_uid and id = v_item_id;
          update customers set total_debt = v_total, last_activity_at = v_ts
          where shop_id = v_uid and id = v_sale.customer_id;
          insert into debt_transactions(shop_id, id, customer_id, date, type, amount, remaining_after, note, sale_id, created_at)
          values (v_uid, coalesce(v_tx, v_id || ':tx'), v_sale.customer_id, to_char(v_ts at time zone 'UTC','YYYY-MM-DD'),
                  'debt_voided', v_red, v_total,
                  'إلغاء الفاتورة ' || v_sale.invoice_number
                    || case when v_item_paid > 0 then ' — المدفوع سابقاً ' || v_item_paid || ' يبقى مسجلاً كدفعة مستلمة' else '' end,
                  v_sale.id, v_ts)
          on conflict (shop_id, id) do nothing;
        end if;
      end if;
    end if;

  -- ---- customers & debts ---------------------------------------------------------------
  elsif v_type = 'customer_create' then
    pr  := p->'customer';
    amt := coalesce((pr->>'initialDebt')::numeric, 0);
    if coalesce(pr->>'id','') = '' or length(pr->>'id') > 100 or amt < 0 then
      raise exception 'invalid customer' using errcode = '22023';
    end if;
    insert into customers(shop_id, id, name, phone, notes, total_debt, created_at, last_activity_at)
    values (v_uid, pr->>'id', trim(coalesce(pr->>'name','')), trim(coalesce(pr->>'phone','')), nullif(pr->>'notes',''), amt, v_ts, v_ts)
    on conflict (shop_id, id) do nothing;
    if found and amt > 0 then
      insert into debt_transactions(shop_id, id, customer_id, date, type, amount, remaining_after, note, created_at, paid_amount)
      values (v_uid, coalesce(v_tx, v_id || ':tx'), pr->>'id', to_char(v_ts at time zone 'UTC','YYYY-MM-DD'),
              'debt_added', amt, amt, 'رصيد سابق / افتتاح الحساب', v_ts, 0);
    end if;

  elsif v_type = 'debt_payment' then
    v_cid := p->>'customerId';
    amt   := coalesce((p->>'amount')::numeric, 0);
    if amt <= 0 then
      raise exception 'invalid amount' using errcode = '22023';
    end if;
    select total_debt into v_cur from customers where shop_id = v_uid and id = v_cid for update;
    if found then
      v_total := greatest(0, v_cur - amt);
      v_txid  := coalesce(v_tx, v_id || ':tx');
      update customers set total_debt = v_total, last_activity_at = v_ts where shop_id = v_uid and id = v_cid;
      insert into debt_transactions(shop_id, id, customer_id, date, type, amount, remaining_after, note, created_at)
      values (v_uid, v_txid, v_cid, to_char(v_ts at time zone 'UTC','YYYY-MM-DD'),
              'payment_made', amt, v_total, coalesce(nullif(p->>'note',''),'تسديد دفعة نقدية'), v_ts);
      perform public._allocate_payment(v_uid, v_cid, v_txid, amt, v_ts);   -- oldest unpaid items first
    end if;

  elsif v_type = 'debt_add' then
    v_cid := p->>'customerId';
    amt   := coalesce((p->>'amount')::numeric, 0);
    if amt <= 0 then
      raise exception 'invalid amount' using errcode = '22023';
    end if;
    update customers set total_debt = total_debt + amt, last_activity_at = v_ts
    where shop_id = v_uid and id = v_cid
    returning total_debt into v_total;
    if found then
      insert into debt_transactions(shop_id, id, customer_id, date, type, amount, remaining_after, note, created_at, paid_amount)
      values (v_uid, coalesce(v_tx, v_id || ':tx'), v_cid, to_char(v_ts at time zone 'UTC','YYYY-MM-DD'),
              'debt_added', amt, v_total, coalesce(nullif(p->>'note',''),'إضافة دين جديد بالدفتر'), v_ts, 0);
    end if;

  elsif v_type = 'debt_settle' then
    v_cid := p->>'customerId';
    select total_debt into v_cur from customers where shop_id = v_uid and id = v_cid for update;
    if found then
      v_txid := coalesce(v_tx, v_id || ':tx');
      update customers set total_debt = 0, last_activity_at = v_ts where shop_id = v_uid and id = v_cid;
      insert into debt_transactions(shop_id, id, customer_id, date, type, amount, remaining_after, note, created_at)
      values (v_uid, v_txid, v_cid, to_char(v_ts at time zone 'UTC','YYYY-MM-DD'),
              'payment_made', v_cur, 0, 'تسديد كامل الحساب (خالص)', v_ts);
      if v_cur > 0 then
        perform public._allocate_payment(v_uid, v_cid, v_txid, v_cur, v_ts);
      end if;
    end if;

  elsif v_type = 'customer_delete' then
    update customers set deleted = true where shop_id = v_uid and id = p->>'customerId';

  elsif v_type = 'settings_update' then
    pr := p->'settings';
    insert into shop_settings(shop_id, shop_name, currency, phone, address, updated_at)
    values (v_uid, coalesce(pr->>'shopName',''), coalesce(nullif(pr->>'currency',''),'د.ج'),
            coalesce(pr->>'phone',''), coalesce(pr->>'address',''), v_ts)
    on conflict (shop_id) do update set
      shop_name = excluded.shop_name, currency = excluded.currency,
      phone = excluded.phone, address = excluded.address, updated_at = excluded.updated_at;

  else
    raise exception 'unknown operation type: %', v_type using errcode = '22023';
  end if;

  return jsonb_build_object('status', 'applied');
end;
$$;

-- Only signed-in users can call it (and the function itself also rejects a missing auth.uid()).
revoke all on function public.apply_op(jsonb) from public, anon;
grant execute on function public.apply_op(jsonb) to authenticated;

-- ---------- product photos (Supabase Storage, private bucket) -------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];

-- Each user may only touch files inside their own folder: <user-id>/...  (the bucket is NOT public)
drop policy if exists "product images: read own" on storage.objects;
drop policy if exists "product images: insert own" on storage.objects;
drop policy if exists "product images: update own" on storage.objects;
drop policy if exists "product images: delete own" on storage.objects;

create policy "product images: read own" on storage.objects for select to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product images: insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product images: update own" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product images: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- realtime (changes on one device appear on the others) ----------

do $$
declare t text;
begin
  foreach t in array array['shop_settings','products','customers','debt_transactions','sales']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null; -- already added
    end;
  end loop;
end $$;
