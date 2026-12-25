-- =====================================================================
-- MANUAL database self-test for apply_op()  -- NOT executed by the author (no PostgreSQL available there).
-- Run it yourself in a Supabase project, in the SQL Editor. It changes NOTHING permanently: everything runs
-- inside one transaction that is rolled back at the end.
--
-- BEFORE RUNNING: create two shops in the app (or Authentication -> Users), then paste their user ids
-- (uuid) below in place of USER_A_ID and USER_B_ID.
-- Every check prints "PASS ..." (NOTICE) or stops with an error "FAIL ...".
-- =====================================================================
begin;

do $$
declare
  ua uuid := 'USER_A_ID';
  ub uuid := 'USER_B_ID';
  r  jsonb;
  n  numeric;
  c  int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', ua::text, true);

  -- product + two credit invoices (A=100, B=200) + payment 150 (=> A paid 100, B paid 50)
  perform public.apply_op('{"id":"t1","type":"product_create","ts":"2026-01-01T10:00:00Z","product":{"id":"p1","name":"x","price":100,"costPrice":80,"quantity":50,"minQuantityAlert":1,"unit":"u"}}');
  perform public.apply_op('{"id":"t2","type":"sale_create","ts":"2026-01-01T10:01:00Z","txId":"tx-a","sale":{"id":"sa","invoiceNumber":"INV-A","timestamp":"2026-01-01T10:01:00Z","items":[{"productId":"p1","productName":"x","quantity":1,"unitPrice":100,"costPrice":80,"subtotal":100}],"totalAmount":100,"totalCost":80,"profit":20,"paymentType":"debt","customerId":"c1","customerName":"Ahmad"}}');
  perform public.apply_op('{"id":"t3","type":"sale_create","ts":"2026-01-01T10:02:00Z","txId":"tx-b","sale":{"id":"sb","invoiceNumber":"INV-B","timestamp":"2026-01-01T10:02:00Z","items":[{"productId":"p1","productName":"x","quantity":2,"unitPrice":100,"costPrice":80,"subtotal":200}],"totalAmount":200,"totalCost":160,"profit":40,"paymentType":"debt","customerId":"c1","customerName":"Ahmad"}}');
  perform public.apply_op('{"id":"t4","type":"debt_payment","ts":"2026-01-01T10:03:00Z","txId":"tx-p","customerId":"c1","amount":150,"note":""}');

  select paid_amount into n from debt_transactions where shop_id = ua and id = 'tx-a';
  if n <> 100 then raise exception 'FAIL oldest invoice must be paid first (got %)', n; end if;
  select paid_amount into n from debt_transactions where shop_id = ua and id = 'tx-b';
  if n <> 50 then raise exception 'FAIL second invoice paid 50 (got %)', n; end if;
  select total_debt into n from customers where shop_id = ua and id = 'c1';
  if n <> 150 then raise exception 'FAIL balance must be 150 (got %)', n; end if;
  raise notice 'PASS payment allocation';

  -- idempotency: same op id again changes nothing
  r := public.apply_op('{"id":"t4","type":"debt_payment","ts":"2026-01-01T10:03:00Z","txId":"tx-p2","customerId":"c1","amount":150,"note":""}');
  if r->>'status' <> 'duplicate' then raise exception 'FAIL duplicate op must be ignored'; end if;
  select total_debt into n from customers where shop_id = ua and id = 'c1';
  if n <> 150 then raise exception 'FAIL duplicate op changed the balance'; end if;
  raise notice 'PASS idempotent operation ids';

  -- cancel invoice A (fully paid): balance unchanged, payment untouched, stock restored once
  perform public.apply_op('{"id":"t5","type":"sale_void","ts":"2026-01-01T10:04:00Z","txId":"tx-v1","saleId":"sa"}');
  perform public.apply_op('{"id":"t6","type":"sale_void","ts":"2026-01-01T10:05:00Z","txId":"tx-v2","saleId":"sa"}');  -- second cancel (new op id)
  select total_debt into n from customers where shop_id = ua and id = 'c1';
  if n <> 150 then raise exception 'FAIL cancelling a fully paid invoice must not change the balance (got %)', n; end if;
  select quantity into n from products where shop_id = ua and id = 'p1';
  if n <> 48 then raise exception 'FAIL stock must be 48 (50-3+1), got %', n; end if;
  select count(*) into c from debt_transactions where shop_id = ua and type = 'debt_voided';
  if c <> 1 then raise exception 'FAIL exactly one reversal expected, got %', c; end if;
  select amount into n from debt_transactions where shop_id = ua and id = 'tx-p';
  if n <> 150 then raise exception 'FAIL payment must stay 150'; end if;
  raise notice 'PASS cancel fully paid invoice, only once';

  -- cancel invoice B (paid 50 of 200): only the unpaid 150 is reversed
  perform public.apply_op('{"id":"t7","type":"sale_void","ts":"2026-01-01T10:06:00Z","txId":"tx-v3","saleId":"sb"}');
  select total_debt into n from customers where shop_id = ua and id = 'c1';
  if n <> 0 then raise exception 'FAIL balance must be 0 after cancelling B (got %)', n; end if;
  raise notice 'PASS cancel partly paid invoice';

  -- validation
  begin
    perform public.apply_op('{"id":"t8","type":"purchase_create","ts":"2026-01-01T10:07:00Z","purchase":{"id":"pu","productId":"p1","quantity":-5,"costPrice":1}}');
    raise exception 'FAIL negative purchase accepted';
  exception when sqlstate '22023' then raise notice 'PASS invalid purchase rejected'; end;
  begin
    perform public.apply_op('{"id":"t9","type":"product_image","ts":"2026-01-01T10:08:00Z","productId":"p1","imagePath":"someone-else/x.jpg"}');
    raise exception 'FAIL foreign image path accepted';
  exception when sqlstate '22023' then raise notice 'PASS foreign image path rejected'; end;

  -- isolation: shop B sees nothing of shop A through RLS, and cannot write tables directly
  perform set_config('request.jwt.claims', json_build_object('sub', ub, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', ub::text, true);
  set local role authenticated;
  select count(*) into c from public.products;
  if c <> 0 then raise exception 'FAIL shop B can read shop A products'; end if;
  select count(*) into c from public.sales;
  if c <> 0 then raise exception 'FAIL shop B can read shop A sales'; end if;
  select count(*) into c from public.debt_transactions;
  if c <> 0 then raise exception 'FAIL shop B can read shop A debts'; end if;
  begin
    insert into public.products(shop_id, id) values (ub, 'direct');
    raise exception 'FAIL direct insert allowed';
  exception when insufficient_privilege then raise notice 'PASS direct table writes are blocked'; end;
  raise notice 'PASS row level security isolation';
  reset role;
end $$;

rollback;   -- nothing above is kept
