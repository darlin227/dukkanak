// Invoice cancellation + customer debt accounting (per-invoice payment tracking).
import assert from 'node:assert/strict';
import { FakeServer } from './fakeServer';
import { device, product, sale, runTests } from './helpers';
import { makeOp, newId, money, itemRemaining, invoiceDebtInfo, Op, ShopState } from '../src/lib/ops';
import { SyncEngine } from '../src/lib/syncEngine';
import { Product, Sale } from '../src/types';

const tests: [string, () => Promise<void>][] = [];
const test = (n: string, f: () => Promise<void>) => tests.push([n, f]);

// ---- small helpers -----------------------------------------------------------------------------
type Ctx = { s: FakeServer; a: Awaited<ReturnType<typeof device>>; p: Product };
const setup = async (): Promise<Ctx> => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product({ quantity: 50 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync();
  return { s, a, p };
};
const creditSale = async (c: Ctx, qty: number, cid = 'c1', name = 'أحمد', engine: SyncEngine = c.a.engine): Promise<Sale> => {
  const sl = sale(c.p, qty, { paymentType: 'debt', customerId: cid, customerName: name });
  await engine.dispatch(makeOp({ type: 'sale_create', sale: sl, txId: newId() }));
  return sl;
};
const pay = (c: Ctx, amount: number, cid = 'c1') => c.a.engine.dispatch(makeOp({ type: 'debt_payment', customerId: cid, amount, note: '', txId: newId() }));
const cancel = (engine: SyncEngine, sl: Sale) => engine.dispatch(makeOp({ type: 'sale_void', saleId: sl.id, txId: newId() }));
const cust = (st: ShopState, id = 'c1') => st.debts.find((d) => d.id === id)!;
const item = (st: ShopState, sl: Sale) => cust(st, sl.customerId).transactions.find((t) => t.type === 'debt_added' && t.saleId === sl.id)!;
const qty = (st: ShopState, p: Product) => st.products.find((x) => x.id === p.id)!.quantity;

// ---- 1. unpaid invoice ----------------------------------------------------------------------------
test('1. cancelling an UNPAID invoice removes exactly its amount from the debt, restores stock once, keeps history', async () => {
  const c = await setup();
  const A = await creditSale(c, 1); // 100
  const B = await creditSale(c, 2); // 200
  await c.a.engine.sync();
  assert.equal(cust(c.s.state).totalDebt, 300);
  await cancel(c.a.engine, A);
  await c.a.engine.sync();
  const st = c.s.state;
  assert.equal(cust(st).totalDebt, 200);
  assert.equal(qty(st, c.p), 50 - 2, 'stock: sold 3, cancelled 1');
  const sa = st.sales.find((x) => x.id === A.id)!;
  assert.equal(sa.status, 'void', 'kept in history, marked cancelled');
  assert.equal(st.sales.length, 2);
  assert.equal(item(st, A).voided, true);
  assert.equal(item(st, B).voided, undefined);
  const vt = cust(st).transactions.find((t) => t.type === 'debt_voided')!;
  assert.equal(vt.amount, 100);
});

// ---- 2. fully paid invoice ------------------------------------------------------------------------
test('2. cancelling a FULLY PAID invoice reverses nothing in the debt and never touches the payment', async () => {
  const c = await setup();
  const A = await creditSale(c, 1); // 100
  await pay(c, 100);
  await c.a.engine.sync();
  assert.equal(cust(c.s.state).totalDebt, 0);
  assert.equal(item(c.s.state, A).paidAmount, 100);
  await cancel(c.a.engine, A);
  await c.a.engine.sync();
  const st = c.s.state;
  assert.equal(cust(st).totalDebt, 0, 'balance unchanged');
  const payments = cust(st).transactions.filter((t) => t.type === 'payment_made');
  assert.equal(payments.length, 1);
  assert.equal(payments[0].amount, 100, 'payment still recorded in full');
  const vt = cust(st).transactions.find((t) => t.type === 'debt_voided')!;
  assert.equal(vt.amount, 0);
  assert.match(vt.note, /المدفوع سابقاً 100/);
  assert.equal(item(st, A).paidAmount, 100, 'the paid amount of the cancelled invoice is kept as a record');
  assert.equal(qty(st, c.p), 50, 'stock fully restored');
});

// ---- 3. partially paid -----------------------------------------------------------------------------
test('3. cancelling a PARTIALLY PAID invoice reverses only the unpaid part', async () => {
  const c = await setup();
  const A = await creditSale(c, 1); // 100
  await pay(c, 40);
  await c.a.engine.sync();
  assert.equal(cust(c.s.state).totalDebt, 60);
  await cancel(c.a.engine, A);
  await c.a.engine.sync();
  const st = c.s.state;
  assert.equal(cust(st).totalDebt, 0);
  assert.equal(cust(st).transactions.find((t) => t.type === 'debt_voided')!.amount, 60);
  assert.equal(cust(st).transactions.filter((t) => t.type === 'payment_made')[0].amount, 40, 'payment of 40 untouched');
});

// ---- 4. multiple invoices + payments (the example from the requirements) ---------------------------
test('4a. A=100, B=200, customer pays 150, cancel A => balance stays 150 (payments are not guessed or erased)', async () => {
  const c = await setup();
  const A = await creditSale(c, 1);
  const B = await creditSale(c, 2);
  await pay(c, 150);
  await c.a.engine.sync();
  let st = c.s.state;
  assert.equal(item(st, A).paidAmount, 100, 'oldest invoice is paid first');
  assert.equal(item(st, B).paidAmount, 50);
  assert.equal(cust(st).totalDebt, 150);
  await cancel(c.a.engine, A);
  await c.a.engine.sync();
  st = c.s.state;
  assert.equal(cust(st).totalDebt, 150);
  assert.equal(item(st, B).paidAmount, 50, 'payment on B untouched');
  assert.equal(invoiceDebtInfo(st.debts, B.id)!.unpaid, 150);
  // customer later pays 50 more -> goes to B only
  await pay(c, 50);
  await c.a.engine.sync();
  st = c.s.state;
  assert.equal(item(st, B).paidAmount, 100);
  assert.equal(item(st, A).paidAmount, 100, 'cancelled invoice is not paid again');
  assert.equal(cust(st).totalDebt, 100);
  // cancel B: only its unpaid 100 is reversed
  await cancel(c.a.engine, B);
  await c.a.engine.sync();
  assert.equal(cust(c.s.state).totalDebt, 0);
});

test('4b. same example, cancel B (partly paid) instead => only its unpaid 150 is reversed', async () => {
  const c = await setup();
  const A = await creditSale(c, 1);
  const B = await creditSale(c, 2);
  await pay(c, 150);
  await cancel(c.a.engine, B);
  await c.a.engine.sync();
  const st = c.s.state;
  assert.equal(cust(st).totalDebt, 0);
  assert.equal(item(st, A).paidAmount, 100);
  assert.equal(cust(st).transactions.filter((t) => t.type === 'payment_made')[0].amount, 150);
});

test('4c. opening balance + manual debt + invoices: payments are applied oldest first', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product();
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.dispatch(makeOp({ type: 'customer_create', customer: { id: 'c1', name: 'سعيد', phone: '', initialDebt: 50 }, txId: newId() }));
  const sl = sale(p, 1, { paymentType: 'debt', customerId: 'c1', customerName: 'سعيد', timestamp: new Date(Date.now() + 5).toISOString() });
  await new Promise((r) => setTimeout(r, 10));
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sl, txId: newId() }));
  await new Promise((r) => setTimeout(r, 10));
  await a.engine.dispatch(makeOp({ type: 'debt_add', customerId: 'c1', amount: 30, note: '', txId: newId() }));
  await a.engine.dispatch(makeOp({ type: 'debt_payment', customerId: 'c1', amount: 60, note: '', txId: newId() }));
  await a.engine.sync();
  const txs = cust(s.state).transactions.filter((t) => t.type === 'debt_added');
  const opening = txs.find((t) => t.note.includes('رصيد سابق'))!;
  assert.equal(opening.paidAmount, 50);
  assert.equal(item(s.state, sl).paidAmount, 10);
  assert.equal(txs.find((t) => t.amount === 30)!.paidAmount, 0);
  assert.equal(cust(s.state).totalDebt, 120);
  // settle pays everything
  await a.engine.dispatch(makeOp({ type: 'debt_settle', customerId: 'c1', txId: newId() }));
  await a.engine.sync();
  assert.equal(cust(s.state).totalDebt, 0);
  assert.ok(cust(s.state).transactions.filter((t) => t.type === 'debt_added').every((t) => itemRemaining(t) === 0));
});

// ---- 5. two devices cancel the same invoice ---------------------------------------------------------
test('5. two devices cancel the same invoice (even offline) => reversed exactly once', async () => {
  const c = await setup();
  const b = await device(c.s);
  const A = await creditSale(c, 2); // 200
  await pay(c, 50);
  await c.a.engine.sync(); await b.engine.sync();
  c.a.online.v = false; b.online.v = false;
  await cancel(c.a.engine, A);
  await cancel(b.engine, A);
  c.a.online.v = true; b.online.v = true;
  await c.a.engine.sync(); await b.engine.sync(); await c.a.engine.sync();
  const st = c.s.state;
  assert.equal(cust(st).totalDebt, 0);
  assert.equal(cust(st).transactions.filter((t) => t.type === 'debt_voided').length, 1);
  assert.equal(qty(st, c.p), 50, 'stock restored once');
  assert.equal(c.a.engine.getView().debts[0].totalDebt, 0);
  assert.equal(b.engine.getView().debts[0].totalDebt, 0);
  assert.equal(qty(b.engine.getView(), c.p), 50);
});

// ---- 6. offline cancellation then sync --------------------------------------------------------------
test('6. offline cancellation is shown immediately, survives a restart, then syncs correctly', async () => {
  const c = await setup();
  const A = await creditSale(c, 1);
  const B = await creditSale(c, 1);
  await pay(c, 120);
  await c.a.engine.sync();
  c.a.online.v = false;
  await cancel(c.a.engine, A);
  const v = c.a.engine.getView();
  assert.equal(v.sales.find((x) => x.id === A.id)!.status, 'void');
  assert.equal(cust(v).totalDebt, 80, 'A is fully paid (100), B has 20 paid => 80 left; cancelling A changes nothing');
  assert.equal(qty(v, c.p), 49);
  assert.equal(c.s.state.sales.find((x) => x.id === A.id)!.status, 'active', 'server not told yet');
  // restart the app on the same device storage (still offline)
  const again = await device(c.s, c.a.kv);
  again.online.v = false;
  await again.engine.load();
  assert.equal(again.engine.getPendingCount(), 1);
  assert.equal(again.engine.getView().sales.find((x) => x.id === A.id)!.status, 'void');
  again.online.v = true;
  await again.engine.sync();
  const st = c.s.state;
  assert.equal(st.sales.find((x) => x.id === A.id)!.status, 'void');
  assert.equal(cust(st).totalDebt, 80);
  assert.equal(qty(st, c.p), 49);
  assert.equal(item(st, B).paidAmount, 20);
});

// ---- 7. repeated sync / retries ---------------------------------------------------------------------
test('7. repeated synchronisation and lost acknowledgements never reverse an invoice twice', async () => {
  const c = await setup();
  const A = await creditSale(c, 3); // 300
  await pay(c, 100);
  await c.a.engine.sync();
  c.s.failMode = 'lost-ack';
  await cancel(c.a.engine, A);
  await c.a.engine.sync(); await c.a.engine.sync();
  await Promise.all([c.a.engine.sync(), c.a.engine.sync()]);
  const st = c.s.state;
  assert.equal(cust(st).totalDebt, 0);
  assert.equal(cust(st).transactions.filter((t) => t.type === 'debt_voided').length, 1);
  assert.equal(qty(st, c.p), 50);
  // a brand-new cancel op for an already cancelled invoice (different op id) is also a no-op
  await cancel(c.a.engine, A);
  await c.a.engine.sync();
  assert.equal(cust(c.s.state).transactions.filter((t) => t.type === 'debt_voided').length, 1);
  assert.equal(qty(c.s.state, c.p), 50);
});

test('cancelled invoices are excluded from sales totals but stay in history', async () => {
  const c = await setup();
  const cash = sale(c.p, 1);
  await c.a.engine.dispatch(makeOp({ type: 'sale_create', sale: cash, txId: newId() }));
  await cancel(c.a.engine, cash);
  await c.a.engine.sync();
  const st = c.s.state;
  assert.equal(st.sales.length, 1);
  const revenue = st.sales.filter((x) => x.status !== 'void').reduce((a, x) => a + x.totalAmount, 0);
  assert.equal(revenue, 0);
  assert.equal(qty(st, c.p), 50);
});

// ---- property test: the accounting invariant always holds ---------------------------------------------
test('invariant (random operations): debt == sum of unpaid non-cancelled items; stock == initial - active sales', async () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  for (let round = 0; round < 25; round++) {
    const s = new FakeServer();
    const a = await device(s);
    const b = await device(s);
    const p = product({ quantity: 1000 });
    await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
    await a.engine.sync(); await b.engine.sync();
    const sales: Sale[] = [];
    for (let i = 0; i < 40; i++) {
      const dev = rnd() < 0.5 ? a : b;
      dev.online.v = rnd() < 0.7;
      const r = rnd();
      const cid = 'c' + Math.floor(rnd() * 2);
      let op: Op | null = null;
      if (r < 0.35) { const sl = sale(p, 1 + Math.floor(rnd() * 3), { paymentType: 'debt', customerId: cid, customerName: 'عميل ' + cid }); sales.push(sl); op = makeOp({ type: 'sale_create', sale: sl, txId: newId() }); }
      else if (r < 0.5) { const sl = sale(p, 1 + Math.floor(rnd() * 3)); sales.push(sl); op = makeOp({ type: 'sale_create', sale: sl, txId: newId() }); }
      else if (r < 0.75) op = makeOp({ type: 'debt_payment', customerId: cid, amount: Math.round(rnd() * 25000) / 100, note: '', txId: newId() });
      else if (r < 0.82) op = makeOp({ type: 'debt_add', customerId: cid, amount: 10 + Math.floor(rnd() * 90), note: '', txId: newId() });
      else if (sales.length) op = makeOp({ type: 'sale_void', saleId: sales[Math.floor(rnd() * sales.length)].id, txId: newId() });
      if (op) await dev.engine.dispatch(op);
      if (rnd() < 0.2) s.failMode = 'lost-ack';
    }
    a.online.v = true; b.online.v = true; s.failMode = 'none';
    for (let k = 0; k < 3; k++) { await a.engine.sync(); await b.engine.sync(); }
    for (const st of [s.state, a.engine.getView(), b.engine.getView()]) {
      for (const c of st.debts) {
        const expected = money(c.transactions.filter((t) => t.type === 'debt_added' && !t.voided).reduce((acc, t) => acc + itemRemaining(t), 0));
        assert.ok(Math.abs(c.totalDebt - expected) < 0.0015, `round ${round}: debt ${c.totalDebt} != unpaid items ${expected}`);
        assert.ok(c.totalDebt >= 0);
        for (const t of c.transactions.filter((x) => x.type === 'debt_added')) assert.ok((t.paidAmount ?? 0) <= t.amount + 0.0005, 'never paid more than the invoice');
        const voids = c.transactions.filter((t) => t.type === 'debt_voided');
        assert.equal(new Set(voids.map((v) => v.saleId)).size, voids.length, 'at most one reversal per invoice');
      }
      const sold = st.sales.filter((x) => x.status !== 'void').reduce((acc, x) => acc + x.items[0].quantity, 0);
      assert.equal(st.products[0].quantity, 1000 - sold, `round ${round}: stock`);
    }
    assert.deepEqual(s.state.debts.map((d) => [d.id, d.totalDebt]).sort(), a.engine.getView().debts.map((d) => [d.id, d.totalDebt]).sort(), 'device view equals server');
  }
});

runTests(tests);
