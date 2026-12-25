import assert from 'node:assert/strict';
import { FakeServer } from './fakeServer';
import { device, runTests } from './helpers';
import { parseBackup, planToOps, MAX_ITEMS } from '../src/lib/backupImport';

const none = { productIds: new Set<string>(), customerIds: new Set<string>() };
const good = {
  version: 4, exportDate: '2026-11-01T10:00:00Z', shopSettings: { shopName: 'قديمة' },
  products: [
    { id: 'p1', name: 'حليب', price: 130, costPrice: 110, quantity: 5, minQuantityAlert: 2, unit: 'علبة', category: 'ألبان', barcode: '6130001' },
    { id: 'p2', name: 'سكر', price: 50, costPrice: 40, quantity: 20 },
  ],
  debts: [{ id: 'c1', name: 'أحمد', phone: '0550', totalDebt: 300, transactions: [{ id: 'x', amount: 999 }] }],
  sales: [{ id: 's1' }, { id: 's2' }],
};
const parse = (o: unknown, ex = none) => parseBackup(typeof o === 'string' ? o : JSON.stringify(o), ex);

const tests: [string, () => Promise<void>][] = [];
const test = (n: string, f: () => Promise<void>) => tests.push([n, f]);

test('valid backup: products + customers are planned, sales and history are ignored', async () => {
  const r = parse(good);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.plan.products.length, 2);
  assert.equal(r.plan.customers.length, 1);
  assert.equal(r.plan.customers[0].initialDebt, 300);
  assert.equal(r.plan.ignoredSales, 2);
  const ops = planToOps(r.plan);
  assert.ok(ops.every((o) => o.type === 'product_create' || o.type === 'customer_create'), 'only add operations, never sales/deletes/updates');
});

test('rejects files that are not backups', async () => {
  for (const bad of ['not json', '[]', '"x"', '{}', '{"products":"x"}', '{"products":[],"debts":[]}', 'null']) {
    const r = parse(bad);
    assert.equal(r.ok, false, bad);
  }
});

test('invalid or dangerous items are dropped, not imported', async () => {
  const r = parse({
    products: [
      { id: 'ok', name: 'جيد', price: 1 },
      { id: 'neg', name: 'سعر سالب', price: -5 },
      { id: 'nan', name: 'x', price: 'abc' },
      { id: '../../etc', name: 'مسار', price: 1 },
      { id: 'a b', name: 'مسافة', price: 1 },
      { id: 'big', name: 'كبير', price: 1e12 },
      { id: 'noname', name: '   ', price: 1 },
      { id: 'dup', name: 'أول', price: 1 }, { id: 'dup', name: 'ثاني', price: 1 },
      { id: 'long', name: 'x'.repeat(500), price: 1 },
      'string', null, 5,
    ],
    debts: [{ id: 'cneg', name: 'سالب', totalDebt: -50 }, { id: 'cok', name: 'جيد', totalDebt: 10 }],
  });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.plan.products.map((p) => p.id), ['ok', 'dup']);
  assert.equal(r.plan.products.find((p) => p.id === 'dup')!.name, 'أول');
  assert.equal(r.plan.invalidProducts, 11);
  assert.deepEqual(r.plan.customers.map((c) => c.id), ['cok']);
});

test('items that already exist are skipped (nothing overwritten); all existing => nothing to import', async () => {
  const r = parse(good, { productIds: new Set(['p1']), customerIds: new Set(['c1']) });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.plan.products.length, 1);
  assert.equal(r.plan.skippedExistingProducts, 1);
  assert.equal(r.plan.skippedExistingCustomers, 1);
  const all = parse(good, { productIds: new Set(['p1', 'p2']), customerIds: new Set(['c1']) });
  assert.equal(all.ok, false);
});

test('too many items are refused', async () => {
  const many = { products: Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ id: 'p' + i, name: 'x', price: 1 })) };
  assert.equal(parse(many).ok, false);
});

test('importing twice (through the real sync path) never duplicates or overwrites existing data', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const first = parse(good);
  assert.ok(first.ok);
  if (!first.ok) return;
  await a.engine.dispatchBatch(planToOps(first.plan));
  await a.engine.sync();
  assert.equal(s.state.products.length, 2);
  assert.equal(s.state.debts[0].totalDebt, 300);
  // the owner changes the stock, then imports the same file again: preview says "nothing new"
  await a.engine.dispatch({ id: 'adj1', ts: new Date().toISOString(), type: 'stock_adjust', productId: 'p2', delta: 7 });
  await a.engine.sync();
  const view = a.engine.getView();
  const second = parse(good, { productIds: new Set(view.products.map((p) => p.id)), customerIds: new Set(view.debts.map((d) => d.id)) });
  assert.equal(second.ok, false);
  // even if the plan were forced through (stale preview), the server would ignore existing ids
  await a.engine.dispatchBatch(planToOps(first.plan));
  await a.engine.sync();
  assert.equal(s.state.products.length, 2);
  assert.equal(s.state.products.find((p) => p.id === 'p2')!.quantity, 27, 'existing stock untouched');
  assert.equal(s.state.debts.length, 1);
  assert.equal(s.state.debts[0].totalDebt, 300);
});

test('old (version 3) backup format with extra fields still works', async () => {
  const old = { version: 3, shopId: 'shop_x', products: [{ id: 'prod_1', name: 'خبز', category: 'مخبوزات', price: 10, costPrice: 7, quantity: 30, minQuantityAlert: 10, unit: 'رغيف', updatedAt: '2025-01-01', extra: 'ignored' }], debts: [], sales: [] };
  const r = parse(old);
  assert.ok(r.ok);
});

runTests(tests);
