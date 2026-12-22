// Cardio calculations and the timestamp-based session clock.
import { CARDIO_SESSIONS, ZONES, estimateHrMax, groupPhases, resolveHrMax, totalSeconds, zoneRange } from "@/core/cardio";
import * as R from "@/core/cardioRun";
import { cardioKcal, machineSetting, targetVo2, vo2maxOf, zoneReserveFraction, type Machine } from "@/core/machines";
import { weekStats } from "@/core/progress";
import { LIMITS, machineProfile, sanitizeProfile, weeklyCardioTarget } from "@/core/settings";
import { DICTS, setActiveLocale } from "@/i18n";
import { sampleSession } from "@/test/helpers";

beforeEach(() => setActiveLocale("en"));

const T0 = Date.parse("2026-12-20T10:00:00.000Z");
const s = 1000;
const min = 60 * s;
const run = (sessionId = "norwegian-4x4", over: Partial<R.ActiveCardio> = {}) => ({
  ...R.createRun({ id: "run-1", sessionId, machine: "bike", profile: { hrMax: 187, weightKg: 70 }, hasHr: true }),
  ...over,
});
const ranges = (hrMax: number, rest?: number) => ZONES.map((z) => zoneRange(z, hrMax, rest));

describe("heart rate", () => {
  it("estimates the maximum with Tanaka (208 − 0.7 × age) and prefers a measured one", () => {
    expect([20, 30, 45, 60].map(estimateHrMax)).toEqual([194, 187, 177, 166]);
    expect(resolveHrMax({ age: 30 })).toBe(187);
    expect(resolveHrMax({ age: 30, maxHr: 195 })).toBe(195);
    expect(resolveHrMax({ maxHr: 195 })).toBe(195);
  });

  it("has no maximum without a usable age or measurement", () => {
    for (const p of [{}, { age: 9 }, { age: 101 }, { age: NaN }, { maxHr: 90 }]) expect(resolveHrMax(p)).toBeNull();
  });

  it("splits 50–100% of the maximum into five touching zones", () => {
    expect(ranges(200)).toEqual([[100, 120], [120, 140], [140, 160], [160, 180], [180, 200]]);
  });

  it("uses heart-rate reserve (Karvonen) with a resting rate", () => {
    expect(ranges(190, 60)).toEqual([[125, 138], [138, 151], [151, 164], [164, 177], [177, 190]]);
  });

  it("ignores a resting rate that can't be right", () => {
    for (const rest of [0, 30, 200, 250]) expect(ranges(200, rest)).toEqual(ranges(200));
  });
});

describe("shared profile", () => {
  it("drops invalid values and keeps valid ones", () => {
    expect(sanitizeProfile({ age: 30, restingHr: 20, maxHr: 400, vo2max: "50", weightKg: NaN, machine: "rocket", fitness: "trained", goal: "lose", junk: 1 })).toEqual({ age: 30, fitness: "trained", goal: "lose" });
    for (const bad of [null, undefined, "x", 3, []]) expect(sanitizeProfile(bad)).toEqual({});
    expect(sanitizeProfile({ cardioMinutes: { zone2: 60, recovery: -5, tempo: "x" } })).toEqual({ cardioMinutes: { zone2: 60 } });
  });

  it("accepts both ends of every range", () => {
    for (const [key, [lo, hi]] of Object.entries(LIMITS)) {
      expect(sanitizeProfile({ [key]: lo })).toEqual({ [key]: lo });
      expect(sanitizeProfile({ [key]: hi })).toEqual({ [key]: hi });
      expect(sanitizeProfile({ [key]: lo - 1 })).toEqual({});
      expect(sanitizeProfile({ [key]: hi + 1 })).toEqual({});
    }
  });

  it("falls back to age 30 and a walk for machine settings, and says so", () => {
    expect(machineProfile({})).toMatchObject({ profile: { hrMax: 187 }, machine: "walk", estimated: true });
    expect(machineProfile({ age: 50, machine: "row" })).toMatchObject({ profile: { hrMax: 173 }, machine: "row", estimated: false });
  });

  it("takes the weekly target from the goal unless the user set one", () => {
    expect([{}, { goal: "lose" }, { goal: "endurance" }, { goal: "lose", cardioTarget: 90 }].map((p) => weeklyCardioTarget(p as never))).toEqual([150, 250, 300, 90]);
  });
});

describe("protocols", () => {
  // [id, total minutes, work intervals, work seconds, rest seconds, work zone]
  it.each([
    ["zone2", 45, 1, 35 * 60, null, 2],
    ["norwegian-4x4", 40, 4, 240, 180, 5],
    ["threshold", 52, 3, 600, 120, 4],
    ["tempo", 40, 1, 1200, null, 3],
    ["sprint", 27, 4, 30, 240, 5],
    ["20-10", 15 + (8 * 20 + 7 * 10) / 60, 8, 20, 10, 5],
    ["recovery", 20, 1, 1200, null, 1],
  ] as const)("%s", (id, minutes, intervals, work, rest, zone) => {
    const phases = R.findSession(id)!.build();
    const kinds = R.phaseKinds(phases);
    const of = (k: R.PhaseKind) => phases.filter((_, i) => kinds[i] === k);
    expect(totalSeconds(phases)).toBeCloseTo(minutes * 60, 5);
    expect(of("work").map((p) => [p.seconds, p.zone])).toEqual(Array(intervals).fill([work, zone]));
    expect(of("rest").map((p) => p.seconds)).toEqual(rest ? Array(intervals - 1).fill(rest) : []);
    expect(R.mainPhase(phases).seconds).toBe(work);
    if (id !== "recovery") expect([kinds[0], kinds.at(-1)]).toEqual(["warmup", "cooldown"]);
  });

  it("covers all seven, and adjustable ones keep the chosen length", () => {
    expect(CARDIO_SESSIONS).toHaveLength(7);
    for (const c of CARDIO_SESSIONS) for (const m of c.adjustable?.options ?? []) expect(totalSeconds(c.build(m))).toBe(m * 60);
  });

  it("groups repeated blocks in every language", () => {
    for (const l of ["en", "fr", "ar"] as const) {
      setActiveLocale(l);
      expect(groupPhases(R.findSession("20-10")!.build()).map((b) => b.count)).toEqual([1, 8, 7, 1]);
    }
  });
});

describe("machines", () => {
  const p = { hrMax: 190, restingHr: 60, vo2max: 45, weightKg: 70 };
  const num = (m: Machine, z: 1 | 2 | 3 | 4 | 5, i = 0) => parseFloat(machineSetting(m, z, p)!.values[i].value);

  it("solves the ACSM equations: the settings cost the target oxygen", () => {
    for (const z of [1, 2, 3, 4, 5] as const) {
      const vo2 = targetVo2(z, p);
      expect(vo2).toBeCloseTo(3.5 + (0.45 + z * 0.1) * 41.5, 5);
      // Cycling: 7 + 1.8 × W × 6.12 / kg, to the nearest 5 W.
      expect(Math.abs(7 + (1.8 * num("bike", z) * 6.12) / 70 - vo2)).toBeLessThan(0.4);
      const S = (num("run", z) * 1000) / 60;
      const G = num("run", z, 1) / 100;
      const cost = S > 105 ? 3.5 + 0.2 * S + 0.9 * S * G : 3.5 + 0.1 * S + 1.8 * S * G;
      expect(Math.abs(cost - vo2)).toBeLessThan(0.8);
    }
  });

  it("gives stroke rate and damper for the rower, watts per kilo without a weight, nothing for an elliptical", () => {
    expect(machineSetting("row", 2, p)!.values.map((v) => v.value)).toEqual(["18–22 spm", "3–5"]);
    expect(machineSetting("bike", 2, { hrMax: 190 })!.values[0].value).toMatch(/W\/kg$/);
    expect(machineSetting("elliptical", 2, p)).toBeNull();
  });

  it("gives effort cues for all-out blocks", () => {
    expect(machineSetting("run", 5, p, { allOut: "sprint" })!.note).toMatch(/risky/);
    expect(machineSetting("bike", 5, p, { allOut: "supramax" })!.values[0].value).toMatch(/^~\d+ W$/);
  });

  it("ignores impossible inputs instead of returning nonsense", () => {
    expect(vo2maxOf({ hrMax: 190, vo2max: 5 })).toBe(38);
    expect(zoneReserveFraction(1, { hrMax: 101 })).toBe(0.15);
    for (const m of ["walk", "run", "bike", "row"] as const) for (const z of [1, 5] as const) expect(JSON.stringify(machineSetting(m, z, { hrMax: 101, vo2max: 15 }))).not.toMatch(/NaN|Infinity|-\d/);
  });

  it("estimates energy only with a body weight", () => {
    expect(cardioKcal([0, 30, 0, 0, 0], { hrMax: 190 })).toBeNull();
    expect(cardioKcal([0, 30, 0, 0, 0], p)).toBe(Math.round((targetVo2(2, p) * 70 * 30 * 5) / 1000));
  });
});

describe("session clock", () => {
  const at = (r: R.ActiveCardio, ms: number) => R.position(r, T0 + ms);

  it("waits for start, then follows the wall clock through every block", () => {
    expect(at(run(), 5 * min)).toMatchObject({ elapsedMs: 0, index: 0, phaseLeftMs: 10 * min, done: false });
    const r = R.start(run(), T0);
    expect(at(r, 10 * min - 1)).toMatchObject({ index: 0, phaseLeftMs: 1 });
    expect(at(r, 10 * min)).toMatchObject({ index: 1, phaseLeftMs: 4 * min });
    expect(at(r, 15 * min)).toMatchObject({ index: 2, phaseLeftMs: 2 * min });
    expect(at(r, 40 * min)).toMatchObject({ index: 8, phaseLeftMs: 0, done: true });
    expect(at(r, 400 * min)).toMatchObject({ elapsedMs: 40 * min, trainedMs: 40 * min });
    expect(R.start(r, T0 + min)).toBe(r);
  });

  it("stops while paused, however often it is paused", () => {
    let r = R.start(run(), T0);
    r = R.pause(r, T0 + 11 * min);
    expect(R.pause(r, T0 + 12 * min)).toBe(r);
    expect(at(r, 60 * min)).toMatchObject({ index: 1, elapsedMs: 11 * min });
    r = R.resume(r, T0 + 60 * min);
    expect(R.resume(r, T0 + 61 * min)).toBe(r);
    expect(at(r, 61 * min)).toMatchObject({ index: 1, elapsedMs: 12 * min, phaseLeftMs: 2 * min });
    r = R.resume(R.pause(r, T0 + 61 * min), T0 + 70 * min);
    expect(at(r, 73 * min)).toMatchObject({ index: 2, elapsedMs: 15 * min });
  });

  it("skips to exactly the next block, also while paused, and doesn't count the skipped time", () => {
    let r = R.skip(R.start(run(), T0), T0 + 1234);
    expect(at(r, 1234)).toMatchObject({ index: 1, phaseLeftMs: 4 * min, trainedMs: 1234 });
    r = R.skip(R.pause(r, T0 + 5000), T0 + 9000);
    expect(at(r, 9000)).toMatchObject({ index: 2, phaseLeftMs: 3 * min, trainedMs: 5000 });
    for (let i = 0; i < 20; i++) r = R.skip(r, T0 + 9000);
    expect(at(r, 9000)).toMatchObject({ done: true, trainedMs: 5000 });
    expect(R.skip(run(), T0).skippedMs.every((x) => x === 0)).toBe(true);
  });

  it("never runs backwards when the phone's clock is changed", () => {
    expect(at(R.start(run(), T0), -min)).toMatchObject({ elapsedMs: 0, index: 0 });
    const r = R.resume(R.pause(R.start(run(), T0), T0 + min), T0 - min);
    expect(r.pausedMs).toBe(0);
  });

  it("finishes early, can keep going, and reports what was done", () => {
    let r = R.end(R.start(run(), T0), T0 + 15 * min);
    expect(R.isOver(r, T0 + 99 * min)).toBe(true);
    expect(R.summary(r, T0 + 99 * min)).toMatchObject({ zoneMinutes: [0, 11, 0, 0, 4], minutes: 15, intervals: { done: 1, total: 4 }, completed: false, canSave: true });
    r = R.resume(r, T0 + 20 * min);
    expect(R.isOver(r, T0 + 20 * min)).toBe(false);
    expect(at(r, 21 * min).elapsedMs).toBe(16 * min);
    expect(R.summary(R.end(R.start(run(), T0), T0 + 29 * s), T0 + min).canSave).toBe(false);
  });

  it("is completed only when every work interval was done in full", () => {
    const full = R.start(run(), T0);
    expect(R.summary(full, T0 + 40 * min)).toMatchObject({ completed: true, intervals: { done: 4, total: 4 }, zoneMinutes: [5, 19, 0, 0, 16] });
    // Skipping the warm-up is fine; cutting an interval short is not.
    const noWarmup = R.skip(full, T0);
    expect(R.summary(noWarmup, T0 + 30 * min).completed).toBe(true);
    expect(R.summary(R.skip(noWarmup, T0 + min), T0 + 60 * min)).toMatchObject({ completed: false, intervals: { done: 3, total: 4 } });
  });

  it("dates a session that ran out while the app was closed to when it really ended", () => {
    const r = R.resume(R.pause(R.start(run(), T0), T0 + min), T0 + 3 * min);
    const log = R.toLoggedSession(r, T0 + 24 * 60 * min);
    expect(log.completedAt).toBe(new Date(T0 + 42 * min).toISOString());
    expect(log).toMatchObject({ id: "run-1", kind: "cardio", title: "Norwegian 4×4 · Bike", durationMin: 40, exercises: [] });
    expect(log.cardio).toMatchObject({
      sessionId: "norwegian-4x4", machine: "bike", modality: "Bike", status: "completed", durationSec: 2400, plannedSec: 2400,
      startedAt: new Date(T0).toISOString(), intervals: { done: 4, total: 4 }, targetZones: [1, 2, 5], targetHr: [168, 187],
    });
    expect(log.cardio!.settings![0].label).toBe("Power");
    expect(log.cardio!.kcal).toBeGreaterThan(300);
  });

  it("rejects damaged stored sessions", () => {
    const good = JSON.parse(JSON.stringify(R.start(run(), T0)));
    expect(R.isActiveCardio(good)).toBe(true);
    for (const bad of [null, {}, { ...good, sessionId: "gone" }, { ...good, skippedMs: [0] }, { ...good, startedAt: "x" }, { ...good, profile: null }, { ...good, machine: "?" }]) expect(R.isActiveCardio(bad)).toBe(false);
  });
});

it("adds up the week: vigorous minutes twice, strength by day", () => {
  const now = new Date(2026, 11, 16, 12).getTime(); // Wednesday
  const on = (d: number, over: object) => sampleSession({ id: String(d), completedAt: new Date(2026, 11, d, 9).toISOString(), ...over });
  const cardio = (zoneMinutes: number[]) => ({ kind: "cardio" as const, cardio: { sessionId: "zone2", modality: "Bike", zoneMinutes } });
  const list = [on(14, cardio([5, 30, 0, 0, 10])), on(13, cardio([0, 99, 0, 0, 0])), on(15, {}), on(15, {}), on(16, {})];
  expect(weekStats(list, now)).toEqual({ moderate: 50, strengthDays: 2 });
});

it("translates every new cardio string", () => {
  const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  const en = keys(DICTS.en.mobile.cardio);
  for (const l of ["fr", "ar"] as const) expect(keys(DICTS[l].mobile.cardio)).toEqual(en);
});
