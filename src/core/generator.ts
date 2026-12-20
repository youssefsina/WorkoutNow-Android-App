import raw from "@/data/exercises.json";
import { MUSCLE_BY_KEY, type MuscleKey } from "./muscles";
import { prescribe, type Goal } from "./training";
import type { PlannedExercise } from "./types";

export type { PlannedExercise };

export interface ExerciseRecord {
  id: string;
  name: string;
  level: "beginner" | "intermediate" | "expert";
  mechanic: "compound" | "isolation";
  force: string | null;
  equipment: string;
  primary: string[];
  secondary: string[];
  category: string;
  instructions: string[];
  staple?: boolean;
}


const ALL = raw as ExerciseRecord[];

/** Exercises suitable for a generated session: no expert-only or Olympic lifts. */
const ELIGIBLE = ALL.filter((e) => e.level !== "expert" && e.category !== "olympic weightlifting");

export function catalog() {
  // Compact matrix for client-side counts: [equipment, ...primary muscles]
  return ELIGIBLE.map((e) => [e.equipment, ...e.primary]);
}

const LOADED = new Set(["barbell", "dumbbell", "cable", "machine", "kettlebells", "e-z curl bar"]);
// Bodyweight moves that stay first-class even in a full gym.
const BODYWEIGHT_KEEPERS = /pull-?up|chin-?up|dip|hanging|plank|ab roller|inverted row|hyperextension|glute ham/i;

type Context = "push" | "pull" | null;

/** A push-only day (chest/triceps, no back) wants pressing shoulder work; a pull-only day the opposite. */
function contextOf(muscles: string[]): Context {
  const push = muscles.some((m) => m === "chest" || m === "triceps");
  const pull = muscles.some((m) => m === "lats" || m === "middle back" || m === "biceps");
  return push && !pull ? "push" : pull && !push ? "pull" : null;
}

function score(e: ExerciseRecord, muscle: string, preferCompound: boolean, hasLoaded = false, ctx: Context = null): number {
  let s = Math.random() * 3;
  if (ctx && e.force && e.force !== "static") s += e.force === ctx ? 1.5 : -4;
  if (hasLoaded && e.equipment === "body only" && !BODYWEIGHT_KEEPERS.test(e.name)) s -= 3;
  if (e.staple) s += 5;
  if (e.primary[0] === muscle) s += 1.5;
  if (preferCompound && e.mechanic === "compound") s += 2.5;
  if (!preferCompound && e.mechanic === "isolation") s += 0.5;
  if (e.level === "beginner") s += 0.5;
  if (e.category === "powerlifting") s -= 1;
  return s;
}

function candidatesFor(muscle: string, equipment: Set<string>, exclude: Set<string>) {
  return ELIGIBLE.filter((e) => equipment.has(e.equipment) && e.primary.includes(muscle) && !exclude.has(e.id));
}

function toPlanned(e: ExerciseRecord, focus: string, goal: Goal): PlannedExercise {
  // Without external load a 4–6 rep strength scheme isn't achievable: use the hypertrophy range.
  const unloaded = e.equipment === "body only" || e.equipment === "bands" || e.equipment === "exercise ball";
  const p = prescribe(goal === "strength" && unloaded ? "muscle" : goal, e.mechanic);
  return {
    id: e.id,
    name: e.name,
    equipment: e.equipment,
    mechanic: e.mechanic,
    level: e.level,
    primary: e.primary,
    secondary: e.secondary,
    instructions: e.instructions,
    focus,
    ...p,
    // Isometric holds are prescribed in seconds.
    ...(e.force === "static" && /plank|hold|bridge|wall sit|hollow/i.test(e.name) ? { reps: "30–45 s" } : {}),
  };
}

export interface GenerateInput {
  equipment: string[];
  muscles: string[];
  goal: Goal;
  count: number;
}

export function generate({ equipment, muscles, goal, count }: GenerateInput) {
  const eq = new Set(equipment);
  const hasLoaded = equipment.some((x) => LOADED.has(x));
  const ctx = contextOf(muscles);
  const used = new Set<string>();
  const usedNames = new Set<string>();

  // Big muscles first: they get the first slots and compound lifts.
  const ordered = [...new Set(muscles)].sort(
    (a, b) => (MUSCLE_BY_KEY[b as MuscleKey]?.size ?? 1) - (MUSCLE_BY_KEY[a as MuscleKey]?.size ?? 1)
  );
  const target = Math.min(12, Math.max(count, Math.min(ordered.length, 10)));
  const picks: PlannedExercise[] = [];
  const missing: string[] = [];

  // Slot queue: every muscle gets one slot before any gets a second; bigger muscles get more.
  const slots: { m: string; k: number; p: number }[] = [];
  ordered.forEach((m, i) => {
    const size = MUSCLE_BY_KEY[m as MuscleKey]?.size ?? 1;
    for (let k = 0; k < 4; k++) slots.push({ m, k, p: k * 10 - size * 4 + i * 0.01 });
  });
  slots.sort((a, b) => a.p - b.p);

  for (const { m, k } of slots) {
    if (picks.length >= target) break;
    const size = MUSCLE_BY_KEY[m as MuscleKey]?.size ?? 1;
    const all = candidatesFor(m, eq, used);
    if (all.length === 0) {
      if (k === 0) missing.push(m);
      continue;
    }
    const fresh = all.filter((e) => !usedNames.has(baseName(e.name)));
    const pool = fresh.length ? fresh : all;
    const preferCompound = (k === 0 && size >= 2) || (k === 1 && size === 3);
    const best = pool.map((e) => ({ e, s: score(e, m, preferCompound, hasLoaded, ctx) })).sort((a, b) => b.s - a.s)[0].e;
    used.add(best.id);
    usedNames.add(baseName(best.name));
    picks.push(toPlanned(best, m, goal));
  }

  // Order: compounds before isolations, bigger muscles first, core last.
  const rank = (p: PlannedExercise) =>
    (p.focus === "abdominals" ? 100 : 0) +
    (p.mechanic === "compound" ? 0 : 10) +
    (4 - (MUSCLE_BY_KEY[p.focus as MuscleKey]?.size ?? 1));
  picks.sort((a, b) => rank(a) - rank(b));

  return { exercises: picks, missing };
}

/** Movement family, so one session doesn't get two near-identical lifts. */
const FAMILIES: [string, RegExp][] = [
  ["pushup", /push-?ups?\b|pushups/i],
  ["ohp", /military|shoulder press|overhead press|arnold|push press|seated dumbbell press/i],
  ["bench", /bench press|chest press|floor press|(incline|decline|hammer grip).*press|^dumbbell (bench )?press/i],
  ["fly", /fly|flye|crossover|butterfly|pec deck/i],
  ["raise-lat", /lateral raise|side lateral/i],
  ["raise-front", /front .*raise|front raise/i],
  ["rear-delt", /rear[- ]delt|reverse fly|face pull/i],
  ["pullup", /pull-?up|chin-?up|chins?\b/i],
  ["pulldown", /pulldown/i],
  ["row", /\brows?\b/i],
  ["squat", /squat/i],
  ["lunge", /lunge|split squat|step ?up/i],
  ["hinge", /deadlift|good morning|hip hinge/i],
  ["legpress", /leg press|hack/i],
  ["legcurl", /leg curl/i],
  ["legext", /leg extension/i],
  ["bridge", /hip thrust|bridge/i],
  ["calf", /calf/i],
  ["curl", /curl/i],
  ["triext", /pushdown|skullcrusher|triceps? extension|triceps? press|kickback/i],
  ["dip", /\bdips?\b/i],
  ["shrug", /shrug/i],
  ["crunch", /crunch|sit-?up/i],
  ["legraise", /leg raise|knee raise|leg lift/i],
];

function baseName(name: string): string {
  for (const [family, re] of FAMILIES) if (re.test(name)) return family;
  return name.toLowerCase();
}

export function replacement(input: {
  muscle: string;
  equipment: string[];
  exclude: string[];
  goal: Goal;
  mechanic?: "compound" | "isolation";
}): PlannedExercise | null {
  const pool = candidatesFor(input.muscle, new Set(input.equipment), new Set(input.exclude));
  if (pool.length === 0) return null;
  const preferCompound = input.mechanic === "compound";
  const hasLoaded = input.equipment.some((x) => LOADED.has(x));
  const ranked = pool.map((e) => ({ e, s: score(e, input.muscle, preferCompound, hasLoaded) })).sort((a, b) => b.s - a.s);
  // Pick from the top few so repeated swaps feel varied.
  const top = ranked.slice(0, Math.min(5, ranked.length));
  const pick = top[Math.floor(Math.random() * top.length)].e;
  return toPlanned(pick, input.muscle, input.goal);
}

export function alternatives(input: { muscle: string; equipment: string[]; exclude: string[]; goal: Goal; limit?: number }) {
  return candidatesFor(input.muscle, new Set(input.equipment), new Set(input.exclude))
    .map((e) => ({ e, s: (e.staple ? 5 : 0) + (e.mechanic === "compound" ? 1 : 0) + (e.level === "beginner" ? 0.5 : 0) }))
    .sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name))
    .slice(0, input.limit ?? 30)
    .map(({ e }) => toPlanned(e, input.muscle, input.goal));
}
