/**
 * SyncEngine
 *
 * view = serverSnapshot + (all operations still waiting in the outbox)
 *
 * - dispatch(op): saves the op in a persistent outbox (IndexedDB) and updates the view immediately.
 * - sync(): sends queued ops in order (the server ignores ops it has already applied),
 *           then downloads a fresh snapshot. Only one sync runs at a time, and the snapshot is only
 *           downloaded after the outbox is empty, so an op can never be applied twice in the view.
 * - Nothing is dropped on network errors. Ops rejected permanently by the server are moved to a
 *   "failed" list (kept on the device, visible to the user) so they never block the queue.
 */
import { applyOps, emptyState, Op, ShopState } from './ops';
import { KV } from './kv';

export type SyncStatus = 'online' | 'offline' | 'syncing' | 'auth_required';

export class SyncError extends Error {
  kind: 'network' | 'auth' | 'permanent';
  constructor(kind: 'network' | 'auth' | 'permanent', message: string) {
    super(message);
    this.kind = kind;
  }
}

export interface Backend {
  /** Must be idempotent per op.id (the Supabase implementation is, see schema.sql). */
  applyOp(op: Op): Promise<void>;
  fetchSnapshot(): Promise<ShopState>;
  uploadImage(path: string, blob: Blob): Promise<void>;
}

export interface FailedOp {
  op: Op;
  error: string;
}

interface Options {
  userId: string;
  backend: Backend;
  kv: KV;
  isOnline: () => boolean;
}

export class SyncEngine {
  private userId: string;
  private backend: Backend;
  private kv: KV;
  private isOnline: () => boolean;

  private server: ShopState = emptyState();
  private outbox: Op[] = [];
  private failed: FailedOp[] = [];
  private status: SyncStatus = 'offline';
  private view: ShopState = emptyState();
  private current: Promise<void> | null = null;
  private again = false;
  private listeners = new Set<() => void>();
  private loaded = false;
  private disposed = false;
  private initPromise: Promise<void> | null = null;
  private initialized = false;
  private persistChain: Promise<void> = Promise.resolve();

  constructor(o: Options) {
    this.userId = o.userId;
    this.backend = o.backend;
    this.kv = o.kv;
    this.isOnline = o.isOnline;
  }

  private key(k: string) {
    return `u:${this.userId}:${k}`;
  }

  // ---------------------------------------------------------------- public state
  getView() {
    return this.view;
  }
  getStatus() {
    return this.status;
  }
  getPendingCount() {
    return this.outbox.length;
  }
  getFailed() {
    return this.failed;
  }
  /** True once the device copy and the pending queue have been fully restored. */
  isInitialized() {
    return this.initialized;
  }
  hasLoadedServerData() {
    return this.loaded;
  }
  /** Stop all work (called when the user logs out or the screen is closed). Queued data stays on the device. */
  dispose() {
    this.disposed = true;
    this.listeners.clear();
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.view = applyOps(this.server, this.outbox);
    this.listeners.forEach((l) => l());
  }

  private setStatus(s: SyncStatus) {
    if (this.status !== s) {
      this.status = s;
      this.listeners.forEach((l) => l());
    }
  }

  // ---------------------------------------------------------------- persistence
  /**
   * Restore the cached data and the COMPLETE pending queue from the device. Call once after creating the engine.
   * Until this finishes: dispatch() waits (it never writes to the queue early) and sync() does nothing,
   * so a pending operation can never be overwritten or lost during start-up.
   */
  load(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        const snap = await this.kv.get<ShopState>(this.key('snapshot'));
        const stored = (await this.kv.get<Op[]>(this.key('outbox'))) ?? [];
        const failed = (await this.kv.get<FailedOp[]>(this.key('failed'))) ?? [];
        if (snap) {
          this.server = snap;
          this.loaded = true;
        }
        // stored operations always come first (older), anything already in memory is kept after them
        const known = new Set(this.outbox.map((o) => o.id));
        this.outbox = [...stored.filter((o) => !known.has(o.id)), ...this.outbox];
        this.failed = failed;
        this.status = this.isOnline() ? 'online' : 'offline';
        this.initialized = true;
        this.emit();
      })();
    }
    return this.initPromise;
  }

  /** Writes always happen one after another and always write the LATEST queue, so an older write can never win. */
  private persistOutbox(): Promise<void> {
    this.persistChain = this.persistChain.catch(() => undefined).then(() => this.kv.set(this.key('outbox'), this.outbox));
    return this.persistChain;
  }
  private persistFailed(): Promise<void> {
    this.persistChain = this.persistChain.catch(() => undefined).then(() => this.kv.set(this.key('failed'), this.failed));
    return this.persistChain;
  }

  // ---------------------------------------------------------------- user actions
  /**
   * Record a user action. Resolves only after it is safely stored on the device.
   * If it cannot be stored it is removed again and the promise rejects (nothing is half-saved).
   */
  async dispatch(op: Op): Promise<void> {
    if (!this.initPromise) throw new Error('SyncEngine.load() must be called first');
    await this.initPromise; // never touch the queue before the old pending operations are restored
    if (this.disposed) throw new Error('engine disposed');
    this.outbox = [...this.outbox, op];
    this.emit();
    try {
      await this.persistOutbox();
    } catch (e) {
      this.outbox = this.outbox.filter((o) => o.id !== op.id);
      this.emit();
      throw e;
    }
    void this.sync();
  }

  /** Record many actions at once (one single write to the device). All of them are stored, or none. */
  async dispatchBatch(ops: Op[]): Promise<void> {
    if (!this.initPromise) throw new Error('SyncEngine.load() must be called first');
    await this.initPromise;
    if (this.disposed) throw new Error('engine disposed');
    if (ops.length === 0) return;
    const ids = new Set(ops.map((o) => o.id));
    this.outbox = [...this.outbox, ...ops];
    this.emit();
    try {
      await this.persistOutbox();
    } catch (e) {
      this.outbox = this.outbox.filter((o) => !ids.has(o.id));
      this.emit();
      throw e;
    }
    void this.sync();
  }

  /** Store a photo locally so it can be shown offline and uploaded later. */
  async saveLocalImage(path: string, blob: Blob) {
    await this.initPromise;
    await this.kv.set(`img:${path}`, blob);
  }

  async retryFailed() {
    await this.initPromise;
    if (!this.failed.length) return;
    this.outbox = [...this.outbox, ...this.failed.map((f) => f.op)];
    this.failed = [];
    this.emit();
    await this.persistOutbox();
    await this.persistFailed();
    void this.sync();
  }

  // ---------------------------------------------------------------- sync
  /** Flush the outbox, then refresh from the server. Safe to call at any time, any number of times. */
  sync(): Promise<void> {
    if (this.current) {
      this.again = true;
      return this.current;
    }
    this.current = this.run().finally(() => {
      this.current = null;
    });
    return this.current;
  }

  private async run() {
    do {
      this.again = false;
      if (this.disposed || !this.initialized) return; // never sync before the queue is restored

      if (!this.isOnline()) {
        this.setStatus('offline');
        return;
      }
      this.setStatus('syncing');

      // 1) send queued operations, oldest first
      while (this.outbox.length > 0) {
        if (this.disposed) return;
        const op = this.outbox[0];
        try {
          if (op.type === 'image_upload') {
            const blob = await this.kv.get<Blob>(`img:${op.path}`);
            if (blob) await this.backend.uploadImage(op.path, blob);
          } else {
            await this.backend.applyOp(op);
          }
        } catch (e) {
          const err = e instanceof SyncError ? e : new SyncError('network', String((e as Error)?.message ?? e));
          if (err.kind === 'network') {
            this.setStatus('offline');
            return;
          }
          if (err.kind === 'auth') {
            this.setStatus('auth_required');
            return;
          }
          // permanent: keep the op on the device, but do not block the rest of the queue
          this.failed = [...this.failed, { op, error: err.message }];
          await this.persistFailed();
        }
        if (this.disposed) return;
        this.outbox = this.outbox.slice(1);
        this.emit();
        await this.persistOutbox();
      }

      // 2) download the fresh state (the outbox is empty here, so nothing can be counted twice)
      try {
        const snap = await this.backend.fetchSnapshot();
        if (this.disposed) return;
        this.server = snap;
        this.loaded = true;
        await this.kv.set(this.key('snapshot'), snap);
        this.emit();
      } catch (e) {
        const err = e instanceof SyncError ? e : new SyncError('network', String((e as Error)?.message ?? e));
        this.setStatus(err.kind === 'auth' ? 'auth_required' : 'offline');
        return;
      }
    } while (this.again);

    this.setStatus(this.isOnline() ? 'online' : 'offline');
  }
}
