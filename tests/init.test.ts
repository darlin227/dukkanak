// Start-up / restore race conditions of the offline queue.
import assert from 'node:assert/strict';
import { FakeServer } from './fakeServer';
import { device, product, sale, runTests } from './helpers';
import { SyncEngine } from '../src/lib/syncEngine';
import { KV, MemoryKV } from '../src/lib/kv';
import { makeOp, newId, Op } from '../src/lib/ops';

/** Storage with slow, jittery reads/writes: this is what exposes ordering bugs. */
class SlowKV implements KV {
  constructor(public inner: KV, private maxDelay = 25, public failSets = 0) {}
  private wait() { return new Promise((r) => setTimeout(r, Math.random() * this.maxDelay)); }
  async get<T>(k: string) { await this.wait(); return this.inner.get<T>(k); }
  async set(k: string, v: unknown) {
    await this.wait();
    if (this.failSets > 0 && k.endsWith(':outbox')) { this.failSets--; throw new Error('QuotaExceededError'); }
    return this.inner.set(k, v);
  }
  async del(k: string) { return this.inner.del(k); }
}

const mk = (server: FakeServer, kv: KV, online = true) => {
  const flag = { v: online };
  const engine = new SyncEngine({ userId: 'u1', backend: server.backend(), kv, isOnline: () => flag.v });
  return { engine, flag };
};
const saleOp = (p: ReturnType<typeof product>, q = 1): Op => makeOp({ type: 'sale_create', sale: sale(p, q), txId: newId() });

const tests: [string, () => Promise<void>][] = [];
const test = (n: string, f: () => Promise<void>) => tests.push([n, f]);

// Creates a device history: product synced, then `n` offline sales waiting in the queue. Returns the shared storage.
const withPending = async (server: FakeServer, n: number) => {
  const kv = new MemoryKV();
  const a = await device(server, kv);
  const p = product({ quantity: 100 });
  await a.engine.dispatch(makeOp({ type: 'product_create', product: p }));
  await a.engine.sync();
  a.online.v = false;
  const ops: Op[] = [];
  for (let i = 0; i < n; i++) { const o = saleOp(p); ops.push(o); await a.engine.dispatch(o); }
  return { kv, p, ops };
};

test('opening the app with pending offline operations restores all of them', async () => {
  const s = new FakeServer();
  const { kv } = await withPending(s, 3);
  const b = mk(s, new SlowKV(kv), false);
  await b.engine.load();
  assert.equal(b.engine.getPendingCount(), 3);
  assert.deepEqual(b.engine.getView().sales.length, 3);
  assert.ok(b.engine.isInitialized());
  assert.equal(s.applyCount, 1, 'only the product_create was ever sent');
});

test('an operation created while the queue is still being restored is NOT lost and does not erase the old ones', async () => {
  const s = new FakeServer();
  const { kv, p, ops } = await withPending(s, 3);
  const b = mk(s, new SlowKV(kv, 40), false);
  const loading = b.engine.load();                 // restore in progress (slow storage) ...
  const fresh = saleOp(p, 2);
  const dispatching = b.engine.dispatch(fresh);    // ... user acts immediately
  await Promise.all([loading, dispatching]);
  const stored = (await kv.get<Op[]>('u:u1:outbox'))!;
  assert.deepEqual(stored.map((o) => o.id), [...ops.map((o) => o.id), fresh.id], 'old operations first, new one last, nothing missing');
  assert.equal(b.engine.getPendingCount(), 4);
});

test('dispatch before load() was called is rejected (never silently dropped)', async () => {
  const s = new FakeServer();
  const b = mk(s, new MemoryKV());
  await assert.rejects(() => b.engine.dispatch(saleOp(product())));
});

test('sync() before the restore finished does nothing (cannot overwrite the queue)', async () => {
  const s = new FakeServer();
  const { kv } = await withPending(s, 2);
  const before = s.applyCount;
  const b = mk(s, new SlowKV(kv, 40), true);
  const loading = b.engine.load();
  await b.engine.sync();                            // called too early
  assert.equal(s.applyCount, before, 'nothing was sent yet');
  await loading;
  assert.equal(b.engine.getPendingCount(), 2);
  await b.engine.sync();
  assert.equal(b.engine.getPendingCount(), 0);
});

test('reload while offline: data and pending operations are all there, nothing is sent', async () => {
  const s = new FakeServer();
  const { kv } = await withPending(s, 2);
  for (let i = 0; i < 3; i++) {                     // reload several times
    const b = mk(s, new SlowKV(kv, 10), false);
    await b.engine.load();
    await b.engine.sync();
    assert.equal(b.engine.getPendingCount(), 2);
    assert.equal(b.engine.getStatus(), 'offline');
    assert.equal(b.engine.getView().products[0].quantity, 98);
  }
  assert.equal(s.applyCount, 1);
});

test('closing and reopening the browser with pending operations, then going online: old + new operations sync once each', async () => {
  const s = new FakeServer();
  const { kv, p } = await withPending(s, 3);
  const b = mk(s, new SlowKV(kv, 15), false);
  await b.engine.load();
  await b.engine.dispatch(saleOp(p));               // new operation right after initialisation
  await b.engine.dispatch(saleOp(p));
  assert.equal(b.engine.getPendingCount(), 5);
  // close again and reopen (still offline)
  const c = mk(s, new SlowKV(kv, 15), false);
  await c.engine.load();
  assert.equal(c.engine.getPendingCount(), 5);
  c.flag.v = true;
  await c.engine.sync(); await c.engine.sync();
  assert.equal(c.engine.getPendingCount(), 0);
  assert.equal(s.state.sales.length, 5);
  assert.equal(s.state.products[0].quantity, 95);
  assert.equal(s.applyCount, 1 + 5, 'product + 5 sales, each applied exactly once');
});

test('many operations created at the same moment are all stored, in order', async () => {
  const s = new FakeServer();
  const inner = new MemoryKV();
  const kv = new SlowKV(inner, 20);
  const b = mk(s, kv, false);
  await b.engine.load();
  const p = product();
  const ops = Array.from({ length: 15 }, () => saleOp(p));
  await Promise.all(ops.map((o) => b.engine.dispatch(o)));
  const c = mk(s, new SlowKV(inner, 5), false);
  await c.engine.load();
  assert.deepEqual((await inner.get<Op[]>('u:u1:outbox'))!.map((o) => o.id), ops.map((o) => o.id));
  assert.equal(c.engine.getPendingCount(), 15);
});

test('if the device storage refuses a write, that operation is rejected and removed; others stay', async () => {
  const s = new FakeServer();
  const inner = new MemoryKV();
  const kv = new SlowKV(inner, 5);
  const b = mk(s, kv, false);
  await b.engine.load();
  const p = product();
  const ok1 = saleOp(p), bad = saleOp(p), ok2 = saleOp(p);
  await b.engine.dispatch(ok1);
  kv.failSets = 1;
  await assert.rejects(() => b.engine.dispatch(bad));
  await b.engine.dispatch(ok2);
  assert.deepEqual((await inner.get<Op[]>('u:u1:outbox'))!.map((o) => o.id), [ok1.id, ok2.id]);
  assert.equal(b.engine.getPendingCount(), 2);
});

test('a slow restore followed by sync keeps ordering: old operations are sent before the new one', async () => {
  const s = new FakeServer();
  const { kv, p } = await withPending(s, 2);
  const sentOrder: string[] = [];
  const base = s.backend();
  const spy = { ...base, applyOp: async (op: Op) => { sentOrder.push(op.id); return base.applyOp(op); } };
  const flag = { v: true };
  const engine = new SyncEngine({ userId: 'u1', backend: spy, kv: new SlowKV(kv, 30), isOnline: () => flag.v });
  const stored = (await kv.get<Op[]>('u:u1:outbox'))!;
  const loading = engine.load();
  const fresh = saleOp(p);
  await Promise.all([loading, engine.dispatch(fresh)]);
  await engine.sync();
  assert.deepEqual(sentOrder, [...stored.map((o) => o.id), fresh.id]);
  assert.equal(s.state.sales.length, 3);
});

test('dispatchBatch stores everything in one write (used by the backup import)', async () => {
  const s = new FakeServer();
  const inner = new MemoryKV();
  const b = mk(s, new SlowKV(inner, 5), false);
  await b.engine.load();
  const ops = Array.from({ length: 50 }, () => makeOp({ type: 'product_create', product: product() }));
  await b.engine.dispatchBatch(ops);
  assert.equal((await inner.get<Op[]>('u:u1:outbox'))!.length, 50);
});

runTests(tests);
