// Following a weekly split. As on the web, a split's days belong to fixed weekdays (Monday to
// Sunday): the schedule never drifts, a missed day isn't moved, and any strength workout logged on
// a day completes that day. The start date only marks where the plan began.
//
// Everything works on local calendar days ("2026-12-22"), never on UTC dates or 24-hour steps, so
// time zones and daylight saving can't shift a day.

import { addDays, dayId, parseDayId, startOfWeek } from "./dates";
import { recommendSplit, type Profile } from "./profile";
import { SPLITS, type Split, type SplitDay } from "./splits";
import type { LoggedSession } from "./types";

/**
 * - `before`: earlier in the week than the day the plan started
 * - `done`: a strength workout was logged that day (on a rest day too)
 * - `missed`: a past training day without a workout
 */
export type PlanDayStatus = "before" | "done" | "missed" | "today" | "upcoming" | "rest";

export interface PlanDay {
  id: string;
  date: Date;
  /** Monday = 0. */
  weekday: number;
  /** Null on rest days. */
  day: SplitDay | null;
  isToday: boolean;
  status: PlanDayStatus;
}

export const findSplit = (id: string | undefined): Split | undefined => SPLITS.find((s) => s.id === id);

/** The split that fits the profile, once the training days or the experience are known. */
export const recommendedSplit = (p: Profile): Split | undefined => (p.daysPerWeek || p.experience ? findSplit(recommendSplit(p)) : undefined);

export const weekdayOf = (d: Date) => (d.getDay() + 6) % 7;

export const splitDay = (split: Split, weekday: number): SplitDay | null => {
  const i = split.week[weekday];
  return i === null ? null : split.days[i];
};

/** The local days with a finished strength workout. A set, so two workouts on one day count once. */
export const trainedDays = (sessions: LoggedSession[]): Set<string> =>
  new Set(sessions.filter((s) => s.kind === "strength").map((s) => dayId(new Date(s.completedAt))));

/** The first day of the plan: never after today, e.g. after flying west or a clock correction. */
const firstDay = (since: string | undefined, today: Date) => {
  const now = dayId(today);
  return since && (since < now ? since : now);
};

/** The week around `today`, Monday to Sunday. */
export function planWeek(split: Split, since: string | undefined, today: Date, trained: ReadonlySet<string>): PlanDay[] {
  const monday = startOfWeek(today);
  const now = dayId(today);
  const first = firstDay(since, today);
  return split.week.map((_, weekday) => {
    const date = addDays(monday, weekday);
    const id = dayId(date);
    const day = splitDay(split, weekday);
    const status: PlanDayStatus =
      first && id < first ? "before" : trained.has(id) ? "done" : !day ? "rest" : id === now ? "today" : id < now ? "missed" : "upcoming";
    return { id, date, weekday, day, isToday: id === now, status };
  });
}

/** Scheduled workouts done this week, out of those since the plan started. */
export function weekProgress(week: PlanDay[]): { done: number; total: number } {
  const scheduled = week.filter((d) => d.day && d.status !== "before");
  return { done: scheduled.filter((d) => d.status === "done").length, total: scheduled.length };
}

/** 1 in the calendar week the plan started, 2 from the next Monday, and so on. */
export function planWeekNumber(since: string | undefined, today: Date): number | null {
  const start = parseDayId(firstDay(since, today));
  if (!start) return null;
  const from = startOfWeek(start);
  const to = startOfWeek(today);
  // Counted on calendar dates: a week with a clock change isn't exactly 7 × 24 hours.
  const days = (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / 86_400_000;
  return Math.round(days / 7) + 1;
}

export interface TodayPlan {
  /** Null on a rest day. */
  day: SplitDay | null;
  done: boolean;
  next: { day: SplitDay; weekday: number } | null;
}

export function todayPlan(split: Split, today: Date, trained: ReadonlySet<string>): TodayPlan {
  const weekday = weekdayOf(today);
  let next: TodayPlan["next"] = null;
  for (let i = 1; i < 7 && !next; i++) {
    const w = (weekday + i) % 7;
    const day = splitDay(split, w);
    if (day) next = { day, weekday: w };
  }
  return { day: splitDay(split, weekday), done: trained.has(dayId(today)), next };
}
