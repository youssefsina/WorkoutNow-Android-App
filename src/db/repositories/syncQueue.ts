// Persistent outbox for cloud sync. Every local write to a syncable row enqueues an operation in
// the same transaction, so a write and its pending upload either both persist or neither does.
// One entry per (entity, id): a newer write replaces the pending one (only the latest state uploads).

import { clock } from "@/lib/clock";
import type { Db } from "../types";

export type SyncEntity = "session" | "favorite" | "weight" | "settings";
export type SyncOp = "upsert" | "delete";

export interface OutboxEntry {
  seq: number;
  entity: SyncEntity;
  entityId: string;
  op: SyncOp;
  payload: unknown;
  rev: number;
  createdAt: string;
  attempts: number;
  lastError: string | null;
  nextAttemptAt: string;
}

interface Row {
  seq: number;
  entity: SyncEntity;
  entity_id: string;
  op: SyncOp;
  payload_json: string | null;
  rev: number;
  created_at: string;
  attempts: number;
  last_error: string | null;
  next_attempt_at: string;
}

const toEntry = (r: Row): OutboxEntry => ({
  seq: r.seq,
  entity: r.entity,
  entityId: r.entity_id,
  op: r.op,
  payload: r.payload_json ? JSON.parse(r.payload_json) : null,
  rev: r.rev,
  createdAt: r.created_at,
  attempts: r.attempts,
  lastError: r.last_error,
  nextAttemptAt: r.next_attempt_at,
});

/** Table holding each entity, for stamping `synced_at` after an upload is acknowledged. */
export const ENTITY_TABLE: Record<SyncEntity, string | null> = {
  session: "sessions",
  favorite: "favorites",
  weight: "weights",
  settings: null,
};

/** Exponential backoff: 30 s, 1 min, 2 min … capped at 6 h. */
export function backoffMs(attempts: number): number {
  return Math.min(30_000 * 2 ** Math.max(0, attempts - 1), 6 * 60 * 60 * 1000);
}

export function syncQueueRepository(db: Db) {
  return {
    async enqueue(entity: SyncEntity, entityId: string, op: SyncOp, payload: unknown, rev: number, tx: Db = db) {
      const now = clock.now();
      await tx.runAsync(
        `INSERT INTO sync_queue (entity, entity_id, op, payload_json, rev, created_at, attempts, last_error, next_attempt_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?)
         ON CONFLICT (entity, entity_id) DO UPDATE SET
           op = excluded.op, payload_json = excluded.payload_json, rev = excluded.rev,
           attempts = 0, last_error = NULL, next_attempt_at = excluded.next_attempt_at`,
        [entity, entityId, op, payload == null ? null : JSON.stringify(payload), rev, now, now]
      );
    },

    /** Entries due for upload, oldest first. */
    async due(limit = 50, now = clock.now()): Promise<OutboxEntry[]> {
      const rows = await db.getAllAsync<Row>(
        "SELECT * FROM sync_queue WHERE next_attempt_at <= ? ORDER BY seq LIMIT ?",
        [now, limit]
      );
      return rows.map(toEntry);
    },

    async all(): Promise<OutboxEntry[]> {
      return (await db.getAllAsync<Row>("SELECT * FROM sync_queue ORDER BY seq")).map(toEntry);
    },

    async count(): Promise<number> {
      return (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM sync_queue"))?.n ?? 0;
    },

    async get(entity: SyncEntity, entityId: string): Promise<OutboxEntry | null> {
      const r = await db.getFirstAsync<Row>("SELECT * FROM sync_queue WHERE entity = ? AND entity_id = ?", [entity, entityId]);
      return r ? toEntry(r) : null;
    },

    /**
     * The server accepted this entry. Removes it unless a newer local write replaced it while
     * the upload was in flight (then the newer revision stays queued), and stamps `synced_at`.
     */
    async ack(entry: OutboxEntry) {
      await db.transaction(async (tx) => {
        const r = await tx.runAsync("DELETE FROM sync_queue WHERE entity = ? AND entity_id = ? AND rev = ?", [
          entry.entity,
          entry.entityId,
          entry.rev,
        ]);
        const table = ENTITY_TABLE[entry.entity];
        if (r.changes && table) {
          await tx.runAsync(`UPDATE ${table} SET synced_at = ? WHERE id = ? AND rev = ?`, [clock.now(), entry.entityId, entry.rev]);
        }
      });
    },

    async fail(entry: OutboxEntry, error: string) {
      const attempts = entry.attempts + 1;
      const next = new Date(Date.parse(clock.now()) + backoffMs(attempts)).toISOString();
      await db.runAsync(
        "UPDATE sync_queue SET attempts = ?, last_error = ?, next_attempt_at = ? WHERE entity = ? AND entity_id = ? AND rev = ?",
        [attempts, error.slice(0, 500), next, entry.entity, entry.entityId, entry.rev]
      );
    },

    /** Drops a pending local change that lost a conflict to the server's version. */
    async discard(entity: SyncEntity, entityId: string, tx: Db = db) {
      await tx.runAsync("DELETE FROM sync_queue WHERE entity = ? AND entity_id = ?", [entity, entityId]);
    },
  };
}

export type SyncQueueRepository = ReturnType<typeof syncQueueRepository>;
