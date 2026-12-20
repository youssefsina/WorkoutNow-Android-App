import { tr } from "@/i18n";
// Training prescription — sets, reps and rest by goal.
//
// Ranges follow the ACSM position stand on resistance training progression
// (Ratamess et al., Med Sci Sports Exerc 2009) and NSCA guidance, with longer
// rest for hypertrophy on compound lifts (Schoenfeld et al., J Strength Cond Res 2016).

export type Goal = "strength" | "muscle" | "endurance";

export const GOALS: { key: Goal; label: string; blurb: string }[] = [
  { key: "strength", get label() { return tr("goals.strength.label"); }, get blurb() { return tr("goals.strength.blurb"); } },
  { key: "muscle", get label() { return tr("goals.muscle.label"); }, get blurb() { return tr("goals.muscle.blurb"); } },
  { key: "endurance", get label() { return tr("goals.endurance.label"); }, get blurb() { return tr("goals.endurance.blurb"); } },
];

export interface Prescription {
  sets: number;
  reps: string;
  /** Rest between sets, in seconds. */
  rest: number;
  /** Reps in reserve — how many reps you should have left at the end of a set. */
  rir: string;
}

export function prescribe(goal: Goal, mechanic: "compound" | "isolation"): Prescription {
  const compound = mechanic === "compound";
  switch (goal) {
    case "strength":
      return compound
        ? { sets: 4, reps: "4–6", rest: 180, rir: "1–2" }
        : { sets: 3, reps: "8–10", rest: 90, rir: "1–2" };
    case "endurance":
      return compound
        ? { sets: 3, reps: "15–20", rest: 60, rir: "2–3" }
        : { sets: 2, reps: "15–20", rest: 45, rir: "2–3" };
    case "muscle":
    default:
      return compound
        ? { sets: 3, reps: "8–10", rest: 120, rir: "1–3" }
        : { sets: 3, reps: "10–15", rest: 75, rir: "0–2" };
  }
}

/** Rough session length: ~40 s per working set plus prescribed rest, plus a 5-minute warm-up. */
export function estimateMinutes(items: { sets: number; rest: number }[]): number {
  if (items.length === 0) return 0;
  const seconds = items.reduce((sum, e) => sum + e.sets * 40 + Math.max(0, e.sets - 1) * e.rest + 60, 0);
  return Math.round(seconds / 60 + 5);
}

export function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds}${tr("common.secShort")}`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m}:${String(s).padStart(2, "0")}` : `${m} ${tr("common.minShort")}`;
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0");
  return h ? `${h}:${mm}:${String(sec).padStart(2, "0")}` : `${mm}:${String(sec).padStart(2, "0")}`;
}

export const LB_PER_KG = 2.20462;
