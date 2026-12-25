import { createDefaultKV } from './kv';

/** One shared on-device storage (IndexedDB) for the whole app. */
export const kv = createDefaultKV();
