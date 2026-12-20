import { tr } from "@/i18n";
import type { MuscleKey } from "./muscles";
import type { Goal } from "./training";

// Weekly training splits.
//
// Evidence notes
// - Training each muscle at least twice per week beats once per week for hypertrophy
//   (Schoenfeld, Ogborn & Krieger, Sports Med 2016).
// - About 10 or more hard sets per muscle per week gives more growth than fewer
//   (Schoenfeld, Ogborn & Krieger, J Sports Sci 2017).
// When weekly volume is equal, the split itself matters far less than consistency.

export interface SplitDay {
  name: string;
  muscles: MuscleKey[];
  goal: Goal;
  exercises: number;
}

export interface Split {
  id: string;
  name: string;
  short: string;
  daysPerWeek: number;
  frequency: string;
  level: string;
  best: string;
  /** 7 entries Mon→Sun: index into `days`, or null for rest. */
  week: (number | null)[];
  days: SplitDay[];
}

const PUSH: MuscleKey[] = ["chest", "shoulders", "triceps"];
const PULL: MuscleKey[] = ["lats", "middle back", "biceps", "traps"];
const LEGS: MuscleKey[] = ["quadriceps", "hamstrings", "glutes", "calves", "abdominals"];
const UPPER: MuscleKey[] = ["chest", "lats", "middle back", "shoulders", "biceps", "triceps"];
const LOWER: MuscleKey[] = ["quadriceps", "hamstrings", "glutes", "calves", "abdominals"];
const FULL: MuscleKey[] = ["quadriceps", "chest", "lats", "middle back", "shoulders", "hamstrings", "abdominals"];

export const SPLITS: Split[] = [
  {
    id: "full-body",
    name: "Full Body",
    short: "FB",
    daysPerWeek: 3,
    frequency: "Every muscle 3× / week",
    level: "Beginner",
    best: "Starting out, busy weeks, or returning after a break.",
    week: [0, null, 1, null, 2, null, null],
    days: [
      { name: "Full Body A", muscles: FULL, goal: "strength", exercises: 6 },
      { name: "Full Body B", muscles: FULL, goal: "muscle", exercises: 6 },
      { name: "Full Body C", muscles: FULL, goal: "muscle", exercises: 7 },
    ],
  },
  {
    id: "upper-lower",
    name: "Upper / Lower",
    short: "ULUL",
    daysPerWeek: 4,
    frequency: "Every muscle 2× / week",
    level: "Beginner → Intermediate",
    best: "A balanced default. Day A is heavier, day B builds volume.",
    week: [0, 1, null, 2, 3, null, null],
    days: [
      { name: "Upper A · Heavy", muscles: UPPER, goal: "strength", exercises: 6 },
      { name: "Lower A · Heavy", muscles: LOWER, goal: "strength", exercises: 5 },
      { name: "Upper B · Volume", muscles: UPPER, goal: "muscle", exercises: 7 },
      { name: "Lower B · Volume", muscles: LOWER, goal: "muscle", exercises: 6 },
    ],
  },
  {
    id: "ppl",
    name: "Push / Pull / Legs",
    short: "PPL",
    daysPerWeek: 6,
    frequency: "Every muscle 2× / week",
    level: "Intermediate",
    best: "High volume and frequency if you can train six days. Run it 3 days for 1× / week.",
    week: [0, 1, 2, 3, 4, 5, null],
    days: [
      { name: "Push A", muscles: PUSH, goal: "strength", exercises: 6 },
      { name: "Pull A", muscles: PULL, goal: "strength", exercises: 6 },
      { name: "Legs A", muscles: LEGS, goal: "strength", exercises: 6 },
      { name: "Push B", muscles: PUSH, goal: "muscle", exercises: 6 },
      { name: "Pull B", muscles: PULL, goal: "muscle", exercises: 6 },
      { name: "Legs B", muscles: LEGS, goal: "muscle", exercises: 6 },
    ],
  },
  {
    id: "ppl-ul",
    name: "PPL + Upper / Lower",
    short: "PPLUL",
    daysPerWeek: 5,
    frequency: "Every muscle ~2× / week",
    level: "Intermediate",
    best: "Most of the PPL benefits in five days.",
    week: [0, 1, 2, null, 3, 4, null],
    days: [
      { name: "Push", muscles: PUSH, goal: "muscle", exercises: 6 },
      { name: "Pull", muscles: PULL, goal: "muscle", exercises: 6 },
      { name: "Legs", muscles: LEGS, goal: "muscle", exercises: 6 },
      { name: "Upper", muscles: UPPER, goal: "strength", exercises: 6 },
      { name: "Lower", muscles: LOWER, goal: "strength", exercises: 5 },
    ],
  },
  {
    id: "arnold",
    name: "Chest-Back / Shoulders-Arms / Legs",
    short: "Arnold",
    daysPerWeek: 6,
    frequency: "Every muscle 2× / week",
    level: "Advanced",
    best: "Antagonist pairing with lots of arm volume. Demanding on recovery.",
    week: [0, 1, 2, 0, 1, 2, null],
    days: [
      { name: "Chest & Back", muscles: ["chest", "lats", "middle back"], goal: "muscle", exercises: 6 },
      { name: "Shoulders & Arms", muscles: ["shoulders", "biceps", "triceps", "forearms"], goal: "muscle", exercises: 7 },
      { name: "Legs", muscles: LEGS, goal: "muscle", exercises: 6 },
    ],
  },
  {
    id: "body-part",
    name: "Body-part split",
    short: "Bro",
    daysPerWeek: 5,
    frequency: "Every muscle 1× / week",
    level: "Any",
    best: "Simple and focused. Less frequency than the others, so make each session count.",
    week: [0, 1, 2, 3, 4, null, null],
    days: [
      { name: "Chest", muscles: ["chest"], goal: "muscle", exercises: 5 },
      { name: "Back", muscles: ["lats", "middle back", "lower back"], goal: "muscle", exercises: 5 },
      { name: "Legs", muscles: ["quadriceps", "hamstrings", "glutes", "calves"], goal: "muscle", exercises: 6 },
      { name: "Shoulders", muscles: ["shoulders", "traps"], goal: "muscle", exercises: 5 },
      { name: "Arms", muscles: ["biceps", "triceps", "forearms"], goal: "muscle", exercises: 6 },
    ],
  },
];

// Display text follows the active language. The English values above are the dictionary's source.
for (const sp of SPLITS) {
  const id = sp.id;
  for (const f of ["name", "frequency", "level", "best"] as const) {
    Object.defineProperty(sp, f, { get: () => tr(`splits.${id}.${f}`), enumerable: true });
  }
  sp.days.forEach((d, i) => Object.defineProperty(d, "name", { get: () => tr(`splits.${id}.days.${i}`), enumerable: true }));
}

export function weekdaysShort(): string[] {
  return tr("common.weekdaysShort").split(",");
}
