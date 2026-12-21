// Logged workouts (strength and cardio). Sessions are stored normalised (session → exercises →
// sets) for history and personal-best queries, and exposed as the shared LoggedSession shape.

import type { LoggedSession, LoggedSet } from "@/core/types";
import type { Goal } from "@/core/training";
import { clock } from "@/lib/clock";
import { resolveConflict, type Resolution } from "@/sync/conflict";
import type { RemoteChange } from "@/sync/types";
import type { BindValue, Db } from "../types";
import { rowMeta } from "./meta";
import { syncQueueRepository } from "./syncQueue";

interface SessionRow {
  id: string;
  kind: "strength" | "cardio";
  title: string;
  completed_at: string;
  duration_min: number;
  volume_kg: number;
  goal: string | null;
  cardio_json: string | null;
  synced_at: string | null;
}
interface ExerciseRow {
  session_id: string;
  position: number;
  exercise_id: string;
  name: string;
  focus: string | null;
}
interface SetRow {
  session_id: string;
  exercise_position: number;
  reps: number;
  weight_kg: number;
}

const COLS = "id, kind, title, completed_at, duration_min, volume_kg, goal, cardio_json, synced_at";

async function writeChildren(tx: Db, s: LoggedSession) {
  // Explicit child deletes: cascades are not relied on inside transactions (see Db.transaction).
  await tx.runAsync("DELETE FROM session_sets WHERE session_id = ?", [s.id]);
  await tx.runAsync("DELETE FROM session_exercises WHERE session_id = ?", [s.id]);
  for (const [i, e] of s.exercises.entries()) {
    await tx.runAsync("INSERT INTO session_exercises (session_id, position, exercise_id, name, focus) VALUES (?, ?, ?, ?, ?)", [
      s.id, i, e.id, e.name, e.focus ?? null,
    ]);
    for (const [j, set] of e.sets.entries()) {
      await tx.runAsync("INSERT INTO session_sets (session_id, exercise_position, position, reps, weight_kg) VALUES (?, ?, ?, ?, ?)", [
        s.id, i, j, set.reps, set.weightKg,
      ]);
    }
  }
}

async function writeRow(tx: Db, s: LoggedSession, meta: { updatedAt: string; rev: number; deletedAt: string | null; syncedAt: string | null }) {
  await tx.runAsync(
    `INSERT INTO sessions (id, kind, title, completed_at, duration_min, volume_kg, goal, cardio_json, updated_at, deleted_at, rev, synced_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, title = excluded.title, completed_at = excluded.completed_at,
       duration_min = excluded.duration_min, volume_kg = excluded.volume_kg, goal = excluded.goal, cardio_json = excluded.cardio_json,
       updated_at = excluded.updated_at, deleted_at = excluded.deleted_at, rev = excluded.rev, synced_at = excluded.synced_at`,
    [
      s.id, s.kind, s.title, s.completedAt, Math.round(s.durationMin), s.volumeKg, s.goal ?? null,
      s.cardio ? JSON.stringify(s.cardio) : null, meta.updatedAt, meta.deletedAt, meta.rev, meta.syncedAt,
    ]
  );
}

export function sessionsRepository(db: Db) {
  const queue = syncQueueRepository(db);

  async function hydrate(rows: SessionRow[]): Promise<LoggedSession[]> {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const marks = ids.map(() => "?").join(",");
    const exs = await db.getAllAsync<ExerciseRow>(
      `SELECT * FROM session_exercises WHERE session_id IN (${marks}) ORDER BY session_id, position`,
      ids
    );
    const sets = await db.getAllAsync<SetRow>(
      `SELECT session_id, exercise_position, reps, weight_kg FROM session_sets WHERE session_id IN (${marks})
       ORDER BY session_id, exercise_position, position`,
      ids
    );
    const setsBy = new Map<string, { reps: number; weightKg: number }[]>();
    for (const s of sets) {
      const k = `${s.session_id}#${s.exercise_position}`;
      if (!setsBy.has(k)) setsBy.set(k, []);
      setsBy.get(k)!.push({ reps: s.reps, weightKg: s.weight_kg });
    }
    const exBy = new Map<string, LoggedSession["exercises"]>();
    for (const e of exs) {
      if (!exBy.has(e.session_id)) exBy.set(e.session_id, []);
      exBy.get(e.session_id)!.push({
        id: e.exercise_id,
        name: e.name,
        ...(e.focus ? { focus: e.focus } : {}),
        sets: setsBy.get(`${e.session_id}#${e.position}`) ?? [],
      });
    }
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      completedAt: r.completed_at,
      durationMin: r.duration_min,
      volumeKg: r.volume_kg,
      exercises: exBy.get(r.id) ?? [],
      ...(r.goal ? { goal: r.goal as Goal } : {}),
      ...(r.cardio_json ? { cardio: JSON.parse(r.cardio_json) } : {}),
      synced: r.synced_at != null,
    }));
  }

  return {
    /** Creates or replaces a session and queues it for sync. */
    async save(session: LoggedSession): Promise<void> {
      const { synced: _ignored, ...payload } = session;
      await db.transaction(async (tx) => {
        const prev = await rowMeta(tx, "sessions", session.id);
        const rev = (prev?.rev ?? 0) + 1;
        await writeRow(tx, session, { updatedAt: clock.now(), rev, deletedAt: null, syncedAt: null });
        await writeChildren(tx, session);
        await queue.enqueue("session", session.id, "upsert", payload, rev, tx);
      });
    },

    /** Most recent first. `before` (ISO date) pages through older history. */
    async list({ limit = 50, before }: { limit?: number; before?: string } = {}): Promise<LoggedSession[]> {
      const params: BindValue[] = [];
      let where = "deleted_at IS NULL";
      if (before) {
        where += " AND completed_at < ?";
        params.push(before);
      }
      params.push(limit);
      const rows = await db.getAllAsync<SessionRow>(
        `SELECT ${COLS} FROM sessions WHERE ${where} ORDER BY completed_at DESC LIMIT ?`,
        params
      );
      return hydrate(rows);
    },

    async get(id: string): Promise<LoggedSession | null> {
      const rows = await db.getAllAsync<SessionRow>(`SELECT ${COLS} FROM sessions WHERE id = ? AND deleted_at IS NULL`, [id]);
      return (await hydrate(rows))[0] ?? null;
    },

    async count(): Promise<number> {
      return (await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM sessions WHERE deleted_at IS NULL"))?.n ?? 0;
    },

    /**
     * The sets from the most recent logged session of each exercise ("Previous" in the player).
     * Exercises never logged are absent from the result.
     */
    async lastPerformance(exerciseIds: string[]): Promise<Record<string, LoggedSet[]>> {
      const ids = [...new Set(exerciseIds)];
      if (!ids.length) return {};
      const rows = await db.getAllAsync<{ exercise_id: string; session_id: string; position: number }>(
        `SELECT se.exercise_id, se.session_id, se.position
         FROM session_exercises se JOIN sessions s ON s.id = se.session_id
         WHERE s.deleted_at IS NULL AND se.exercise_id IN (${ids.map(() => "?").join(",")})
           AND EXISTS (SELECT 1 FROM session_sets x WHERE x.session_id = se.session_id AND x.exercise_position = se.position)
         ORDER BY s.completed_at DESC, se.position`,
        ids
      );
      const latest = new Map<string, { session_id: string; position: number }>();
      for (const r of rows) if (!latest.has(r.exercise_id)) latest.set(r.exercise_id, r);
      const out: Record<string, LoggedSet[]> = {};
      for (const [id, at] of latest) {
        const sets = await db.getAllAsync<{ reps: number; weight_kg: number }>(
          "SELECT reps, weight_kg FROM session_sets WHERE session_id = ? AND exercise_position = ? ORDER BY position",
          [at.session_id, at.position]
        );
        out[id] = sets.map((x) => ({ reps: x.reps, weightKg: x.weight_kg }));
      }
      return out;
    },

    /** Every live session that contains any of these exercises (for personal-record checks). */
    async historyFor(exerciseIds: string[]): Promise<LoggedSession[]> {
      const ids = [...new Set(exerciseIds)];
      if (!ids.length) return [];
      const rows = await db.getAllAsync<SessionRow>(
        `SELECT ${COLS} FROM sessions WHERE deleted_at IS NULL AND id IN (
           SELECT session_id FROM session_exercises WHERE exercise_id IN (${ids.map(() => "?").join(",")})
         ) ORDER BY completed_at DESC`,
        ids
      );
      return hydrate(rows);
    },

    /** Soft delete: keeps a tombstone so the deletion can sync. */
    async remove(id: string): Promise<boolean> {
      let removed = false;
      await db.transaction(async (tx) => {
        const prev = await rowMeta(tx, "sessions", id);
        if (!prev || prev.deletedAt) return;
        const now = clock.now();
        const rev = prev.rev + 1;
        await tx.runAsync("UPDATE sessions SET deleted_at = ?, updated_at = ?, rev = ?, synced_at = NULL WHERE id = ?", [now, now, rev, id]);
        await tx.runAsync("DELETE FROM session_sets WHERE session_id = ?", [id]);
        await tx.runAsync("DELETE FROM session_exercises WHERE session_id = ?", [id]);
        await queue.enqueue("session", id, "delete", null, rev, tx);
        removed = true;
      });
      return removed;
    },

    /** Applies a server version if it wins the conflict; a losing local edit stays queued. */
    async applyRemote(change: RemoteChange<LoggedSession>): Promise<Resolution> {
      let result: Resolution = "same";
      await db.transaction(async (tx) => {
        result = resolveConflict(await rowMeta(tx, "sessions", change.id), change.meta);
        if (result !== "remote") return;
        const now = clock.now();
        if (change.meta.deletedAt || !change.payload) {
          await tx.runAsync("DELETE FROM session_sets WHERE session_id = ?", [change.id]);
          await tx.runAsync("DELETE FROM session_exercises WHERE session_id = ?", [change.id]);
          await tx.runAsync(
            `INSERT INTO sessions (id, kind, title, completed_at, updated_at, deleted_at, rev, synced_at)
             VALUES (?, 'strength', '', ?, ?, ?, ?, ?)
             ON CONFLICT (id) DO UPDATE SET updated_at = excluded.updated_at, deleted_at = excluded.deleted_at,
               rev = excluded.rev, synced_at = excluded.synced_at`,
            [change.id, change.meta.updatedAt, change.meta.updatedAt, change.meta.deletedAt ?? now, change.meta.rev, now]
          );
        } else {
          const s = { ...change.payload, id: change.id };
          await writeRow(tx, s, { ...change.meta, syncedAt: now });
          await writeChildren(tx, s);
        }
        await queue.discard("session", change.id, tx);
      });
      return result;
    },
  };
}

export type SessionsRepository = ReturnType<typeof sessionsRepository>;
