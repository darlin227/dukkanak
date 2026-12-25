// In-memory stand-in for the Supabase backend, used by the logic tests only.
// It mimics the server contract: apply each op id at most once, never partially.
import { applyOp, emptyState, Op, ShopState } from '../src/lib/ops';
import { Backend, SyncError } from '../src/lib/syncEngine';

export class FakeServer {
  state: ShopState = emptyState();
  seen = new Set<string>();
  images = new Map<string, unknown>();
  applyCount = 0;
  /** 'none' | 'network' (nothing applied) | 'lost-ack' (applied, but the client sees a network error) */
  failMode: 'none' | 'network' | 'lost-ack' = 'none';
  poisonTypes = new Set<string>();

  backend(): Backend {
    return {
      applyOp: async (op: Op) => {
        if (this.failMode === 'network') throw new SyncError('network', 'offline');
        if (this.poisonTypes.has(op.type)) throw new SyncError('permanent', 'rejected');
        if (!this.seen.has(op.id)) {
          this.seen.add(op.id);
          this.state = applyOp(this.state, op);
          this.applyCount++;
        }
        if (this.failMode === 'lost-ack') {
          this.failMode = 'none';
          throw new SyncError('network', 'ack lost');
        }
      },
      fetchSnapshot: async () => {
        if (this.failMode === 'network') throw new SyncError('network', 'offline');
        return structuredClone(this.state);
      },
      uploadImage: async (path, blob) => {
        if (this.failMode === 'network') throw new SyncError('network', 'offline');
        this.images.set(path, blob);
      },
    };
  }
}
