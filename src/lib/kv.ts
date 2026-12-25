/**
 * Tiny persistent key-value store.
 * - Production: IndexedDB (survives closing the browser, handles big values like photos).
 * - Tests / fallback: in-memory Map.
 */
export interface KV {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

export class MemoryKV implements KV {
  private m = new Map<string, unknown>();
  async get<T>(key: string) {
    return this.m.has(key) ? (structuredClone(this.m.get(key)) as T) : undefined;
  }
  async set(key: string, value: unknown) {
    this.m.set(key, structuredClone(value));
  }
  async del(key: string) {
    this.m.delete(key);
  }
}

const DB_NAME = 'dukkanak-v4';
const STORE = 'kv';

export class IndexedDbKV implements KV {
  private dbp: Promise<IDBDatabase> | null = null;

  private db(): Promise<IDBDatabase> {
    if (!this.dbp) {
      this.dbp = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return this.dbp;
  }

  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.db();
    return new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(req.result as T);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  get<T>(key: string) {
    return this.tx<T | undefined>('readonly', (s) => s.get(key));
  }
  async set(key: string, value: unknown) {
    await this.tx('readwrite', (s) => s.put(value, key));
  }
  async del(key: string) {
    await this.tx('readwrite', (s) => s.delete(key));
  }
}

export const createDefaultKV = (): KV => {
  try {
    if (typeof indexedDB !== 'undefined') return new IndexedDbKV();
  } catch {
    /* fall through */
  }
  return new MemoryKV();
};
