// Strength progress: estimated one-rep max and personal records.
// Epley (1985): 1RM ≈ w × (1 + reps / 30). Estimates are most reliable at 10 reps or fewer
// (LeSuer et al., J Strength Cond Res 1997), so heavier sets are preferred.

import { moderateEquivalent } from "./cardio";
import { dayKey, startOfWeek } from "./dates";
import type { LoggedSession, SessionHead } from "./types";

export function e1rm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + Math.min(reps, 12) / 30);
}

export interface Best {
  id: string;
  name: string;
  e1rm: number;
  weightKg: number;
  reps: number;
  date: string;
}

/** One logged set. */
export type Lift = Omit<Best, "e1rm">;

/** Best estimated 1RM per exercise. Of equal lifts, the first one given stays. */
export function bestLifts(lifts: Iterable<Lift>): Map<string, Best> {
  const out = new Map<string, Best>();
  for (const lift of lifts) {
    const v = e1rm(lift.weightKg, lift.reps);
    if (!v) continue;
    const cur = out.get(lift.id);
    if (!cur || v > cur.e1rm) out.set(lift.id, { ...lift, e1rm: v });
  }
  return out;
}

/** Best estimated 1RM per exercise across sessions. */
export function bests(sessions: LoggedSession[]): Map<string, Best> {
  return bestLifts(
    sessions
      .filter((s) => s.kind === "strength")
      .flatMap((s) => s.exercises.flatMap((ex) => ex.sets.map((set) => ({ id: ex.id, name: ex.name, weightKg: set.weightKg, reps: set.reps, date: s.completedAt }))))
  );
}

/** Exercises in `session` that beat every earlier session. */
export function newRecords(session: LoggedSession, history: LoggedSession[]): Best[] {
  const before = bests(history.filter((h) => h.id !== session.id && new Date(h.completedAt) < new Date(session.completedAt)));
  const now = bests([session]);
  const out: Best[] = [];
  now.forEach((b, id) => {
    const prev = before.get(id);
    if (prev && b.e1rm > prev.e1rm + 0.01) out.push(b);
  });
  return out;
}

/** This week's training against the weekly targets: moderate-equivalent cardio minutes and days with strength work. */
export function weekStats(sessions: SessionHead[], now: number): { moderate: number; strengthDays: number } {
  const from = startOfWeek(new Date(now)).getTime();
  const week = sessions.filter((s) => Date.parse(s.completedAt) >= from);
  return {
    moderate: week.reduce((sum, s) => sum + (s.cardio ? moderateEquivalent(s.cardio.zoneMinutes) : 0), 0),
    strengthDays: new Set(week.filter((s) => s.kind === "strength").map((s) => dayKey(new Date(s.completedAt)))).size,
  };
}
