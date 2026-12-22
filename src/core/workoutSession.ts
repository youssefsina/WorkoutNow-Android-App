// The workout being performed, as pure functions over plain data. Ported from the web's session
// store so the rules are identical; the mobile Zustand store only wires these to state + SQLite.

import type { LoggedSession, LoggedSet, PlannedExercise } from "./types";
import { LB_PER_KG, type Goal } from "./training";

export type WeightUnit = "kg" | "lb";

/** Inputs stay as strings while typing (e.g. "62,5"), and are parsed when the workout is saved. */
export interface ActiveSet {
  reps: string;
  weight: string;
  done: boolean;
}

export interface ActiveExercise {
  ex: PlannedExercise;
  sets: ActiveSet[];
}

export interface ActiveSession {
  id: string;
  title: string;
  goal: Goal;
  /** Epoch ms. */
  startedAt: number;
  exercises: ActiveExercise[];
  /** The exercise shown in the player. */
  current: number;
}

const blank = (): ActiveSet => ({ reps: "", weight: "", done: false });

export function createSession(input: { id: string; title: string; goal: Goal; workout: PlannedExercise[]; now: number }): ActiveSession {
  return {
    id: input.id,
    title: input.title,
    goal: input.goal,
    startedAt: input.now,
    current: 0,
    exercises: input.workout.map((ex) => ({ ex, sets: Array.from({ length: Math.max(1, ex.sets) }, blank) })),
  };
}

const mapExercise = (s: ActiveSession, e: number, fn: (ae: ActiveExercise) => ActiveExercise): ActiveSession =>
  s.exercises[e] ? { ...s, exercises: s.exercises.map((ae, i) => (i === e ? fn(ae) : ae)) } : s;

/**
 * Typing a weight pre-fills it into later unfinished sets that are still empty or still hold the
 * value they copied from this set. Input arrives one keystroke at a time ("1", "12", "12.5"), so
 * matching only empty sets would leave them stuck at "1". A weight typed into a later set directly
 * differs from this one and is never overwritten.
 */
export function updateSet(s: ActiveSession, e: number, j: number, patch: Partial<ActiveSet>): ActiveSession {
  return mapExercise(s, e, (ae) => {
    const before = ae.sets[j]?.weight ?? "";
    const follows = (x: ActiveSet) => !x.done && (!x.weight || x.weight === before);
    return {
      ...ae,
      sets: ae.sets.map((x, k) => {
        if (k === j) return { ...x, ...patch };
        if (k > j && patch.weight !== undefined && follows(x)) return { ...x, weight: patch.weight };
        return x;
      }),
    };
  });
}

/** Top of the prescribed range, e.g. "8–12" → "12", "30–45 s" → "45". */
export function targetReps(reps: string): string {
  return (reps.split("–").pop() ?? "").replace(/\D/g, "");
}

/** Ticks a set off (or undoes it). A ticked set with no reps typed gets the target reps. */
export function toggleDone(s: ActiveSession, e: number, j: number): { session: ActiveSession; done: boolean } {
  const set = s.exercises[e]?.sets[j];
  if (!set) return { session: s, done: false };
  const done = !set.done;
  const reps = set.reps || (done ? targetReps(s.exercises[e].ex.reps) : set.reps);
  return { session: updateSet(s, e, j, { done, reps }), done };
}

export function addSet(s: ActiveSession, e: number): ActiveSession {
  return mapExercise(s, e, (ae) => {
    const last = ae.sets[ae.sets.length - 1];
    return { ...ae, sets: [...ae.sets, { reps: "", weight: last?.weight ?? "", done: false }] };
  });
}

/** Removes the last set; an exercise always keeps at least one. */
export function removeLastSet(s: ActiveSession, e: number): ActiveSession {
  return mapExercise(s, e, (ae) => (ae.sets.length > 1 ? { ...ae, sets: ae.sets.slice(0, -1) } : ae));
}

export function goTo(s: ActiveSession, index: number): ActiveSession {
  return { ...s, current: Math.min(Math.max(0, index), Math.max(0, s.exercises.length - 1)) };
}

export const exerciseDone = (ae: ActiveExercise) => ae.sets.every((x) => x.done);
export const allDone = (s: ActiveSession) => s.exercises.every(exerciseDone);

/** First exercise after `from` (wrapping) that still has open sets, or null when everything is done. */
export function nextOpenExercise(s: ActiveSession, from = s.current): number | null {
  const n = s.exercises.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!exerciseDone(s.exercises[i])) return i;
  }
  return null;
}

/** "62,5" → 62.5; empty or invalid → 0. */
export function parseWeight(w: string): number {
  const n = parseFloat(w.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
export const parseReps = (r: string) => Math.max(0, parseInt(r, 10) || 0);

export function toKg(value: number, unit: WeightUnit): number {
  return unit === "lb" ? Math.round((value / LB_PER_KG) * 10) / 10 : value;
}
export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === "lb" ? Math.round(kg * LB_PER_KG * 10) / 10 : kg;
}
/** Totals and estimates, to the whole kg or lb. */
export const wholeWeight = (kg: number, unit: WeightUnit) => Math.round(unit === "lb" ? kg * LB_PER_KG : kg);
/** 60 → "60", 62.5 → "62.5". */
export const fmtWeight = (kg: number, unit: WeightUnit) => {
  const v = fromKg(kg, unit);
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
};

export interface SessionStats {
  done: number;
  total: number;
  /** Volume of completed sets, in the unit the user typed. */
  volume: number;
}

export function sessionStats(s: ActiveSession): SessionStats {
  let done = 0;
  let total = 0;
  let volume = 0;
  for (const ae of s.exercises) {
    for (const x of ae.sets) {
      total++;
      if (!x.done) continue;
      done++;
      volume += parseWeight(x.weight) * parseReps(x.reps);
    }
  }
  return { done, total, volume };
}

/** Turns the active workout into a log entry: completed sets only, weights in kg. */
export function finishSession(s: ActiveSession, unit: WeightUnit, now: number): LoggedSession {
  const exercises = s.exercises
    .map((ae) => ({
      id: ae.ex.id,
      name: ae.ex.name,
      focus: ae.ex.focus,
      sets: ae.sets.filter((x) => x.done).map((x): LoggedSet => ({ reps: parseReps(x.reps), weightKg: toKg(parseWeight(x.weight), unit) })),
    }))
    .filter((e) => e.sets.length > 0);
  const volumeKg = Math.round(exercises.reduce((v, e) => v + e.sets.reduce((a, x) => a + x.reps * x.weightKg, 0), 0));
  return {
    id: s.id,
    kind: "strength",
    title: s.title,
    goal: s.goal,
    completedAt: new Date(now).toISOString(),
    durationMin: Math.max(1, Math.round((now - s.startedAt) / 60000)),
    exercises,
    volumeKg,
  };
}

/** Validates a persisted session (from an older build or a corrupted write) before restoring it. */
export function isActiveSession(v: unknown): v is ActiveSession {
  const s = v as ActiveSession;
  return (
    !!s && typeof s.id === "string" && typeof s.startedAt === "number" && Array.isArray(s.exercises) &&
    s.exercises.every((ae) => ae && ae.ex && typeof ae.ex.id === "string" && Array.isArray(ae.sets))
  );
}
