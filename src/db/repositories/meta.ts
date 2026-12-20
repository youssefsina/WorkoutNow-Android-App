// Shared bookkeeping for syncable rows.
import type { Db } from "../types";

export interface RowMeta {
  updatedAt: string;
  rev: number;
  deletedAt: string | null;
}

export async function rowMeta(db: Db, table: string, id: string): Promise<RowMeta | null> {
  const r = await db.getFirstAsync<{ updated_at: string; rev: number; deleted_at: string | null }>(
    `SELECT updated_at, rev, deleted_at FROM ${table} WHERE id = ?`,
    [id]
  );
  return r ? { updatedAt: r.updated_at, rev: r.rev, deletedAt: r.deleted_at } : null;
}
