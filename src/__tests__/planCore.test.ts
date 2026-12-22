/** @jest-environment ./src/test/tzEnvironment.js */
// Following a split: the templates, and the schedule on real calendars and in real time zones.
import { addDays, dayId, parseDayId } from "@/core/dates";
import { MUSCLES } from "@/core/muscles";
import { findSplit, planWeek, planWeekNumber, todayPlan, trainedDays, weekProgress, type PlanDayStatus } from "@/core/plan";
import { sanitizeProfile } from "@/core/settings";
import { SPLITS } from "@/core/splits";
import { GOALS } from "@/core/training";
import { DICTS, setActiveLocale } from "@/i18n";
import { sampleSession } from "@/test/helpers";

declare const setTimeZone: (tz: string) => void;

const ZONES = ["UTC", "Africa/Casablanca", "Africa/Cairo", "Europe/Paris", "America/New_York", "America/Santiago", "Asia/Beirut", "Australia/Adelaide", "Pacific/Auckland", "Pacific/Honolulu"];

beforeEach(() => setTimeZone("Europe/Paris"));
afterEach(() => setActiveLocale("en"));

const split = (id: string) => findSplit(id)!;
/** Local time. Months from 1. */
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
const none = new Set<string>();
const statuses = (...args: Parameters<typeof planWeek>): PlanDayStatus[] => planWeek(...args).map((d) => d.status);
const strength = (when: Date, id = String(when.getTime())) => sampleSession({ id, completedAt: when.toISOString() });

describe("split templates", () => {
  // Monday to Sunday, as in the web app.
  const WEEKS: Record<string, string[]> = {
    "full-body": ["Full Body A", "Rest", "Full Body B", "Rest", "Full Body C", "Rest", "Rest"],
    "upper-lower": ["Upper A · Heavy", "Lower A · Heavy", "Rest", "Upper B · Volume", "Lower B · Volume", "Rest", "Rest"],
    ppl: ["Push A", "Pull A", "Legs A", "Push B", "Pull B", "Legs B", "Rest"],
    "ppl-ul": ["Push", "Pull", "Legs", "Rest", "Upper", "Lower", "Rest"],
    arnold: ["Chest & Back", "Shoulders & Arms", "Legs", "Chest & Back", "Shoulders & Arms", "Legs", "Rest"],
    "body-part": ["Chest", "Back", "Legs", "Shoulders", "Arms", "Rest", "Rest"],
  };

  it("has the web app's six splits", () => expect(SPLITS.map((s) => s.id)).toEqual(Object.keys(WEEKS)));

  it.each(Object.entries(WEEKS))("%s: the right workout or rest on every weekday", (id, names) => {
    const s = split(id);
    expect(planWeek(s, undefined, at(2026, 12, 22), none).map((d) => d.day?.name ?? "Rest")).toEqual(names);
    expect(names.filter((n) => n !== "Rest")).toHaveLength(s.daysPerWeek);
    // Every day is used, trains known muscles, and fits the workout builder.
    expect(new Set(s.week.filter((i) => i !== null)).size).toBe(s.days.length);
    for (const d of s.days) {
      expect(d.muscles.length).toBeGreaterThan(0);
      for (const m of d.muscles) expect(MUSCLES.map((x) => x.key)).toContain(m);
      expect(GOALS.map((g) => g.key)).toContain(d.goal);
      expect(d.exercises).toBeGreaterThanOrEqual(3);
      expect(d.exercises).toBeLessThanOrEqual(12);
    }
  });

  it.each(["en", "fr", "ar"] as const)("is translated in full: %s", (locale) => {
    const texts = DICTS[locale].splits as unknown as Record<string, { days: Record<string, string> }>;
    setActiveLocale(locale);
    for (const s of SPLITS) {
      expect(Object.keys(texts[s.id].days)).toHaveLength(s.days.length);
      for (const text of [s.name, s.frequency, s.level, s.best, ...s.days.map((d) => d.name)]) expect(text).not.toMatch(/^splits\./);
    }
  });
});

describe("weekly schedule", () => {
  const ul = split("upper-lower"); // Mon, Tue, Thu, Fri

  it("puts the plan on this week's dates and follows what was done", () => {
    const trained = trainedDays([strength(at(2026, 12, 21, 19)), strength(at(2026, 12, 22, 7))]);
    const week = planWeek(ul, "2026-12-01", at(2026, 12, 24), trained);
    expect(week.map((d) => d.id)).toEqual(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
    expect(week.map((d) => d.status)).toEqual(["done", "done", "rest", "today", "upcoming", "rest", "rest"]);
    expect(week.filter((d) => d.isToday).map((d) => d.weekday)).toEqual([3]);
    expect(weekProgress(week)).toEqual({ done: 2, total: 4 });
  });

  it("marks a missed day without moving the ones after it", () => {
    const week = planWeek(ul, "2026-12-01", at(2026, 12, 24), none);
    expect(week.map((d) => d.status)).toEqual(["missed", "missed", "rest", "today", "upcoming", "rest", "rest"]);
    expect(todayPlan(ul, at(2026, 12, 24), none).day!.name).toBe("Upper B · Volume");
  });

  it("starting midweek: earlier days aren't missed and don't count", () => {
    const wednesday = at(2026, 12, 23);
    const week = planWeek(ul, "2026-12-23", wednesday, trainedDays([strength(at(2026, 12, 21))]));
    expect(week.map((d) => d.status)).toEqual(["before", "before", "rest", "upcoming", "upcoming", "rest", "rest"]);
    expect(weekProgress(week)).toEqual({ done: 0, total: 2 });
    // The next week is a full one.
    expect(statuses(ul, "2026-12-23", at(2026, 12, 28), none)).toEqual(["today", "upcoming", "rest", "upcoming", "upcoming", "rest", "rest"]);
  });

  it("starting on a Sunday leaves nothing to do until Monday", () => {
    const sunday = at(2026, 12, 27, 23, 59);
    expect(weekProgress(planWeek(ul, "2026-12-27", sunday, none))).toEqual({ done: 0, total: 0 });
    expect(todayPlan(ul, sunday, none)).toMatchObject({ day: null, next: { weekday: 0, day: ul.days[0] } });
  });

  it("changes week between Sunday 23:59 and Monday 00:00, across months and years", () => {
    expect(planWeek(ul, undefined, at(2027, 1, 3, 23, 59), none).map((d) => d.id)[0]).toBe("2026-12-28");
    expect(planWeek(ul, undefined, at(2027, 1, 4, 0, 0), none).map((d) => d.id)[0]).toBe("2027-01-04");
    expect(planWeek(ul, undefined, at(2028, 2, 29), none).map((d) => d.id)).toEqual(["2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02", "2028-03-03", "2028-03-04", "2028-03-05"]);
  });

  it("numbers the weeks from the one the plan started in", () => {
    expect(planWeekNumber("2026-12-23", at(2026, 12, 27, 23, 59))).toBe(1);
    expect(planWeekNumber("2026-12-23", at(2026, 12, 28, 0, 0))).toBe(2);
    expect(planWeekNumber("2026-12-23", at(2027, 1, 4))).toBe(3);
    expect(planWeekNumber(undefined, at(2027, 1, 4))).toBeNull();
  });

  it("treats a start date in the future as today (flying west, a corrected clock)", () => {
    expect(statuses(ul, "2026-12-23", at(2026, 12, 22), none)).toEqual(["before", "today", "rest", "upcoming", "upcoming", "rest", "rest"]);
    expect(planWeekNumber("2027-03-01", at(2026, 12, 22))).toBe(1);
  });

  it("gives the same schedule at any time of the day", () => {
    const hours = [0, 1, 6, 12, 18, 23].map((h) => JSON.stringify(planWeek(ul, "2026-12-16", at(2026, 12, 22, h, 30), none)));
    expect(new Set(hours).size).toBe(1);
  });
});

describe("today", () => {
  const ul = split("upper-lower");

  it("is the workout of the weekday, or rest with the next workout", () => {
    expect(todayPlan(ul, at(2026, 12, 22), none)).toMatchObject({ day: { name: "Lower A · Heavy" }, done: false, next: { weekday: 3 } });
    expect(todayPlan(ul, at(2026, 12, 23), none)).toMatchObject({ day: null, done: false, next: { weekday: 3, day: { name: "Upper B · Volume" } } });
    // Friday: the next workout is on Monday.
    expect(todayPlan(ul, at(2026, 12, 25), none)).toMatchObject({ next: { weekday: 0, day: { name: "Upper A · Heavy" } } });
  });

  it("is done once a strength workout is logged today, on a rest day too", () => {
    const today = trainedDays([strength(at(2026, 12, 23, 6))]);
    expect(todayPlan(ul, at(2026, 12, 23), today)).toMatchObject({ day: null, done: true });
    expect(planWeek(ul, "2026-12-21", at(2026, 12, 23), today)[2].status).toBe("done");
    // Extra work on a rest day doesn't stand in for a scheduled workout.
    expect(weekProgress(planWeek(ul, "2026-12-21", at(2026, 12, 23), today))).toEqual({ done: 0, total: 4 });
  });
});

describe("matching logged workouts", () => {
  const ul = split("upper-lower");

  it("counts a day once, however many workouts it has, and ignores cardio", () => {
    const sessions = [
      strength(at(2026, 12, 22, 7), "a"),
      strength(at(2026, 12, 22, 19), "b"),
      sampleSession({ id: "c", kind: "cardio", completedAt: at(2026, 12, 21).toISOString() }),
    ];
    const trained = trainedDays(sessions);
    expect([...trained]).toEqual(["2026-12-22"]);
    expect(weekProgress(planWeek(ul, "2026-12-21", at(2026, 12, 24), trained))).toEqual({ done: 1, total: 4 });
  });

  it.each([
    // Stored in UTC, on another date than the local one.
    ["America/New_York", "2026-12-23T02:30:00.000Z", "2026-12-22"],
    ["Pacific/Auckland", "2026-12-21T12:30:00.000Z", "2026-12-22"],
    ["Europe/Paris", "2026-12-21T23:30:00.000Z", "2026-12-22"],
  ])("uses the local date in %s", (tz, completedAt, day) => {
    setTimeZone(tz);
    const trained = trainedDays([sampleSession({ completedAt })]);
    expect([...trained]).toEqual([day]);
    expect(planWeek(ul, "2026-12-21", at(2026, 12, 22, 23), trained).map((d) => d.status).slice(0, 2)).toEqual(["missed", "done"]);
  });
});

describe("time zones and daylight saving", () => {
  it.each(ZONES)("%s: every day of two years has one place in the schedule", (tz) => {
    setTimeZone(tz);
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(tz);
    const ppl = split("ppl");
    let previous = "";
    for (let i = 0; i < 730; i++) {
      const midnight = new Date(2026, 0, 1 + i);
      for (const moment of [midnight, new Date(2026, 0, 1 + i, 23, 59, 59)]) {
        const week = planWeek(ppl, "2026-01-01", moment, none);
        const id = dayId(moment);
        const today = week.filter((d) => d.isToday);
        if (today.length !== 1 || today[0].id !== id || new Set(week.map((d) => d.id)).size !== 7) throw new Error(`${tz} ${moment.toISOString()}`);
        // 1 January 2026 was a Thursday.
        if (today[0].weekday !== (i + 3) % 7 || planWeekNumber("2026-01-01", moment) !== Math.floor((i + 3) / 7) + 1) throw new Error(`${tz} week of ${id}`);
        if (todayPlan(ppl, moment, none).day !== today[0].day) throw new Error(`${tz} today ${id}`);
      }
      const id = dayId(midnight);
      if (id <= previous || dayId(parseDayId(id)!) !== id || dayId(addDays(midnight, 1)) !== dayId(new Date(2026, 0, 2 + i))) throw new Error(`${tz} day ${id}`);
      previous = id;
    }
  });

  it("covers clocks that skip midnight and 25-hour days", () => {
    setTimeZone("Africa/Cairo"); // Friday 24 April 2026 starts at 01:00
    expect(new Date(2026, 3, 24).getHours()).toBe(1);
    expect(planWeek(split("ppl"), "2026-04-20", new Date(2026, 3, 24), none).map((d) => d.date.getDate())).toEqual([20, 21, 22, 23, 24, 25, 26]);
    setTimeZone("Europe/Paris"); // Sunday 25 October 2026 has 25 hours
    const lateSunday = new Date(new Date(2026, 9, 25).getTime() + 24.5 * 3_600_000);
    expect(planWeek(split("ppl"), "2026-10-19", lateSunday, none)[6]).toMatchObject({ id: "2026-10-25", isToday: true });
  });

  it("keeps the schedule on the calendar when the phone changes time zone", () => {
    setTimeZone("Asia/Tokyo");
    const now = new Date("2026-12-22T02:00:00.000Z");
    const day = () => planWeek(split("upper-lower"), "2026-12-15", now, none).find((d) => d.isToday)!;
    expect(day()).toMatchObject({ id: "2026-12-22", day: { name: "Lower A · Heavy" } });
    setTimeZone("America/Los_Angeles"); // still Monday there
    expect(day()).toMatchObject({ id: "2026-12-21", day: { name: "Upper A · Heavy" } });
  });
});

describe("plan in the shared profile", () => {
  it("keeps a known plan with a real start date, and drops the rest", () => {
    expect(sanitizeProfile({ plan: "ppl", planSince: "2026-12-22", onboarded: true })).toEqual({ plan: "ppl", planSince: "2026-12-22", onboarded: true });
    expect(sanitizeProfile({ plan: "ppl", planSince: "2026-02-30" })).toEqual({ plan: "ppl" });
    expect(sanitizeProfile({ plan: "ppl", planSince: 5, onboarded: "yes" })).toEqual({ plan: "ppl" });
    expect(sanitizeProfile({ plan: "nope", planSince: "2026-12-22" })).toEqual({});
    expect(sanitizeProfile({ planSince: "2026-12-22", age: 30 })).toEqual({ age: 30 });
  });
});
