// Machine settings for each heart-rate zone: treadmill speed and incline, bike watts,
// rower stroke rate. Starting points that heart rate then fine-tunes.
//
// Method
// 1. The zone's target heart rate is converted to a fraction of heart-rate reserve (%HRR).
// 2. %HRR ≈ %VO₂ reserve (Swain & Leutholtz, Med Sci Sports Exerc 1997; adopted by ACSM).
//    target VO₂ = 3.5 + %HRR × (VO₂max − 3.5)   [ml·kg⁻¹·min⁻¹]
// 3. The ACSM metabolic equations (ACSM's Guidelines for Exercise Testing and Prescription,
//    11th ed., 2021) are solved for speed, grade or power:
//    walking (50–100 m/min):  VO₂ = 3.5 + 0.1·S + 1.8·S·G
//    running (> 134 m/min):   VO₂ = 3.5 + 0.2·S + 0.9·S·G
//    leg cycling:             VO₂ = 7 + 1.8·W·6.12 / kg
// 4. Treadmill running uses a 1 % grade to match the energy cost of running outdoors
//    (Jones & Doust, J Sports Sci 1996).
//
// These equations predict the average person; individuals differ by roughly ±7 %.
// Machines also differ in calibration. Heart rate and the talk test decide.

import type { ZoneIndex } from "./cardio";
import { tr } from "@/i18n";

export type Machine = "walk" | "run" | "bike" | "row" | "elliptical" | "other";

export const MACHINES: { key: Machine; label: string; short: string }[] = [
  { key: "walk", get label() { return tr("machines.walk.label"); }, get short() { return tr("machines.walk.short"); } },
  { key: "run", get label() { return tr("machines.run.label"); }, get short() { return tr("machines.run.short"); } },
  { key: "bike", get label() { return tr("machines.bike.label"); }, get short() { return tr("machines.bike.short"); } },
  { key: "row", get label() { return tr("machines.row.label"); }, get short() { return tr("machines.row.short"); } },
  { key: "elliptical", get label() { return tr("machines.elliptical.label"); }, get short() { return tr("machines.elliptical.short"); } },
  { key: "other", get label() { return tr("machines.other.label"); }, get short() { return tr("machines.other.short"); } },
];

export type FitnessLevel = "starter" | "active" | "trained";

/** Typical VO₂max values (ml/kg/min) for adults, from ACSM / Cooper Institute norms (rounded). */
export const FITNESS: { key: FitnessLevel; label: string; hint: string; vo2max: number }[] = [
  { key: "starter", get label() { return tr("machines.fitness.starter.label"); }, get hint() { return tr("machines.fitness.starter.hint"); }, vo2max: 30 },
  { key: "active", get label() { return tr("machines.fitness.active.label"); }, get hint() { return tr("machines.fitness.active.hint"); }, vo2max: 38 },
  { key: "trained", get label() { return tr("machines.fitness.trained.label"); }, get hint() { return tr("machines.fitness.trained.hint"); }, vo2max: 48 },
];

export interface MachineProfile {
  hrMax: number;
  restingHr?: number;
  fitness?: FitnessLevel;
  vo2max?: number;
  weightKg?: number;
}

export interface Setting {
  /** Big values, e.g. ["5.4 km/h", "4 %"] */
  values: { label: string; value: string }[];
  /** Short note under the values. */
  note?: string;
}

const ASSUMED_REST = 70; // used only to place %HRmax zones on the reserve scale when resting HR is unknown

/** Middle of a zone expressed as a fraction of heart-rate reserve. */
export function zoneReserveFraction(z: ZoneIndex, p: MachineProfile): number {
  const lo = 0.4 + z * 0.1; // 0.5, 0.6, …
  const mid = lo + 0.05;
  if (p.restingHr && p.restingHr > 30 && p.restingHr < p.hrMax) return mid; // Karvonen zones are already %HRR
  const rest = ASSUMED_REST;
  const hr = mid * p.hrMax;
  return Math.max(0.15, Math.min(0.97, (hr - rest) / (p.hrMax - rest)));
}

export function vo2maxOf(p: MachineProfile): number {
  if (p.vo2max && p.vo2max >= 15 && p.vo2max <= 90) return p.vo2max;
  return FITNESS.find((f) => f.key === (p.fitness ?? "active"))!.vo2max;
}

export function targetVo2(z: ZoneIndex, p: MachineProfile): number {
  return 3.5 + zoneReserveFraction(z, p) * (vo2maxOf(p) - 3.5);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const half = (n: number) => Math.round(n * 2) / 2;

function pace(kmh: number) {
  const s = Math.round(3600 / kmh);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} ${tr("machines.perKm")}`;
}

/** Walking: hold a brisk speed and climb; only lower the speed when even 0 % is too hard. */
export function walkSetting(vo2: number): Setting {
  const MAX_GRADE = 0.15;
  const grade = (kmh: number) => {
    const S = (kmh * 1000) / 60;
    return (vo2 - 3.5 - 0.1 * S) / (1.8 * S);
  };
  // Preferred speeds, slow to fast. Most people walk briskly at 4.5–5.5 km/h.
  for (const kmh of [4.5, 5, 5.5, 6]) {
    const g = grade(kmh);
    if (g < 0) {
      // Too hard even flat: slow down on 0 %.
      const S = (vo2 - 3.5) / 0.1;
      const k = Math.max(2.5, r1((S * 60) / 1000));
      return { values: [{ label: tr("machines.speed"), value: `${k} km/h` }, { label: tr("machines.incline"), value: "0 %" }] };
    }
    if (g <= MAX_GRADE) {
      return { values: [{ label: tr("machines.speed"), value: `${kmh} km/h` }, { label: tr("machines.incline"), value: `${half(g * 100)} %` }] };
    }
  }
  return {
    values: [{ label: tr("machines.speed"), value: "6 km/h" }, { label: tr("machines.incline"), value: "15 %" }],
    note: tr("machines.notes.walkMax"),
  };
}

export function runSetting(vo2: number): Setting {
  const S = (vo2 - 3.5) / (0.2 + 0.9 * 0.01); // m/min at 1 % grade
  const kmh = (S * 60) / 1000;
  if (kmh < 6.5) {
    // Easier than a jog for this person: walking uphill hits the zone without breaking into a shuffle.
    const walk = walkSetting(vo2);
    return { values: walk.values, note: tr("machines.notes.walkInstead") };
  }
  const k = r1(kmh);
  return {
    values: [
      { label: tr("machines.speed"), value: `${k} km/h` },
      { label: tr("machines.incline"), value: "1 %" },
    ],
    note: pace(k),
  };
}

export function bikeSetting(vo2: number, weightKg?: number): Setting {
  const wPerKg = Math.max(0.3, (vo2 - 7) / (1.8 * 6.12));
  return {
    values: [
      weightKg && weightKg >= 30
        ? { label: tr("machines.power"), value: `${Math.round((wPerKg * weightKg) / 5) * 5} W` }
        : { label: tr("machines.power"), value: `${r1(wPerKg)} W/kg` },
      { label: tr("machines.cadence"), value: "80–90 rpm" },
    ],
  };
}

// Stroke-rate bands commonly used in rowing training (British Rowing / Concept2 training guides).
// Concept2 recommends a damper of 3–5 for most workouts; the damper is not resistance.
const ROW: Record<ZoneIndex, string> = { 1: "16–20", 2: "18–22", 3: "22–24", 4: "24–28", 5: "28–32" };

export function rowSetting(z: ZoneIndex): Setting {
  return {
    values: [
      { label: tr("machines.strokeRate"), value: `${ROW[z]} spm` },
      { label: tr("machines.damper"), value: "3–5" },
    ],
  };
}

/** One setting for a block. `allOut` blocks get effort cues instead of numbers where no equation applies. */
export function machineSetting(
  machine: Machine,
  z: ZoneIndex,
  p: MachineProfile,
  opts: { allOut?: "sprint" | "supramax" } = {},
): Setting | null {
  if (opts.allOut) {
    if (machine === "bike") {
      if (opts.allOut === "supramax" && p.weightKg && p.weightKg >= 30) {
        // Tabata et al. 1996: ~170 % of VO₂max on a cycle ergometer.
        const w = ((1.7 * vo2maxOf(p) - 7) * p.weightKg) / (1.8 * 6.12);
        return { values: [{ label: tr("machines.power"), value: `~${Math.round(w / 10) * 10} W` }, { label: tr("machines.cadence"), value: "90+ rpm" }], note: tr("machines.notes.supramax") };
      }
      return {
        values: [{ label: tr("machines.effort"), value: tr("machines.allOut") }, { label: tr("machines.resistance"), value: tr("machines.heavy") }],
        note: opts.allOut === "sprint" ? tr("machines.notes.wingate") : undefined,
      };
    }
    if (machine === "row") return { values: [{ label: tr("machines.effort"), value: tr("machines.allOut") }, { label: tr("machines.strokeRate"), value: "32+ spm" }] };
    if (machine === "walk" || machine === "run") {
      return { values: [{ label: tr("machines.effort"), value: tr("machines.allOut") }], note: tr("machines.notes.beltRisk") };
    }
    return { values: [{ label: tr("machines.effort"), value: tr("machines.allOut") }] };
  }
  const vo2 = targetVo2(z, p);
  switch (machine) {
    case "walk":
      return walkSetting(vo2);
    case "run":
      return runSetting(vo2);
    case "bike":
      return bikeSetting(vo2, p.weightKg);
    case "row":
      return rowSetting(z);
    default:
      return null;
  }
}

/** What to change when heart rate is off target. */
export function adjustTip(machine: Machine): string {
  switch (machine) {
    case "walk":
      return tr("machines.tips.walk");
    case "run":
      return tr("machines.tips.run");
    case "bike":
      return tr("machines.tips.bike");
    case "row":
      return tr("machines.tips.row");
    case "elliptical":
      return tr("machines.tips.elliptical");
    default:
      return tr("machines.tips.generic");
  }
}

/**
 * Gross energy for zone minutes: target VO₂ per zone × body mass, at ~5 kcal per litre of oxygen
 * (ACSM's Guidelines). An estimate: real burn depends on fitness and efficiency.
 */
export function cardioKcal(zoneMinutes: number[], p: MachineProfile): number | null {
  if (!p.weightKg || p.weightKg < 30) return null;
  let ml = 0;
  zoneMinutes.forEach((m, i) => {
    ml += targetVo2((i + 1) as ZoneIndex, p) * p.weightKg! * m;
  });
  return Math.round((ml / 1000) * 5);
}
