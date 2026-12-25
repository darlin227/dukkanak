import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { SyncEngine, SyncStatus, FailedOp } from '../lib/syncEngine';
import { createSupabaseBackend } from '../lib/backend';
import { supabase } from '../lib/supabase';
import { kv } from '../lib/services';
import { Op, ShopState, emptyState } from '../lib/ops';
import { prefetchImages } from '../lib/imageStore';

const TABLES = ['products', 'sales', 'customers', 'debt_transactions', 'shop_settings'];

export interface ShopHandle {
  state: ShopState;
  status: SyncStatus;
  pending: number;
  failed: FailedOp[];
  /** true only after the device copy AND the pending-operations queue were fully restored */
  ready: boolean;
  loadError: boolean;
  dispatch: (op: Op) => Promise<void>;
  dispatchBatch: (ops: Op[]) => Promise<void>;
  saveLocalImage: (path: string, blob: Blob) => Promise<void>;
  retryFailed: () => void;
  syncNow: () => void;
}

/**
 * Owns the SyncEngine for the logged-in shop and keeps it fresh:
 * - syncs when the connection returns, when the app is reopened/focused, every 30s, and
 * - instantly when another device changes data (Supabase Realtime, with polling as a safety net).
 */
export function useShop(userId: string | null): ShopHandle {
  const [, force] = useReducer((n: number) => n + 1, 0);
  const [readyUser, setReadyUser] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const engineRef = useRef<SyncEngine | null>(null);

  useEffect(() => {
    if (!userId) {
      engineRef.current = null;
      setReadyUser(null);
      setLoadError(false);
      return;
    }
    let disposed = false;
    const engine = new SyncEngine({
      userId,
      backend: createSupabaseBackend(supabase, userId),
      kv,
      isOnline: () => navigator.onLine,
    });
    engineRef.current = engine;
    setReadyUser(null);
    setLoadError(false);

    const unsub = engine.subscribe(() => !disposed && force());

    let debounce: ReturnType<typeof setTimeout> | undefined;
    const requestSync = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => void engine.sync(), 800);
    };

    // 1) restore the device copy and the whole pending queue, 2) only then allow the user to act and start syncing
    engine
      .load()
      .then(() => {
        if (disposed) return;
        setReadyUser(userId);
        void engine.sync();
      })
      .catch(() => {
        if (!disposed) setLoadError(true);
      });

    const onOnline = () => void engine.sync();
    const onOffline = () => void engine.sync(); // updates the status badge
    const onVisible = () => document.visibilityState === 'visible' && void engine.sync();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => document.visibilityState === 'visible' && void engine.sync(), 30000);

    // Realtime: another device changed something => refresh quickly.
    let channel: ReturnType<typeof supabase.channel> | null = null;
    try {
      channel = supabase.channel(`shop-${userId}`);
      for (const table of TABLES) {
        channel.on('postgres_changes', { event: '*', schema: 'public', table, filter: `shop_id=eq.${userId}` }, requestSync);
      }
      channel.subscribe();
    } catch {
      /* polling still keeps things fresh */
    }

    return () => {
      disposed = true;
      clearTimeout(debounce);
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      unsub();
      engine.dispose();
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId]);

  const engine = engineRef.current;
  const state = engine ? engine.getView() : emptyState();

  // Keep product photos available offline.
  const paths = state.products.map((p) => p.imagePath).filter(Boolean) as string[];
  const pathsKey = paths.join('|');
  const status = engine ? engine.getStatus() : 'offline';
  useEffect(() => {
    if (status === 'online' && paths.length) void prefetchImages(paths);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathsKey, status]);

  const dispatch = useCallback((op: Op) => {
    const e = engineRef.current;
    // Never accept (and never silently drop) an operation before start-up has finished.
    if (!e || !e.isInitialized()) return Promise.reject(new Error('not ready'));
    return e.dispatch(op);
  }, []);
  const dispatchBatch = useCallback((ops: Op[]) => {
    const e = engineRef.current;
    if (!e || !e.isInitialized()) return Promise.reject(new Error('not ready'));
    return e.dispatchBatch(ops);
  }, []);
  const saveLocalImage = useCallback((p: string, b: Blob) => engineRef.current?.saveLocalImage(p, b) ?? Promise.resolve(), []);

  return {
    state,
    status,
    pending: engine ? engine.getPendingCount() : 0,
    failed: engine ? engine.getFailed() : [],
    ready: !!userId && readyUser === userId,
    loadError,
    dispatch,
    dispatchBatch,
    saveLocalImage,
    retryFailed: () => void engineRef.current?.retryFailed(),
    syncNow: () => void engineRef.current?.sync(),
  };
}
