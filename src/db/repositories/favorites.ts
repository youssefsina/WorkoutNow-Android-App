// Saved exercises. The row id is the exercise id, so the same favourite made on two devices
// converges to one row instead of duplicating.

import type { FavoriteExercise } from "@/core/types";
import { clock } from "@/lib/clock";
import { resolveConflict, type Resolution } from "@/sync/conflict";
import type { RemoteChange } from "@/sync/types";
import type { Db } from "../types";
import { rowMeta } from "./meta";
import { syncQueueRepository } from "./syncQueue";

interface Row {
  id: string;
  name: string;
  focus: string | null;
  created_at: string;
}

const toFav = (r: Row): FavoriteExercise => ({ id: r.id, name: r.name, ...(r.focus ? { focus: r.focus } : {}) });

export function favoritesRepository(db: Db) {
  const queue = syncQueueRepository(db);

  const repo = {
    async list(): Promise<FavoriteExercise[]> {
      const rows = await db.getAllAsync<Row>(
        "SELECT id, name, focus, created_at FROM favorites WHERE deleted_at IS NULL ORDER BY created_at DESC, id"
      );
      return rows.map(toFav);
    },

    async has(id: string): Promise<boolean> {
      return !!(await db.getFirstAsync("SELECT 1 AS x FROM favorites WHERE id = ? AND deleted_at IS NULL", [id]));
    },

    async add(fav: FavoriteExercise): Promise<void> {
      await db.transaction(async (tx) => {
        const prev = await rowMeta(tx, "favorites", fav.id);
        if (prev && !prev.deletedAt) return;
        const now = clock.now();
        const rev = (prev?.rev ?? 0) + 1;
        await tx.runAsync(
          `INSERT INTO favorites (id, name, focus, created_at, updated_at, deleted_at, rev, synced_at)
           VALUES (?, ?, ?, ?, ?, NULL, ?, NULL)
           ON CONFLICT (id) DO UPDATE SET name = excluded.name, focus = excluded.focus, created_at = excluded.created_at,
             updated_at = excluded.updated_at, deleted_at = NULL, rev = excluded.rev, synced_at = NULL`,
          [fav.id, fav.name, fav.focus ?? null, now, now, rev]
        );
        await queue.enqueue("favorite", fav.id, "upsert", { ...fav, createdAt: now }, rev, tx);
      });
    },

    async remove(id: string): Promise<void> {
      await db.transaction(async (tx) => {
        const prev = await rowMeta(tx, "favorites", id);
        if (!prev || prev.deletedAt) return;
        const now = clock.now();
        const rev = prev.rev + 1;
        await tx.runAsync("UPDATE favorites SET deleted_at = ?, updated_at = ?, rev = ?, synced_at = NULL WHERE id = ?", [now, now, rev, id]);
        await queue.enqueue("favorite", id, "delete", null, rev, tx);
      });
    },

    /** Returns true if the exercise is now a favourite. */
    async toggle(fav: FavoriteExercise): Promise<boolean> {
      if (await repo.has(fav.id)) {
        await repo.remove(fav.id);
        return false;
      }
      await repo.add(fav);
      return true;
    },

    async applyRemote(change: RemoteChange<FavoriteExercise & { createdAt?: string }>): Promise<Resolution> {
      let result: Resolution = "same";
      await db.transaction(async (tx) => {
        result = resolveConflict(await rowMeta(tx, "favorites", change.id), change.meta);
        if (result !== "remote") return;
        const p = change.payload;
        await tx.runAsync(
          `INSERT INTO favorites (id, name, focus, created_at, updated_at, deleted_at, rev, synced_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET name = excluded.name, focus = excluded.focus, created_at = excluded.created_at,
             updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, rev = excluded.rev, synced_at = excluded.synced_at`,
          [
            change.id, p?.name ?? change.id, p?.focus ?? null, p?.createdAt ?? change.meta.updatedAt,
            change.meta.updatedAt, change.meta.deletedAt, change.meta.rev, clock.now(),
          ]
        );
        await queue.discard("favorite", change.id, tx);
      });
      return result;
    },
  };
  return repo;
}

export type FavoritesRepository = ReturnType<typeof favoritesRepository>;
