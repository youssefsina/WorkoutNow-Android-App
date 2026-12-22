// The numbers on the Log tab. Definitions are the web app's (its Log page): "this week" starts on
// Monday, lifted volume covers the last 7 days, and the streak counts weeks with any session.
//
// Days and weeks are local calendar dates, never UTC dates or 24-hour steps.

import { addDays, dayId, startOfWeek } from "./dates";
import { weekStats } from "./progress";
import type { SessionHead } from "./types";

/** Weeks in the training calendar, the current one included. */
export const GRID_WEEKS = 13;
/** Sessions that fill the weekly ring. */
export const WEEK_RING = 4;

/** Stored amounts can be missing or damaged; those count as nothing. */
const amount = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

export interface LogStats {
  /** Strength and cardio sessions since Monday. */
  sessions: number;
  /** Weight × reps of every strength set in the last 7 days, in kg. */
  volumeKg: number;
  /** Cardio minutes since Monday. */
  cardioMin: number;
  /** The same minutes as moderate activity: zones 4 and 5 count double, zone 1 doesn't count. */
  moderate: number;
}

export function logStats(sessions: SessionHead[], now: number): LogStats {
  const monday = startOfWeek(new Date(now)).getTime();
  const weekAgo = now - 7 * 86_400_000;
  const stats: LogStats = { sessions: 0, volumeKg: 0, cardioMin: 0, moderate: weekStats(sessions, now).moderate };
  for (const s of sessions) {
    const at = Date.parse(s.completedAt);
    if (at >= weekAgo && s.kind === "strength") stats.volumeKg += amount(s.volumeKg);
    if (!(at >= monday)) continue;
    stats.sessions++;
    if (s.kind === "cardio") stats.cardioMin += amount(s.durationMin);
  }
  return stats;
}

/** Consecutive calendar weeks with a session, up to this week, or last week while this one is still empty. */
export function weekStreak(completedAt: string[], today: Date): number {
  const weeks = new Set(completedAt.map((at) => dayId(startOfWeek(new Date(at)))));
  let week = startOfWeek(today);
  if (!weeks.has(dayId(week))) week = addDays(week, -7);
  let streak = 0;
  for (; weeks.has(dayId(week)); week = addDays(week, -7)) streak++;
  return streak;
}

export interface GridDay {
  id: string;
  date: Date;
  isToday: boolean;
  future: boolean;
  /** What was trained; null on days without a session. */
  kind: "strength" | "cardio" | "both" | null;
  /** In the order they were done. */
  sessions: SessionHead[];
}

/** The Monday the training calendar starts on. */
export const gridStart = (today: Date) => addDays(startOfWeek(today), -7 * (GRID_WEEKS - 1));

/** The training calendar: weeks from oldest to newest, each Monday to Sunday. */
export function trainingGrid(sessions: SessionHead[], today: Date): GridDay[][] {
  const byDay = new Map<string, SessionHead[]>();
  for (const s of sessions) {
    const id = dayId(new Date(s.completedAt));
    byDay.set(id, [...(byDay.get(id) ?? []), s]);
  }
  const start = gridStart(today);
  const now = dayId(today);
  return Array.from({ length: GRID_WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const date = addDays(start, week * 7 + weekday);
      const id = dayId(date);
      const done = (byDay.get(id) ?? []).sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt));
      const strength = done.some((s) => s.kind === "strength");
      const cardio = done.some((s) => s.kind === "cardio");
      return { id, date, isToday: id === now, future: id > now, kind: strength && cardio ? "both" : strength ? "strength" : cardio ? "cardio" : null, sessions: done };
    })
  );
}
