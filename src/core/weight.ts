// Body-weight progress: the weekly rate, the 7-day average and the change over a period. The rate,
// the average and the pace check are the web app's (its WeightCard).
//
// Entries are one per local calendar day, oldest first. Distances between days are counted in
// calendar days, so daylight saving and time zones can't shift them.

import { targets, type Profile } from "./profile";
import { inRange, LIMITS } from "./settings";
import { LB_PER_KG } from "./training";
import type { WeightEntry } from "./types";
import type { WeightUnit } from "./workoutSession";

/** Days shown on the chart; 0 is everything. */
export const PERIODS = [30, 90, 365, 0] as const;
export type Period = (typeof PERIODS)[number];

/** A calendar day as a whole number that grows by one each day. */
export function dayNumber(id: string): number {
  const [y, m, d] = id.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

/** In the user's unit, without rounding. */
export const inUnit = (kg: number, unit: WeightUnit) => (unit === "lb" ? kg * LB_PER_KG : kg);

/** Accepted body weights in the user's unit, in whole numbers. */
export function weightRange(unit: WeightUnit): [number, number] {
  const [min, max] = LIMITS.weightKg;
  return unit === "lb" ? [Math.ceil(min * LB_PER_KG), Math.floor(max * LB_PER_KG)] : [min, max];
}

const kgOf = (value: number, unit: WeightUnit) => (unit === "lb" ? value / LB_PER_KG : value);

/** To 10 g, which is fine enough for 0.1 lb to survive being stored in kg. */
export const kgFrom = (value: number, unit: WeightUnit) => Math.round(kgOf(value, unit) * 100) / 100;

/** "81,4" → 81.4 kg. Null when it isn't a possible body weight. */
export function readWeight(text: string, unit: WeightUnit): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d+(\.\d*)?$/.test(clean) || !inRange(Number(clean), weightRange(unit))) return null;
  return kgFrom(Number(clean), unit);
}

export function inPeriod<T extends WeightEntry>(entries: T[], days: Period, today: string): T[] {
  return days ? entries.filter((e) => dayNumber(e.date) > dayNumber(today) - days) : entries;
}

/** Average of the 7 days up to each entry, which smooths day-to-day water swings. */
export function sevenDayAverage(entries: WeightEntry[]): WeightEntry[] {
  let from = 0;
  let sum = 0;
  return entries.map((e, i) => {
    sum += e.kg;
    while (dayNumber(entries[from].date) <= dayNumber(e.date) - 7) sum -= entries[from++].kg;
    return { date: e.date, kg: sum / (i - from + 1) };
  });
}

/** Kilograms per week, from a least-squares line through the last four weeks. Null without 3 entries over at least a week. */
export function weeklyRate(entries: WeightEntry[], today: string): number | null {
  const recent = entries.filter((e) => dayNumber(e.date) >= dayNumber(today) - 28);
  if (recent.length < 3) return null;
  const xs = recent.map((e) => dayNumber(e.date));
  if (xs[xs.length - 1] - xs[0] < 7) return null;
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const mx = mean(xs);
  const my = mean(recent.map((e) => e.kg));
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (recent[i].kg - my);
    den += (x - mx) ** 2;
  });
  return (num / den) * 7;
}

/** Difference between the first and the last entry, and when the first one was. Null for fewer than two. */
export function weightChange(entries: WeightEntry[]): { kg: number; since: string } | null {
  if (entries.length < 2) return null;
  return { kg: entries[entries.length - 1].kg - entries[0].kg, since: entries[0].date };
}

export type PaceVerdict = "onPace" | "tooFastLoss" | "tooSlowLoss" | "tooFastGain" | "tooSlowGain";

/** The weekly rate against the healthy pace of the goal. Null when the goal has none. Also the keys of `me.weight_`. */
export function paceVerdict(rate: number | null, profile: Profile): PaceVerdict | null {
  const pace = targets(profile).pace;
  if (rate === null || !pace) return null;
  const [lo, hi] = [Math.min(...pace), Math.max(...pace)];
  if (rate >= lo - 0.05 && rate <= hi + 0.05) return "onPace";
  if (profile.goal === "lose") return rate < lo ? "tooFastLoss" : "tooSlowLoss";
  return rate > hi ? "tooFastGain" : "tooSlowGain";
}

/** Only losing weight and building muscle have a target weight. */
export const hasTargetWeight = (p: Profile) => p.goal === "lose" || p.goal === "muscle";
export const targetWeight = (p: Profile) => (hasTargetWeight(p) ? p.targetWeightKg : undefined);

/** Kilograms left to the target weight; 0 once it is reached or passed. */
export function leftToTarget(kg: number, p: Profile): number | null {
  const target = targetWeight(p);
  if (target === undefined) return null;
  const left = p.goal === "lose" ? kg - target : target - kg;
  return left < 0.1 ? 0 : left;
}

export interface WeightChart {
  /** The 7-day average as an SVG path, and the area under it. */
  line: string;
  area: string;
  points: { x: number; y: number; date: string; kg: number }[];
  /** Null when there is no target, or it is too far away to share the scale. */
  targetY: number | null;
  /** Round numbers in the user's unit. */
  ticks: { value: number; y: number }[];
}

const STEPS = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100];
const px = (n: number) => Math.round(n * 10) / 10;

/** Geometry shared by the chart on the Me tab and the one in the PDF report. Time runs left to right in every language. */
export function weightChart(
  entries: WeightEntry[],
  average: WeightEntry[],
  { width, height, unit, target }: { width: number; height: number; unit: WeightUnit; target?: number }
): WeightChart {
  const values = entries.map((e) => e.kg);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const away = target === undefined ? Infinity : Math.max(min - target, target - max, 0);
  const shown = away <= Math.max(5, 2 * (max - min)) ? target : undefined;
  const lo = Math.min(min, shown ?? min) - 0.8;
  const hi = Math.max(max, shown ?? max) + 0.8;

  const first = dayNumber(entries[0].date);
  const span = Math.max(dayNumber(entries[entries.length - 1].date) - first, 6);
  const x = (date: string) => px(6 + ((dayNumber(date) - first) / span) * (width - 12));
  const y = (kg: number) => px(6 + ((hi - kg) / (hi - lo)) * (height - 12));

  const line = average.map((p, i) => `${i ? "L" : "M"}${x(p.date)},${y(p.kg)}`).join("");
  const range = inUnit(hi - lo, unit);
  const step = STEPS.find((s) => range / s <= 4) ?? STEPS[STEPS.length - 1];
  const ticks = [];
  for (let n = Math.ceil(inUnit(lo, unit) / step); n * step <= inUnit(hi, unit); n++) {
    ticks.push({ value: Math.round(n * step * 10) / 10, y: y(kgOf(n * step, unit)) });
  }
  return {
    line,
    area: `${line}L${x(average[average.length - 1].date)},${height}L${x(average[0].date)},${height}Z`,
    points: entries.map((e) => ({ x: x(e.date), y: y(e.kg), date: e.date, kg: e.kg })),
    targetY: shown === undefined ? null : y(shown),
    ticks,
  };
}
