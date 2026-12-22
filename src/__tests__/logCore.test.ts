/** @jest-environment ./src/test/tzEnvironment.js */
// The numbers of the Log tab: calendar, streak, weekly totals, records, and the queries behind them.
import { dayId, startOfWeek } from "@/core/dates";
import { GRID_WEEKS, gridStart, logStats, trainingGrid, weekStreak } from "@/core/log";
import { bestLifts, bests, e1rm } from "@/core/progress";
import type { LoggedSession, SessionHead } from "@/core/types";
import { wholeWeight } from "@/core/workoutSession";
import { freshRepos, sampleSession } from "@/test/helpers";

declare const setTimeZone: (tz: string) => void;
setTimeZone("Europe/Paris"); // for the dates below, made before any test runs
beforeEach(() => setTimeZone("Europe/Paris"));

/** Local time, December 2026 unless given. The 22nd is a Tuesday, its week starts on the 21st. */
const at = (day: number, hour = 10, minute = 0, month = 12) => new Date(2026, month - 1, day, hour, minute);
const TODAY = at(22, 0);
const NOW = at(22, 20).getTime();

let n = 0;
const strength = (when: Date, over: Partial<LoggedSession> = {}) => sampleSession({ id: `s${n++}`, completedAt: when.toISOString(), volumeKg: 1000, durationMin: 50, ...over });
const cardio = (when: Date, durationMin = 40, zoneMinutes = [5, 19, 0, 0, 16]) =>
  sampleSession({ id: `c${n++}`, kind: "cardio", title: "4×4", completedAt: when.toISOString(), durationMin, volumeKg: 0, exercises: [], goal: undefined, cardio: { sessionId: "norwegian-4x4", modality: "Rower", zoneMinutes } });

describe("weekly totals", () => {
  it("counts strength and cardio sessions since Monday, each once", () => {
    const s = [strength(at(22, 8)), cardio(at(22, 9)), strength(at(21, 0, 0)), cardio(at(20, 23, 59)), strength(at(20, 12))];
    expect(logStats(s, NOW)).toMatchObject({ sessions: 3, cardioMin: 40 });
  });

  it("starts a new week on Monday at local midnight", () => {
    const sunday = strength(at(27, 23, 59));
    const monday = cardio(at(28, 0, 0), 20);
    expect(logStats([sunday, monday], at(27, 23, 59).getTime()).sessions).toBe(2);
    expect(logStats([sunday, monday], at(28, 0, 1).getTime())).toMatchObject({ sessions: 1, cardioMin: 20 });
  });

  it("follows the local date, not the UTC one", () => {
    // Monday 00:30 in Paris is still Sunday in UTC, and in New York.
    const s = [strength(new Date("2026-12-20T23:30:00.000Z"))];
    expect(logStats(s, Date.parse("2026-12-22T12:00:00.000Z")).sessions).toBe(1);
    setTimeZone("America/New_York");
    expect(logStats(s, Date.parse("2026-12-22T12:00:00.000Z")).sessions).toBe(0);
  });

  it("adds up the volume of the last 7 days, as on the web, whatever the weekday", () => {
    const s = [strength(at(22, 8), { volumeKg: 1500 }), strength(at(16, 8), { volumeKg: 700 }), strength(at(15, 20, 1), { volumeKg: 30 }), strength(at(15, 19, 59), { volumeKg: 9999 }), cardio(at(21))];
    expect(logStats(s, NOW).volumeKg).toBe(2230);
  });

  it("counts minutes in zones 4 and 5 double, and zone 1 not at all, towards the WHO target", () => {
    expect(logStats([cardio(at(21)), strength(at(21))], NOW)).toMatchObject({ cardioMin: 40, moderate: 19 + 2 * 16 });
  });

  it("treats missing and damaged amounts as nothing", () => {
    const s = [strength(at(22), { volumeKg: NaN }), strength(at(22), { volumeKg: undefined as unknown as number }), strength(at(22), { volumeKg: -50 }), strength(at(22), { volumeKg: 200 }), cardio(at(22), NaN), { ...cardio(at(22), 12), cardio: undefined }];
    expect(logStats(s, NOW)).toEqual({ sessions: 6, volumeKg: 200, cardioMin: 12, moderate: 51 });
    expect(logStats([], NOW)).toEqual({ sessions: 0, volumeKg: 0, cardioMin: 0, moderate: 0 });
  });

  it("converts totals to pounds in one rounding", () => {
    expect(wholeWeight(1480, "kg")).toBe(1480);
    expect(wholeWeight(1480, "lb")).toBe(Math.round(1480 * 2.20462));
    // 4.74 kg is 10.4499 lb: rounding to 10.4 or 10.5 first would be able to change the result.
    expect(wholeWeight(4.74, "lb")).toBe(10);
  });
});

describe("streak", () => {
  const weeks = (...days: Date[]) => weekStreak(days.map((d) => d.toISOString()), TODAY);

  it("counts consecutive weeks with any session, up to this week", () => {
    expect(weeks()).toBe(0);
    expect(weeks(at(22))).toBe(1);
    expect(weeks(at(22), at(21), at(20), at(7), at(30, 10, 0, 11))).toBe(4);
    expect(weeks(at(22), at(6))).toBe(1);
  });

  it("isn't lost before the first session of the week, but ends after a week without one", () => {
    expect(weeks(at(20), at(13))).toBe(2);
    expect(weeks(at(13), at(6))).toBe(0);
  });

  it.each(["Europe/Paris", "America/New_York", "Australia/Adelaide", "Africa/Cairo", "America/Santiago"])("survives clock changes in %s", (tz) => {
    setTimeZone(tz);
    const today = new Date(2026, 11, 22);
    const everyWeek = Array.from({ length: 60 }, (_, i) => new Date(2026, 11, 21 - i * 7, 0, 30).toISOString());
    expect(weekStreak(everyWeek, today)).toBe(60);
  });
});

describe("training calendar", () => {
  it("is 13 weeks of Monday to Sunday, oldest first, ending with this week", () => {
    const weeks = trainingGrid([], TODAY);
    expect(weeks).toHaveLength(GRID_WEEKS);
    expect(weeks.every((w) => w.length === 7 && w[0].date.getDay() === 1)).toBe(true);
    const ids = weeks.flat().map((d) => d.id);
    expect(ids[0]).toBe("2026-09-28");
    expect(ids.at(-1)).toBe("2026-12-27");
    expect(ids).toEqual([...new Set(ids)].sort());
    expect(weeks.flat().filter((d) => d.isToday).map((d) => d.id)).toEqual(["2026-12-22"]);
    expect(weeks.flat().filter((d) => d.future)).toHaveLength(5);
  });

  it("tells strength, cardio, both and empty days apart", () => {
    const s = [cardio(at(21, 18)), strength(at(21, 7)), strength(at(19)), strength(at(19, 12)), cardio(at(18))];
    const days = new Map(trainingGrid(s, TODAY).flat().map((d) => [d.id, d]));
    expect([18, 19, 20, 21, 22].map((d) => days.get(`2026-12-${d}`)!.kind)).toEqual(["cardio", "strength", null, "both", null]);
    // In the order they were done.
    expect(days.get("2026-12-21")!.sessions.map((x) => x.kind)).toEqual(["strength", "cardio"]);
  });

  it("leaves out sessions before its first Monday", () => {
    const first = gridStart(TODAY);
    const s = [strength(new Date(first.getTime() - 60_000)), strength(first)];
    const trained = trainingGrid(s, TODAY).flat().filter((d) => d.kind);
    expect(trained.map((d) => d.id)).toEqual([dayId(first)]);
  });

  it.each(["Europe/Paris", "America/New_York", "Australia/Adelaide", "Asia/Tokyo"])("puts late and early sessions on their local day in %s", (tz) => {
    setTimeZone(tz);
    const today = new Date(2026, 10, 10);
    const s = [strength(new Date(2026, 9, 25, 23, 59)), cardio(new Date(2026, 9, 26, 0, 0))];
    const trained = trainingGrid(s, today).flat().filter((d) => d.kind);
    expect(trained.map((d) => [d.id, d.kind])).toEqual([["2026-10-25", "strength"], ["2026-10-26", "cardio"]]);
    expect(trainingGrid([], today).flat()).toHaveLength(91);
  });

  it("crosses into a new year", () => {
    const today = new Date(2027, 0, 1);
    const weeks = trainingGrid([strength(new Date(2026, 11, 31, 12))], today);
    expect(weeks.at(-1)!.map((d) => d.id)).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(weeks.at(-1)![3].kind).toBe("strength");
    expect(startOfWeek(today)).toEqual(weeks.at(-1)![0].date);
  });
});

describe("history queries", () => {
  it("loads heads without exercises, since a date, newest first", async () => {
    const { repos } = await freshRepos();
    const s = [strength(at(10)), cardio(at(12)), strength(at(14))];
    for (const x of s) await repos.sessions.save(x);
    const heads = await repos.sessions.heads(at(12).toISOString());
    expect(heads.map((h) => h.id)).toEqual([s[2].id, s[1].id]);
    expect(heads[0]).not.toHaveProperty("exercises");
    expect(heads[1].cardio).toEqual(s[1].cardio);
    expect(await repos.sessions.completionTimes()).toEqual([s[2], s[1], s[0]].map((x) => x.completedAt));
  });

  it("pages through sessions that finished at the same moment without skipping or repeating any", async () => {
    const { repos } = await freshRepos();
    const same = Array.from({ length: 5 }, () => strength(at(10)));
    const all = [strength(at(11)), ...same, cardio(at(9))];
    for (const x of all) await repos.sessions.save(x);
    const seen: string[] = [];
    let last: LoggedSession | undefined;
    for (;;) {
      const page: LoggedSession[] = await repos.sessions.list({ limit: 2, before: last?.completedAt, beforeId: last?.id });
      if (!page.length) break;
      seen.push(...page.map((x) => x.id));
      last = page.at(-1);
    }
    expect(seen).toHaveLength(7);
    expect(new Set(seen)).toEqual(new Set(all.map((x) => x.id)));
    expect([seen[0], seen[6]]).toEqual([all[0].id, all[6].id]);
  });

  it("keeps the history readable when the cardio details of an entry are damaged", async () => {
    const { db, repos } = await freshRepos();
    const [a, b, c] = [cardio(at(10)), cardio(at(11)), cardio(at(12))];
    for (const x of [a, b, c]) await repos.sessions.save(x);
    await db.runAsync("UPDATE sessions SET cardio_json = ? WHERE id = ?", ["{oops", a.id]);
    await db.runAsync("UPDATE sessions SET cardio_json = ? WHERE id = ?", ['{"sessionId":"zone2","modality":"Bike","zoneMinutes":[null,30]}', b.id]);
    const list = await repos.sessions.list();
    expect(list.map((x) => x.cardio?.zoneMinutes)).toEqual([c.cardio!.zoneMinutes, [0, 30, 0, 0, 0], undefined]);
    expect(logStats(await repos.sessions.heads(at(1).toISOString()), at(12, 12).getTime())).toMatchObject({ sessions: 3, cardioMin: 120, moderate: 30 + 51 });
  });

  it("ignores deleted sessions everywhere", async () => {
    const { repos } = await freshRepos();
    const [a, b] = [strength(at(10)), cardio(at(11))];
    await repos.sessions.save(a);
    await repos.sessions.save(b);
    await repos.sessions.remove(a.id);
    expect((await repos.sessions.heads("2026-01-01")).map((h) => h.id)).toEqual([b.id]);
    expect(await repos.sessions.completionTimes()).toEqual([b.completedAt]);
    expect(await repos.sessions.topLifts()).toEqual([]);
  });
});

describe("personal records", () => {
  const lift = (when: Date, id: string, ...sets: [number, number][]) => strength(when, { exercises: [{ id, name: id, sets: sets.map(([weightKg, reps]) => ({ weightKg, reps })) }] });

  it("keeps the best estimated one-rep max, with the weight and reps behind it", async () => {
    const { repos } = await freshRepos();
    await repos.sessions.save(lift(at(1), "Bench", [80, 5], [90, 1]));
    await repos.sessions.save(lift(at(8), "Bench", [85, 5], [60, 20]));
    await repos.sessions.save(lift(at(9), "Push_Up", [0, 30]));
    const best = bestLifts(await repos.sessions.topLifts());
    expect([...best.keys()]).toEqual(["Bench"]);
    expect(best.get("Bench")).toEqual({ id: "Bench", name: "Bench", weightKg: 85, reps: 5, date: at(8).toISOString(), e1rm: e1rm(85, 5) });
  });

  it("gives exactly what the web's calculation over the whole history gives", async () => {
    const { repos } = await freshRepos();
    // Repeatable pseudo-random history with many equal lifts.
    let seed = 7;
    const rnd = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
    const all: LoggedSession[] = Array.from({ length: 120 }, (_, i) =>
      strength(new Date(2026, 0, 1 + rnd(200), 10), {
        id: `r${i}`,
        exercises: Array.from({ length: 1 + rnd(4) }, () => ({ id: `ex${rnd(6)}`, name: `Exercise ${i}`, sets: Array.from({ length: rnd(5) }, () => ({ weightKg: rnd(8) * 10, reps: rnd(16) })) })),
      })
    );
    for (const s of all) await repos.sessions.save(s);
    const list = await repos.sessions.list({ limit: 1000 });
    expect(list).toHaveLength(120);
    const fromSql = bestLifts(await repos.sessions.topLifts());
    expect(fromSql.size).toBe(6);
    expect(Object.fromEntries(fromSql)).toEqual(Object.fromEntries(bests(list)));
  });

  it("handles a history without any lifts", async () => {
    const { repos } = await freshRepos();
    expect(await repos.sessions.topLifts()).toEqual([]);
    await repos.sessions.save(cardio(at(3)));
    expect(bestLifts(await repos.sessions.topLifts()).size).toBe(0);
  });
});

it("stays quick with years of history", async () => {
  const { db, repos } = await freshRepos();
  await db.execAsync(`
    WITH RECURSIVE i(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM i WHERE n < 1999)
    INSERT INTO sessions (id, kind, title, completed_at, duration_min, volume_kg, updated_at)
      SELECT 'h' || n, 'strength', 'Push', strftime('%Y-%m-%dT%H:%M:%fZ', '2026-12-22', '-' || n || ' days'), 45, 1000, '2026-12-22' FROM i;
    INSERT INTO session_exercises (session_id, position, exercise_id, name)
      SELECT s.id, p.value, 'ex' || p.value, 'Exercise' FROM sessions s, json_each('[0,1,2,3,4]') p;
    INSERT INTO session_sets (session_id, exercise_position, position, reps, weight_kg)
      SELECT e.session_id, e.position, p.value, 5 + p.value, 60 + length(e.session_id) FROM session_exercises e, json_each('[0,1,2,3]') p;`);
  const start = performance.now();
  const heads: SessionHead[] = await repos.sessions.heads(gridStart(TODAY).toISOString());
  const times = await repos.sessions.completionTimes();
  const lifts = await repos.sessions.topLifts();
  const took = performance.now() - start;
  expect([heads.length, times.length, lifts.length]).toEqual([86, 2000, 20]);
  expect(weekStreak(times, TODAY)).toBeGreaterThan(280);
  expect(took).toBeLessThan(2000);
});
