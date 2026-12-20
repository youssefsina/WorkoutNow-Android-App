import type { RowMeta } from "@/db/repositories/meta";
import type { OutboxEntry, SyncEntity } from "@/db/repositories/syncQueue";

/** A row as the server holds it. `payload` is null for tombstones. */
export interface RemoteChange<T = unknown> {
  entity: SyncEntity;
  id: string;
  payload: T | null;
  meta: RowMeta;
}

export interface PushResult {
  acked: OutboxEntry[];
  failed: { entry: OutboxEntry; error: string }[];
}

export interface PullResult {
  changes: RemoteChange[];
  /** Opaque position to resume from next time; null when the server has nothing newer. */
  cursor: string | null;
}

/**
 * The network side of sync. Phase 1 ships only the contract; a Supabase implementation comes
 * with accounts, so the offline core never depends on the network or a backend SDK.
 */
export interface SyncTransport {
  push(entries: OutboxEntry[]): Promise<PushResult>;
  pull(cursor: string | null): Promise<PullResult>;
}
