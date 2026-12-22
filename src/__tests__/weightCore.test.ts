import { targets, type Profile } from "@/core/profile";
import type { WeightEntry } from "@/core/types";
import { dayNumber, inPeriod, inUnit, kgFrom, leftToTarget, paceVerdict, PERIODS, readWeight, sevenDayAverage, targetWeight, weeklyRate, weightChange, weightChart, weightRange } from "@/core/weight";
import { addDays, dayId } from "@/core/dates";

const TODAY = "2026-12-22";
const ago = (days: number) => dayId(addDays(new Date(2026, 11, 22), -days));
/** Entries given as [days ago, kg], sorted oldest first. */
const log = (...rows: [number, number][]): WeightEntry[] => rows.map(([d, kg]) => ({ date: ago(d), kg })).sort((a, b) => a.date.localeCompare(b.date));

describe("units", () => {
  it("brings back every pound entry unchanged to 0.1 lb", () => {
    for (let lb = 67; lb <= 661; lb += 0.1) {
      const typed = Math.round(lb * 10) / 10;
      expect([typed, Math.round(inUnit(kgFrom(typed, "lb"), "lb") * 10) / 10]).toEqual([typed, typed]);
    }
  });

  it("reads what people type, in both units", () => {
    expect(readWeight("81.4", "kg")).toBe(81.4);
    expect(readWeight("81,4", "kg")).toBe(81.4);
    expect(readWeight(" 80. ", "kg")).toBe(80);
    expect(readWeight("180", "lb")).toBe(81.65);
  });

  it("rejects what isn't a possible body weight", () => {
    for (const bad of ["", "0", "29", "301", "8", "-80", "8 0", "80.4.1", "abc", ".", "80kg", "1e2"]) expect([bad, readWeight(bad, "kg")]).toEqual([bad, null]);
    expect(weightRange("kg")).toEqual([30, 300]);
    expect(weightRange("lb")).toEqual([67, 661]);
    expect(readWeight("66", "lb")).toBeNull();
    expect(readWeight("67", "lb")).toBeGreaterThanOrEqual(30);
    expect(readWeight("661", "lb")).toBeLessThanOrEqual(300);
  });
});

// Jest can't switch time zones inside a run; `TZ=America/Los_Angeles npm test` checks another one.
it("counts calendar days across clock changes", () => {
  let d = new Date(2026, 0, 1);
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) expect(dayNumber(dayId(d)) - dayNumber("2026-01-01")).toBe(i);
});

describe("trend", () => {
  it("averages the seven days up to each entry", () => {
    expect(sevenDayAverage(log([10, 90], [7, 80], [4, 82], [1, 84], [0, 86]))).toEqual([
      { date: ago(10), kg: 90 },
      { date: ago(7), kg: 85 },
      { date: ago(4), kg: 84 }, // 90, 80, 82: ten days ago is six days before
      { date: ago(1), kg: 82 }, // seven days ago is still inside, ten isn't
      { date: ago(0), kg: 84 }, // 82, 84, 86
    ]);
    expect(sevenDayAverage([])).toEqual([]);
  });

  it("fits a weekly rate through the last four weeks", () => {
    expect(weeklyRate(log([21, 83], [14, 82.5], [7, 82], [0, 81.5]), TODAY)).toBeCloseTo(-0.5, 10);
    // Older entries don't count.
    expect(weeklyRate(log([60, 100], [21, 83], [14, 82.5], [7, 82], [0, 81.5]), TODAY)).toBeCloseTo(-0.5, 10);
  });

  it("gives no rate without enough entries or days", () => {
    expect(weeklyRate([], TODAY)).toBeNull();
    expect(weeklyRate(log([14, 82], [0, 81]), TODAY)).toBeNull();
    expect(weeklyRate(log([6, 82], [3, 81.5], [0, 81]), TODAY)).toBeNull();
    expect(weeklyRate(log([7, 82], [3, 81.5], [0, 81]), TODAY)).not.toBeNull();
    expect(weeklyRate(log([50, 82], [40, 81.5], [30, 81]), TODAY)).toBeNull();
  });

  it("works out the change over each period", () => {
    const all = log([400, 95], [200, 90], [60, 85], [20, 83], [0, 82]);
    const change = PERIODS.map((p) => weightChange(inPeriod(all, p, TODAY)));
    expect(change).toEqual([
      { kg: -1, since: ago(20) },
      { kg: -3, since: ago(60) },
      { kg: -8, since: ago(200) },
      { kg: -13, since: ago(400) },
    ]);
    expect(inPeriod(log([30, 80], [29, 81]), 30, TODAY)).toEqual(log([29, 81]));
    expect(weightChange(log([0, 82]))).toBeNull();
  });
});

describe("goal", () => {
  const lose: Profile = { goal: "lose", weightKg: 80, targetWeightKg: 75 };
  const gain: Profile = { goal: "muscle", weightKg: 80, targetWeightKg: 85 };

  it("compares the rate with the healthy pace", () => {
    expect(targets(lose).pace).toEqual([-0.8, -0.4]);
    expect([-0.9, -0.85, -0.6, -0.36, -0.3, 0.2].map((r) => paceVerdict(r, lose))).toEqual(["tooFastLoss", "onPace", "onPace", "onPace", "tooSlowLoss", "tooSlowLoss"]);
    expect([0.1, 0.2, 0.4, 0.5].map((r) => paceVerdict(r, gain))).toEqual(["tooSlowGain", "onPace", "onPace", "tooFastGain"]);
  });

  it("has no verdict without a rate, or a goal with a pace", () => {
    expect(paceVerdict(null, lose)).toBeNull();
    expect(paceVerdict(-0.5, { goal: "strength", weightKg: 80 })).toBeNull();
    expect(paceVerdict(-0.5, { goal: "lose" })).toBeNull();
  });

  it("counts down to the target and stays reached past it", () => {
    expect([80, 75.05, 75, 73].map((kg) => leftToTarget(kg, lose))).toEqual([5, 0, 0, 0]);
    expect([80, 85, 88].map((kg) => leftToTarget(kg, gain))).toEqual([5, 0, 0]);
    // A target from an earlier goal isn't shown under another one.
    expect(targetWeight({ ...lose, goal: "health" })).toBeUndefined();
    expect(leftToTarget(80, { goal: "lose" })).toBeNull();
  });
});

describe("chart", () => {
  const size = { width: 300, height: 150 };
  const draw = (rows: WeightEntry[], target?: number, unit: "kg" | "lb" = "kg") => weightChart(rows, sevenDayAverage(rows), { ...size, unit, target });

  it("places entries by date and weight, inside the plot", () => {
    const c = draw(log([20, 84], [10, 82], [0, 80]));
    expect(c.points.map((p) => p.x)).toEqual([6, 150, 294]);
    const ys = c.points.map((p) => p.y);
    expect(ys).toEqual([...ys].sort((a, b) => a - b)); // heavier is higher up
    for (const y of ys) expect(y > 0 && y < 150).toBe(true);
    expect(c.line).toMatch(/^M6,[\d.]+L150,[\d.]+L294,[\d.]+$/);
    expect(c.targetY).toBeNull();
  });

  it("stays drawable for equal weights and for two days in a row", () => {
    const c = draw(log([1, 80], [0, 80]));
    expect(c.line).not.toMatch(/NaN|Infinity/);
    expect(c.points[1].x).toBe(54); // at least a week wide, so one day isn't a cliff
    expect(c.ticks.length).toBeGreaterThan(0);
  });

  it("shows the target only when it fits the scale", () => {
    const rows = log([20, 84], [0, 82]);
    expect(draw(rows, 79).targetY).toBeGreaterThan(draw(rows, 79).points[1].y);
    expect(draw(rows, 60).targetY).toBeNull();
  });

  it("puts round numbers on the scale in the user's unit", () => {
    const rows = log([20, 84], [0, 80]);
    expect(draw(rows).ticks.map((k) => k.value)).toEqual([80, 82, 84]);
    expect(draw(rows, undefined, "lb").ticks.map((k) => k.value)).toEqual([175, 180, 185]);
    for (const spread of [0, 0.3, 1, 4, 15, 60, 200]) {
      const n = draw(log([20, 60 + spread], [0, 60])).ticks.length;
      expect(n >= 2 && n <= 5).toBe(true);
    }
  });
});
