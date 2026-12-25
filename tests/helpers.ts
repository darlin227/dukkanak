import { FakeServer } from './fakeServer';
import { SyncEngine } from '../src/lib/syncEngine';
import { KV, MemoryKV } from '../src/lib/kv';
import { newId } from '../src/lib/ops';
import { Product, Sale } from '../src/types';

export type Dev = { engine: SyncEngine; online: { v: boolean }; kv: KV };

export const device = async (server: FakeServer, kv: KV = new MemoryKV(), userId = 'u1'): Promise<Dev> => {
  const online = { v: true };
  const engine = new SyncEngine({ userId, backend: server.backend(), kv, isOnline: () => online.v });
  await engine.load();
  return { engine, online, kv };
};

export const product = (over: Partial<Product> = {}): Product => ({
  id: newId(), name: 'سكر', category: 'مواد', price: 100, costPrice: 80, quantity: 50, minQuantityAlert: 1, unit: 'كيس', updatedAt: '', ...over,
});

export const sale = (p: Product, qty: number, over: Partial<Sale> = {}): Sale => ({
  id: newId(), invoiceNumber: 'INV-' + Math.floor(Math.random() * 99999), timestamp: new Date().toISOString(),
  items: [{ productId: p.id, productName: p.name, quantity: qty, unitPrice: p.price, costPrice: p.costPrice, subtotal: qty * p.price }],
  totalAmount: qty * p.price, totalCost: qty * p.costPrice, profit: qty * (p.price - p.costPrice), paymentType: 'cash', ...over,
});

export const runTests = async (tests: [string, () => Promise<void>][]) => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('PASS', name); } catch (e) { failed++; console.log('FAIL', name, '\n', (e as Error).stack?.split('\n').slice(0, 4).join('\n')); }
  }
  console.log(`\n${tests.length - failed}/${tests.length} passed`);
  process.exit(failed ? 1 : 0);
};
