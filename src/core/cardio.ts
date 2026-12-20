// Cardio science: heart-rate zones, structured sessions and weekly targets.
//
// References
// - HRmax: Tanaka, Monahan & Seals, J Am Coll Cardiol 2001 — HRmax = 208 − 0.7 × age.
//   Individual error is roughly ±10 bpm; a measured max always wins.
// - Heart-rate reserve: Karvonen, Kentala & Mustala, 1957 — target = rest + % × (max − rest).
// - Five-zone model (50–100 % HRmax in 10 % bands): Edwards, "The Heart Rate Monitor Book", 1993;
//   the same bands are used by most sports watches.
// - Intensity classes: ACSM position stand, Garber et al., Med Sci Sports Exerc 2011.
// - Weekly targets: WHO guidelines on physical activity, Bull et al., Br J Sports Med 2020.
// - 4×4 intervals: Helgerud et al., Med Sci Sports Exerc 2007.
// - Sprint intervals: Burgomaster et al., J Appl Physiol 2005.
// - 20 s / 10 s protocol: Tabata et al., Med Sci Sports Exerc 1996.
// - Talk test: CDC, "Measuring Physical Activity Intensity"; Persinger et al., Med Sci Sports Exerc 2004.
// - Cardiovascular drift: Coyle & González-Alonso, Exerc Sport Sci Rev 2001.

import { tr } from "@/i18n";

export type ZoneIndex = 1 | 2 | 3 | 4 | 5;

export interface Zone {
  z: ZoneIndex;
  name: string;
  pct: [number, number];
  rpe: string;
  talk: string;
  purpose: string;
  /** How the zone feels. Talk-test wording follows CDC guidance on measuring intensity. */
  cues: string[];
  color: string;
}

export const ZONES: Zone[] = [
  {
    z: 1,
    get name() { return tr("cardio.zones.1.name"); },
    pct: [0.5, 0.6],
    rpe: "1–2",
    get talk() { return tr("cardio.zones.1.talk"); },
    get purpose() { return tr("cardio.zones.1.purpose"); },
    get cues() { return tr("cardio.zones.1.cues").split("|"); },
    color: "rgb(var(--z1))",
  },
  {
    z: 2,
    get name() { return tr("cardio.zones.2.name"); },
    pct: [0.6, 0.7],
    rpe: "3–4",
    get talk() { return tr("cardio.zones.2.talk"); },
    get purpose() { return tr("cardio.zones.2.purpose"); },
    get cues() { return tr("cardio.zones.2.cues").split("|"); },
    color: "rgb(var(--z2))",
  },
  {
    z: 3,
    get name() { return tr("cardio.zones.3.name"); },
    pct: [0.7, 0.8],
    rpe: "5–6",
    get talk() { return tr("cardio.zones.3.talk"); },
    get purpose() { return tr("cardio.zones.3.purpose"); },
    get cues() { return tr("cardio.zones.3.cues").split("|"); },
    color: "rgb(var(--z3))",
  },
  {
    z: 4,
    get name() { return tr("cardio.zones.4.name"); },
    pct: [0.8, 0.9],
    rpe: "7–8",
    get talk() { return tr("cardio.zones.4.talk"); },
    get purpose() { return tr("cardio.zones.4.purpose"); },
    get cues() { return tr("cardio.zones.4.cues").split("|"); },
    color: "rgb(var(--z4))",
  },
  {
    z: 5,
    get name() { return tr("cardio.zones.5.name"); },
    pct: [0.9, 1.0],
    rpe: "9–10",
    get talk() { return tr("cardio.zones.5.talk"); },
    get purpose() { return tr("cardio.zones.5.purpose"); },
    get cues() { return tr("cardio.zones.5.cues").split("|"); },
    color: "rgb(var(--z5))",
  },
];

export function estimateHrMax(age: number): number {
  return Math.round(208 - 0.7 * age);
}

export interface HeartProfile {
  age?: number;
  restingHr?: number;
  maxHr?: number;
}

export function resolveHrMax(p: HeartProfile): number | null {
  if (p.maxHr && p.maxHr > 100) return p.maxHr;
  if (p.age && p.age >= 10 && p.age <= 100) return estimateHrMax(p.age);
  return null;
}

/** Uses heart-rate reserve (Karvonen) when a resting HR is known, otherwise % of HRmax. */
export function zoneRange(zone: Zone, hrMax: number, restingHr?: number): [number, number] {
  const [lo, hi] = zone.pct;
  if (restingHr && restingHr > 30 && restingHr < hrMax) {
    const reserve = hrMax - restingHr;
    return [Math.round(restingHr + lo * reserve), Math.round(restingHr + hi * reserve)];
  }
  return [Math.round(lo * hrMax), Math.round(hi * hrMax)];
}

// ── Structured sessions ─────────────────────────────────────

export interface Phase {
  /** Stable id of the block type (warmup, interval…); `label` is its translated name. */
  key: string;
  label: string;
  zone: ZoneIndex;
  seconds: number;
  /** Efforts above VO₂max where heart rate lags: "sprint" = all-out, "supramax" = Tabata's ~170 % VO₂max. */
  allOut?: "sprint" | "supramax";
}

export interface CardioSession {
  id: string;
  name: string;
  tag: string;
  summary: string;
  how: string;
  source?: string;
  /** Sessions with an adjustable main block. */
  adjustable?: { options: number[]; default: number };
  build: (mainMinutes?: number) => Phase[];
}

const min = (m: number) => Math.round(m * 60);

type PhaseKey = "warmup" | "steady" | "cooldown" | "interval" | "recovery" | "threshold" | "easy" | "tempo" | "sprint" | "recover" | "hard" | "rest";
const ph = (key: PhaseKey, zone: ZoneIndex, seconds: number, allOut?: Phase["allOut"]): Phase => ({
  key,
  label: tr(`cardio.phase.${key}`),
  zone,
  seconds,
  ...(allOut ? { allOut } : {}),
});

function repeat(times: number, work: Phase, rest: Phase): Phase[] {
  const out: Phase[] = [];
  for (let i = 0; i < times; i++) {
    out.push({ ...work, label: `${work.label} ${i + 1}/${times}` });
    if (i < times - 1) out.push(rest);
  }
  return out;
}

export const CARDIO_SESSIONS: CardioSession[] = [
  {
    id: "zone2",
    get name() { return tr("cardio.sessionList.zone2.name"); },
    get tag() { return tr("cardio.sessionList.zone2.tag"); },
    get summary() { return tr("cardio.sessionList.zone2.summary"); },
    get how() { return tr("cardio.sessionList.zone2.how"); },
    adjustable: { options: [20, 30, 45, 60, 90], default: 45 },
    build: (m = 45) => [
      ph("warmup", 1, min(5)),
      ph("steady", 2, min(Math.max(10, m - 10))),
      ph("cooldown", 1, min(5)),
    ],
  },
  {
    id: "norwegian-4x4",
    get name() { return tr("cardio.sessionList.norwegian-4x4.name"); },
    get tag() { return tr("cardio.sessionList.norwegian-4x4.tag"); },
    get summary() { return tr("cardio.sessionList.norwegian-4x4.summary"); },
    get how() { return tr("cardio.sessionList.norwegian-4x4.how"); },
    source: "Helgerud et al., 2007",
    build: () => [
      ph("warmup", 2, min(10)),
      ...repeat(4, ph("interval", 5, min(4)), ph("recovery", 2, min(3))),
      ph("cooldown", 1, min(5)),
    ],
  },
  {
    id: "threshold",
    get name() { return tr("cardio.sessionList.threshold.name"); },
    get tag() { return tr("cardio.sessionList.threshold.tag"); },
    get summary() { return tr("cardio.sessionList.threshold.summary"); },
    get how() { return tr("cardio.sessionList.threshold.how"); },
    build: () => [
      ph("warmup", 2, min(10)),
      ...repeat(3, ph("threshold", 4, min(10)), ph("easy", 1, min(2))),
      ph("cooldown", 1, min(8)),
    ],
  },
  {
    id: "tempo",
    get name() { return tr("cardio.sessionList.tempo.name"); },
    get tag() { return tr("cardio.sessionList.tempo.tag"); },
    get summary() { return tr("cardio.sessionList.tempo.summary"); },
    get how() { return tr("cardio.sessionList.tempo.how"); },
    build: () => [
      ph("warmup", 2, min(10)),
      ph("tempo", 3, min(20)),
      ph("cooldown", 1, min(10)),
    ],
  },
  {
    id: "sprint",
    get name() { return tr("cardio.sessionList.sprint.name"); },
    get tag() { return tr("cardio.sessionList.sprint.tag"); },
    get summary() { return tr("cardio.sessionList.sprint.summary"); },
    get how() { return tr("cardio.sessionList.sprint.how"); },
    source: "Burgomaster et al., 2005",
    build: () => [
      ph("warmup", 2, min(8)),
      ...repeat(4, ph("sprint", 5, 30, "sprint"), ph("recover", 1, min(4))),
      ph("cooldown", 1, min(5)),
    ],
  },
  {
    id: "20-10",
    get name() { return tr("cardio.sessionList.20-10.name"); },
    get tag() { return tr("cardio.sessionList.20-10.tag"); },
    get summary() { return tr("cardio.sessionList.20-10.summary"); },
    get how() { return tr("cardio.sessionList.20-10.how"); },
    source: "Tabata et al., 1996",
    build: () => [
      ph("warmup", 2, min(10)),
      ...repeat(8, ph("hard", 5, 20, "supramax"), ph("rest", 1, 10)),
      ph("cooldown", 1, min(5)),
    ],
  },
  {
    id: "recovery",
    get name() { return tr("cardio.sessionList.recovery.name"); },
    get tag() { return tr("cardio.sessionList.recovery.tag"); },
    get summary() { return tr("cardio.sessionList.recovery.summary"); },
    get how() { return tr("cardio.sessionList.recovery.how"); },
    adjustable: { options: [15, 20, 30], default: 20 },
    build: (m = 20) => [ph("easy", 1, min(m))],
  },
];

export const MODALITIES = ["run", "bike", "row", "walk", "elliptical", "swim", "rope", "stairs"] as const;

export function totalSeconds(phases: Phase[]): number {
  return phases.reduce((s, p) => s + p.seconds, 0);
}

export function zoneMinutes(phases: Phase[]): number[] {
  const out = [0, 0, 0, 0, 0];
  for (const p of phases) out[p.zone - 1] += p.seconds / 60;
  return out.map((v) => Math.round(v * 10) / 10);
}

/**
 * WHO 2020: 150–300 min/week moderate or 75–150 min vigorous (1 vigorous minute = 2 moderate).
 * We count Zones 2–3 as moderate and Zones 4–5 as vigorous (ACSM: moderate ≈ 64–76 %, vigorous ≈ 77–95 % HRmax).
 * Zone 1 is light activity and not counted.
 */
export function moderateEquivalent(zoneMins: number[]): number {
  const [, z2 = 0, z3 = 0, z4 = 0, z5 = 0] = zoneMins;
  return Math.round(z2 + z3 + 2 * (z4 + z5));
}

export const WHO_TARGET = { min: 150, max: 300 };

export interface Block {
  key: string;
  label: string;
  zone: ZoneIndex;
  seconds: number;
  count: number;
  start: number;
  end: number;
  allOut?: Phase["allOut"];
}

/** Collapses repeated intervals ("Interval 1/4", "Interval 2/4" …) into one row for tables. */
export function groupPhases(phases: Phase[]): Block[] {
  const out: Block[] = [];
  let t = 0;
  for (const p of phases) {
    const base = p.label.replace(/\s+\d+\/\d+$/, "");
    const hit = out.find((b) => b.key === p.key && b.zone === p.zone && b.seconds === p.seconds && b.allOut === p.allOut);
    if (hit) {
      hit.count++;
      hit.end = t + p.seconds;
    } else {
      out.push({ key: p.key, label: base, zone: p.zone, seconds: p.seconds, count: 1, start: t, end: t + p.seconds, allOut: p.allOut });
    }
    t += p.seconds;
  }
  return out;
}
