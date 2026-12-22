// The one shared profile: goal and body stats (src/core/profile.ts) plus the heart-rate and cardio
// machine settings. Same fields as the web app's settings, so Cardio, Splits and Me read and write
// the same record. The kg/lb unit is a separate setting (stores/session.ts), also shared.

import { estimateHrMax, resolveHrMax } from "./cardio";
import { FITNESS, MACHINES, type FitnessLevel, type Machine, type MachineProfile } from "./machines";
import { parseDayId } from "./dates";
import { ACTIVITY, EXPERIENCE, PROFILE_GOALS, targets, type Profile } from "./profile";
import { SPLITS } from "./splits";

export interface ProfileSettings extends Profile {
  restingHr?: number;
  /** A measured maximum. It replaces the age estimate. */
  maxHr?: number;
  fitness?: FitnessLevel;
  vo2max?: number;
  machine?: Machine;
  /** Weekly cardio target in moderate minutes, when the user changed the one their goal suggests. */
  cardioTarget?: number;
  /** Chosen length, in minutes, of the sessions that have one (by session id). */
  cardioMinutes?: Record<string, number>;
  /** The split being followed (id from splits.ts), as in the web app's settings. */
  plan?: string;
  /** Local day the plan was started ("2026-12-22"). Only kept with a plan. */
  planSince?: string;
  /** The user chose a goal, or closed the "set your goal" card on the Train tab. */
  onboarded?: boolean;
}

/** Accepted ranges (inclusive). Heart-rate, VO₂max and weight limits are those the calculations use. */
export const LIMITS = {
  age: [10, 100],
  restingHr: [31, 120],
  maxHr: [101, 230],
  vo2max: [15, 90],
  weightKg: [30, 300],
  heightCm: [100, 250],
  targetWeightKg: [30, 300],
  daysPerWeek: [1, 7],
  cardioTarget: [30, 600],
} as const satisfies Partial<Record<keyof ProfileSettings, readonly [number, number]>>;

export const inRange = (v: unknown, [lo, hi]: readonly [number, number]): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;

/** Drops anything missing, mistyped or out of range, so the calculations never see a bad value. */
export function sanitizeProfile(v: unknown): ProfileSettings {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const raw = v as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, range] of Object.entries(LIMITS)) if (inRange(raw[k], range)) out[k] = raw[k];
  const choices: Record<string, readonly string[]> = {
    goal: PROFILE_GOALS.map((x) => x.key),
    sex: ["male", "female"],
    experience: EXPERIENCE.map((x) => x.key),
    activity: ACTIVITY.map((x) => x.key),
    fitness: FITNESS.map((x) => x.key),
    machine: MACHINES.map((x) => x.key),
    plan: SPLITS.map((x) => x.id),
  };
  for (const [k, allowed] of Object.entries(choices)) if (allowed.includes(raw[k] as string)) out[k] = raw[k];
  if (raw.cardioMinutes && typeof raw.cardioMinutes === "object") {
    out.cardioMinutes = Object.fromEntries(Object.entries(raw.cardioMinutes).filter(([, m]) => inRange(m, [1, 600])));
  }
  if (out.plan && parseDayId(raw.planSince)) out.planSince = raw.planSince;
  if (raw.onboarded === true) out.onboarded = true;
  return out as ProfileSettings;
}

const DEFAULT_AGE = 30;

/**
 * Inputs for the machine calculations. Without an age or a measured maximum it uses age 30, as the
 * web does, and says so (`estimated`): show machine settings then, but not a personal heart-rate range.
 */
export function machineProfile(s: ProfileSettings): { profile: MachineProfile; machine: Machine; estimated: boolean } {
  const hrMax = resolveHrMax(s);
  return {
    profile: { hrMax: hrMax ?? estimateHrMax(DEFAULT_AGE), restingHr: s.restingHr, fitness: s.fitness, vo2max: s.vo2max, weightKg: s.weightKg },
    machine: s.machine ?? "walk",
    estimated: hrMax === null,
  };
}

export const suggestedCardioTarget = (s: ProfileSettings) => targets(s).cardioMin;
export const weeklyCardioTarget = (s: ProfileSettings) => s.cardioTarget ?? suggestedCardioTarget(s);
