import { tr } from "@/i18n";
// Shared taxonomy for equipment and muscles.
// Keys match the free-exercise-db dataset (src/data/exercises.json).

export type EquipmentKey =
  | "body only"
  | "dumbbell"
  | "barbell"
  | "kettlebells"
  | "cable"
  | "machine"
  | "bands"
  | "e-z curl bar"
  | "exercise ball"
  | "other";

/** `photo` is an exercise id whose picture shows the equipment in use. */
export const EQUIPMENT: { key: EquipmentKey; label: string; hint: string; photo: string }[] = [
  { key: "body only", get label() { return tr("equipment.body only.label"); }, get hint() { return tr("equipment.body only.hint"); }, photo: "Pushups" },
  { key: "dumbbell", get label() { return tr("equipment.dumbbell.label"); }, get hint() { return tr("equipment.dumbbell.hint"); }, photo: "Dumbbell_Bench_Press" },
  { key: "barbell", get label() { return tr("equipment.barbell.label"); }, get hint() { return tr("equipment.barbell.hint"); }, photo: "Barbell_Squat" },
  { key: "kettlebells", get label() { return tr("equipment.kettlebells.label"); }, get hint() { return tr("equipment.kettlebells.hint"); }, photo: "One-Arm_Kettlebell_Swings" },
  { key: "cable", get label() { return tr("equipment.cable.label"); }, get hint() { return tr("equipment.cable.hint"); }, photo: "Cable_Crossover" },
  { key: "machine", get label() { return tr("equipment.machine.label"); }, get hint() { return tr("equipment.machine.hint"); }, photo: "Leg_Press" },
  { key: "bands", get label() { return tr("equipment.bands.label"); }, get hint() { return tr("equipment.bands.hint"); }, photo: "Band_Pull_Apart" },
  { key: "e-z curl bar", get label() { return tr("equipment.e-z curl bar.label"); }, get hint() { return tr("equipment.e-z curl bar.hint"); }, photo: "EZ-Bar_Curl" },
  { key: "exercise ball", get label() { return tr("equipment.exercise ball.label"); }, get hint() { return tr("equipment.exercise ball.hint"); }, photo: "Exercise_Ball_Crunch" },
  { key: "other", get label() { return tr("equipment.other.label"); }, get hint() { return tr("equipment.other.hint"); }, photo: "Parallel_Bar_Dip" },
];

export const EQUIPMENT_PRESETS: { id: string; label: string; items: EquipmentKey[] }[] = [
  { id: "none", get label() { return tr("equipmentPresets.none"); }, items: ["body only"] },
  { id: "home", get label() { return tr("equipmentPresets.home"); }, items: ["body only", "dumbbell", "bands", "kettlebells"] },
  {
    id: "full",
    get label() { return tr("equipmentPresets.full"); },
    items: ["body only", "dumbbell", "barbell", "cable", "machine", "e-z curl bar", "other"],
  },
];

export type MuscleKey =
  | "chest"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abdominals"
  | "lats"
  | "middle back"
  | "traps"
  | "lower back"
  | "glutes"
  | "quadriceps"
  | "hamstrings"
  | "calves"
  | "adductors"
  | "abductors";

export interface MuscleInfo {
  key: MuscleKey;
  label: string;
  group: "upper" | "arms" | "core" | "lower";
  /** Larger muscles get compound movements and earlier slots. */
  size: 1 | 2 | 3;
  /** Body map regions (see src/components/body/paths.ts). */
  front: string[];
  back: string[];
}

export const MUSCLES: MuscleInfo[] = [
  { key: "chest", get label() { return tr("muscles.chest"); }, group: "upper", size: 3, front: ["chest"], back: [] },
  { key: "shoulders", get label() { return tr("muscles.shoulders"); }, group: "upper", size: 2, front: ["front-shoulders"], back: ["rear-shoulders"] },
  { key: "lats", get label() { return tr("muscles.lats"); }, group: "upper", size: 3, front: [], back: ["lats"] },
  { key: "middle back", get label() { return tr("muscles.middle back"); }, group: "upper", size: 3, front: [], back: ["traps-middle"] },
  { key: "traps", get label() { return tr("muscles.traps"); }, group: "upper", size: 1, front: ["traps"], back: ["traps"] },
  { key: "biceps", get label() { return tr("muscles.biceps"); }, group: "arms", size: 1, front: ["biceps"], back: [] },
  { key: "triceps", get label() { return tr("muscles.triceps"); }, group: "arms", size: 1, front: [], back: ["triceps"] },
  { key: "forearms", get label() { return tr("muscles.forearms"); }, group: "arms", size: 1, front: ["forearms"], back: ["forearms"] },
  { key: "abdominals", get label() { return tr("muscles.abdominals"); }, group: "core", size: 1, front: ["abdominals", "obliques"], back: [] },
  { key: "lower back", get label() { return tr("muscles.lower back"); }, group: "core", size: 2, front: [], back: ["lowerback"] },
  { key: "quadriceps", get label() { return tr("muscles.quadriceps"); }, group: "lower", size: 3, front: ["quads"], back: [] },
  { key: "hamstrings", get label() { return tr("muscles.hamstrings"); }, group: "lower", size: 3, front: [], back: ["hamstrings"] },
  { key: "glutes", get label() { return tr("muscles.glutes"); }, group: "lower", size: 3, front: [], back: ["glutes"] },
  { key: "calves", get label() { return tr("muscles.calves"); }, group: "lower", size: 1, front: ["calves"], back: ["calves"] },
  { key: "adductors", get label() { return tr("muscles.adductors"); }, group: "lower", size: 1, front: [], back: [] },
  { key: "abductors", get label() { return tr("muscles.abductors"); }, group: "lower", size: 1, front: [], back: [] },
];

export const MUSCLE_BY_KEY = Object.fromEntries(MUSCLES.map((m) => [m.key, m])) as Record<
  MuscleKey,
  MuscleInfo
>;

export function muscleLabel(key: string): string {
  return MUSCLE_BY_KEY[key as MuscleKey]?.label ?? key.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function equipmentLabel(key: string): string {
  return EQUIPMENT.find((e) => e.key === key)?.label ?? key;
}

/** Region id on the body map → muscle key. */
export function regionToMuscle(side: "front" | "back", region: string): MuscleKey | undefined {
  return MUSCLES.find((m) => (side === "front" ? m.front : m.back).includes(region))?.key;
}

export const MUSCLE_PRESETS: { id: string; label: string; items: MuscleKey[] }[] = [
  { id: "push", get label() { return tr("musclePresets.push"); }, items: ["chest", "shoulders", "triceps"] },
  { id: "pull", get label() { return tr("musclePresets.pull"); }, items: ["lats", "middle back", "biceps", "traps"] },
  { id: "legs", get label() { return tr("musclePresets.legs"); }, items: ["quadriceps", "hamstrings", "glutes", "calves"] },
  { id: "upper", get label() { return tr("musclePresets.upper"); }, items: ["chest", "lats", "middle back", "shoulders", "biceps", "triceps"] },
  { id: "lower", get label() { return tr("musclePresets.lower"); }, items: ["quadriceps", "hamstrings", "glutes", "calves", "abdominals"] },
  {
    id: "full",
    get label() { return tr("musclePresets.full"); },
    items: ["chest", "lats", "middle back", "shoulders", "quadriceps", "hamstrings", "glutes", "abdominals"],
  },
];

export function imageUrl(exerciseId: string, frame: 0 | 1 = 0): string {
  return `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${exerciseId}/${frame}.jpg`;
}
