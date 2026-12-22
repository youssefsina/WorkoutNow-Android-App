// Body-weight log: one entry per calendar day (id = YYYY-MM-DD), the same model as the web app.

import type { WeightEntry } from "@/core/types";
import { clock } from "@/lib/clock";
import { resolveConflict, type Resolution } from "@/sync/conflict";
import type { RemoteChange } from "@/sync/types";
import type { Db } from "../types";
import { rowMeta } from "./meta";
import { syncQueueRepository } from "./syncQueue";

export type { WeightEntry };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function weightsRepository(db: Db) {
  const queue = syncQueueRepository(db);

  return {
    /** Oldest first, ready for charting. */
    async list(): Promise<WeightEntry[]> {
      return db.getAllAsync<WeightEntry>("SELECT id AS date, kg FROM weights WHERE deleted_at IS NULL ORDER BY id");
    },

    async latest(): Promise<WeightEntry | null> {
      return db.getFirstAsync<WeightEntry>("SELECT id AS date, kg FROM weights WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 1");
    },

    async set(date: string, kg: number): Promise<void> {
      if (!DAY.test(date)) throw new Error(`Invalid day "${date}", expected YYYY-MM-DD`);
      if (!(kg > 0 && kg < 700)) throw new Error(`Invalid weight ${kg} kg`);
      // To 10 g: at 0.1 kg, 180 lb would come back as 179.9.
      const value = Math.round(kg * 100) / 100;
      await db.transaction(async (tx) => {
        const prev = await rowMeta(tx, "weights", date);
        const rev = (prev?.rev ?? 0) + 1;
        await tx.runAsync(
          `INSERT INTO weights (id, kg, updated_at, deleted_at, rev, synced_at) VALUES (?, ?, ?, NULL, ?, NULL)
           ON CONFLICT (id) DO UPDATE SET kg = excluded.kg, updated_at = excluded.updated_at, deleted_at = NULL,
             rev = excluded.rev, synced_at = NULL`,
          [date, value, clock.now(), rev]
        );
        await queue.enqueue("weight", date, "upsert", { date, kg: value }, rev, tx);
      });
    },

    async remove(date: string): Promise<void> {
      await db.transaction(async (tx) => {
        const prev = await rowMeta(tx, "weights", date);
        if (!prev || prev.deletedAt) return;
        const now = clock.now();
        const rev = prev.rev + 1;
        await tx.runAsync("UPDATE weights SET deleted_at = ?, updated_at = ?, rev = ?, synced_at = NULL WHERE id = ?", [now, now, rev, date]);
        await queue.enqueue("weight", date, "delete", null, rev, tx);
      });
    },

    async applyRemote(change: RemoteChange<WeightEntry>): Promise<Resolution> {
      let result: Resolution = "same";
      await db.transaction(async (tx) => {
        result = resolveConflict(await rowMeta(tx, "weights", change.id), change.meta);
        if (result !== "remote") return;
        await tx.runAsync(
          `INSERT INTO weights (id, kg, updated_at, deleted_at, rev, synced_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET kg = excluded.kg, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at,
             rev = excluded.rev, synced_at = excluded.synced_at`,
          [change.id, change.payload?.kg ?? 0, change.meta.updatedAt, change.meta.deletedAt, change.meta.rev, clock.now()]
        );
        await queue.discard("weight", change.id, tx);
      });
      return result;
    },
  };
}

export type WeightsRepository = ReturnType<typeof weightsRepository>;
