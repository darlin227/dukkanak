import assert from 'node:assert/strict';
import { FakeServer } from './fakeServer';
import { SyncEngine } from '../src/lib/syncEngine';
import { MemoryKV } from '../src/lib/kv';
import { makeOp, newId, negativeStockProducts, Op } from '../src/lib/ops';
import { Product, Sale } from '../src/types';

type Dev = { engine: SyncEngine; online: { v: boolean }; kv: MemoryKV };
const device = async (server: FakeServer, kv = new MemoryKV()): Promise<Dev> => {
  const online = { v: true };
  const engine = new SyncEngine({ userId: 'u1', backend: server.backend(), kv, isOnline: () => online.v });
  await engine.load();
  return { engine, online, kv };
};

const product = (over: Partial<Product> = {}): Product => ({
  id: newId(), name: 'سكر', category: 'مواد', price: 100, costPrice: 80, quantity: 3, minQuantityAlert: 1, unit: 'كيس', updatedAt: '', ...over,
});
const sale = (p: Product, qty: number, over: Partial<Sale> = {}): Sale => ({
  id: newId(), invoiceNumber: 'INV-1', timestamp: new Date().toISOString(),
  items: [{ productId: p.id, productName: p.name, quantity: qty, unitPrice: p.price, costPrice: p.costPrice, subtotal: qty * p.price }],
  totalAmount: qty * p.price, totalCost: qty * p.costPrice, profit: qty * (p.price - p.costPrice), paymentType: 'cash', ...over,
});

const tests: [string, () => Promise<void>][] = [];
const test = (n: string, f: () => Promise<void>) => tests.push([n, f]);

test('empty shop starts empty and offline dispatch works', async () => {
  const s = new FakeServer();
  const a = await device(s);
  a.online.v = false;
  assert.equal(a.engine.getView().products.length, 0);
  const p = product();
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  assert.equal(a.engine.getView().products.length, 1);
  assert.equal(a.engine.getPendingCount(), 1);
  assert.equal(s.state.products.length, 0);
  a.online.v = true;
  await a.engine.sync();
  assert.equal(a.engine.getPendingCount(), 0);
  assert.equal(s.state.products.length, 1);
});

test('pending ops survive closing the browser (new engine, same storage)', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product();
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync();
  a.online.v = false;
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 1), txId: newId() }));
  // "reopen": a brand-new engine on the same device storage, still offline
  const b = await device(s, a.kv);
  b.online.v = false;
  await b.engine.load();
  assert.equal(b.engine.getPendingCount(), 1);
  assert.equal(b.engine.getView().products[0].quantity, 2, 'cached data + pending sale shown offline');
  b.online.v = true;
  await b.engine.sync();
  assert.equal(s.state.products[0].quantity, 2);
  assert.equal(s.state.sales.length, 1);
});

test('two offline devices overselling: all sales kept, stock goes negative, nothing overwritten', async () => {
  const s = new FakeServer();
  const a = await device(s), b = await device(s);
  const p = product({ quantity: 3 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync(); await b.engine.sync();
  a.online.v = false; b.online.v = false;
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 2), txId: newId() }));
  await b.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 2), txId: newId() }));
  a.online.v = true; b.online.v = true;
  await a.engine.sync(); await b.engine.sync(); await a.engine.sync();
  assert.equal(s.state.sales.length, 2);
  assert.equal(s.state.products[0].quantity, -1);
  assert.equal(a.engine.getView().products[0].quantity, -1);
  assert.equal(b.engine.getView().products[0].quantity, -1);
  assert.equal(negativeStockProducts(a.engine.getView().products).length, 1);
});

test('lost acknowledgement => resend does not duplicate the sale', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product({ quantity: 10 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync();
  s.failMode = 'lost-ack';
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 4), txId: newId() }));
  await a.engine.sync();
  await a.engine.sync();
  assert.equal(s.state.sales.length, 1);
  assert.equal(s.state.products[0].quantity, 6);
  assert.equal(a.engine.getPendingCount(), 0);
});

test('repeated sync calls and concurrent sync() are safe', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product({ quantity: 10 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 1), txId: newId() }));
  await Promise.all([a.engine.sync(), a.engine.sync(), a.engine.sync()]);
  await a.engine.sync();
  assert.equal(s.state.sales.length, 1);
  assert.equal(s.state.products[0].quantity, 9);
});

test('cancelling a debt sale restores stock and debt exactly once, even from two devices', async () => {
  const s = new FakeServer();
  const a = await device(s), b = await device(s);
  const p = product({ quantity: 10 });
  const sl = sale(p, 2, { paymentType: 'debt', customerId: 'c1', customerName: 'أحمد' });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sl, txId: newId() }));
  await a.engine.sync(); await b.engine.sync();
  assert.equal(s.state.debts[0].totalDebt, 200);
  assert.equal(s.state.products[0].quantity, 8);

  a.online.v = false; b.online.v = false;
  await a.engine.dispatch(makeOp({ type: 'sale_void', saleId: sl.id, txId: newId() }));
  await b.engine.dispatch(makeOp({ type: 'sale_void', saleId: sl.id, txId: newId() }));
  a.online.v = true; b.online.v = true;
  await a.engine.sync(); await b.engine.sync(); await a.engine.sync();

  assert.equal(s.state.products[0].quantity, 10, 'stock returned once');
  assert.equal(s.state.debts[0].totalDebt, 0, 'debt corrected once');
  assert.equal(s.state.debts[0].transactions.filter((t) => t.type === 'debt_voided').length, 1);
  assert.equal(s.state.sales.length, 1, 'history kept');
  assert.equal(s.state.sales[0].status, 'void');
  assert.equal(a.engine.getView().products[0].quantity, 10);
  assert.equal(b.engine.getView().debts[0].totalDebt, 0);
});

test('cancelling after the customer already paid does not make debt negative', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product({ quantity: 5 });
  const sl = sale(p, 1, { paymentType: 'debt', customerId: 'c1', customerName: 'سعيد' });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sl, txId: newId() }));
  await a.engine.dispatch(makeOp({ type: 'debt_payment', customerId: 'c1', amount: 100, note: '', txId: newId() }));
  await a.engine.dispatch(makeOp({ type: 'sale_void', saleId: sl.id, txId: newId() }));
  await a.engine.sync();
  assert.equal(s.state.debts[0].totalDebt, 0);
  assert.equal(s.state.products[0].quantity, 5);
});

test('purchase and sale from different devices both count', async () => {
  const s = new FakeServer();
  const a = await device(s), b = await device(s);
  const p = product({ quantity: 5 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync(); await b.engine.sync();
  a.online.v = false; b.online.v = false;
  await a.engine.dispatch(makeOp({ type: 'purchase_create', purchase: { id: newId(), productId: p.id, productName: p.name, quantity: 20, costPrice: 90 } }));
  await b.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 3), txId: newId() }));
  a.online.v = true; b.online.v = true;
  await a.engine.sync(); await b.engine.sync(); await a.engine.sync();
  assert.equal(s.state.products[0].quantity, 22);
  assert.equal(s.state.products[0].costPrice, 90);
  assert.equal(a.engine.getView().products[0].quantity, 22);
});

test('a permanently rejected op is parked and does not block the queue', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product();
  s.poisonTypes.add('product_update');
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.dispatch(makeOp({ type: 'product_update', productId: p.id, fields: { name: 'x' } }));
  await a.engine.dispatch(makeOp({ type: 'stock_adjust', productId: p.id, delta: 5 }));
  await a.engine.sync();
  assert.equal(a.engine.getPendingCount(), 0);
  assert.equal(a.engine.getFailed().length, 1);
  assert.equal(s.state.products[0].quantity, 8);
  // failed list is persisted
  const b = await device(s, a.kv);
  assert.equal(b.engine.getFailed().length, 1);
});

test('image upload is queued before the product points to it; works offline then syncs', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product();
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync();
  a.online.v = false;
  await a.engine.saveLocalImage('u1/p.jpg', 'fake-blob' as unknown as Blob);
  await a.engine.dispatch(makeOp({ type: 'image_upload', path: 'u1/p.jpg' }));
  await a.engine.dispatch(makeOp({ type: 'product_image', productId: p.id, imagePath: 'u1/p.jpg' }));
  assert.equal(a.engine.getView().products[0].imagePath, 'u1/p.jpg');
  a.online.v = true;
  await a.engine.sync();
  assert.ok(s.images.has('u1/p.jpg'));
  assert.equal(s.state.products[0].imagePath, 'u1/p.jpg');
});

test('network drop in the middle keeps remaining ops and resumes', async () => {
  const s = new FakeServer();
  const a = await device(s);
  const p = product({ quantity: 50 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync();
  s.failMode = 'network';
  for (let i = 0; i < 3; i++) await a.engine.dispatch(makeOp({ type: 'sale_create', sale: sale(p, 1), txId: newId() }));
  await a.engine.sync();
  assert.equal(a.engine.getStatus(), 'offline');
  assert.equal(a.engine.getPendingCount(), 3);
  assert.equal(a.engine.getView().products[0].quantity, 47);
  s.failMode = 'none';
  await a.engine.sync();
  assert.equal(a.engine.getPendingCount(), 0);
  assert.equal(s.state.products[0].quantity, 47);
  assert.equal(s.state.sales.length, 3);
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, '\n', (e as Error).message); }
  }
  console.log(`\n${tests.length - failed}/${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
