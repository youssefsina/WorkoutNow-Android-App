// The three-step Train flow: equipment → muscles → workout. Generation runs on-device with the
// shared generator (no network). State is saved to SQLite so a half-built workout survives restarts.
import { create } from "zustand";
import { generate as generateWorkout, replacement, alternatives as altPool } from "@/core/generator";
import type { Goal } from "@/core/training";
import type { PlannedExercise } from "@/core/types";
import { repos } from "@/db";
import { tr } from "@/i18n";
import { persistSlice } from "./persist";

export type TrainStep = 0 | 1 | 2;
export const MIN_COUNT = 3;
export const MAX_COUNT = 12;
export const TRAIN_STATE_KEY = "train_state";

export interface TrainData {
  step: TrainStep;
  equipment: string[];
  muscles: string[];
  goal: Goal;
  count: number;
  workout: PlannedExercise[];
  missing: string[];
  title: string | null;
}

interface TrainState extends TrainData {
  error: string | null;
  hydrated: boolean;
  hydrate(): Promise<void>;
  setStep(step: TrainStep): void;
  toggleEquipment(key: string): void;
  setEquipment(keys: string[]): void;
  toggleMuscle(key: string): void;
  setMuscles(keys: string[]): void;
  setGoal(goal: Goal): void;
  setCount(count: number): void;
  /** Builds (or rebuilds: "shuffle") the workout. Returns false with `error` set if nothing fits. */
  build(): boolean;
  /** Replaces one exercise with another for the same muscle. False if there is no other option. */
  swap(index: number): boolean;
  alternatives(index: number): PlannedExercise[];
  replaceAt(index: number, ex: PlannedExercise): void;
  removeAt(index: number): void;
  move(index: number, dir: -1 | 1): void;
  /** Fills the flow in from a split day: straight to the workout, or to the equipment step if none is chosen yet. */
  loadPlan(day: { muscles: string[]; goal: Goal; exercises: number; name: string }): void;
  reset(): void;
}

export const TRAIN_DEFAULTS: TrainData = {
  step: 0,
  equipment: [],
  muscles: [],
  goal: "muscle",
  count: 6,
  workout: [],
  missing: [],
  title: null,
};

const toggle = (list: string[], k: string) => (list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
const clampCount = (n: number) => Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.round(n)));

const pickData = (s: TrainData): TrainData => ({
  step: s.step,
  equipment: s.equipment,
  muscles: s.muscles,
  goal: s.goal,
  count: s.count,
  workout: s.workout,
  missing: s.missing,
  title: s.title,
});

export const useTrainStore = create<TrainState>((set, get) => ({
  ...TRAIN_DEFAULTS,
  error: null,
  hydrated: false,

  async hydrate() {
    const saved = await repos().settings.get<Partial<TrainData> | null>(TRAIN_STATE_KEY, null);
    const data: TrainData = { ...TRAIN_DEFAULTS, ...(saved ?? {}) };
    data.count = clampCount(data.count);
    if (![0, 1, 2].includes(data.step)) data.step = 0;
    persisted.markSaved(pickData(data));
    set({ ...data, error: null, hydrated: true });
  },

  setStep: (step) => set({ step, error: null }),
  toggleEquipment: (k) => set((s) => ({ equipment: toggle(s.equipment, k) })),
  setEquipment: (equipment) => set({ equipment: [...equipment] }),
  toggleMuscle: (k) => set((s) => ({ muscles: toggle(s.muscles, k), title: null })),
  setMuscles: (muscles) => set({ muscles: [...muscles], title: null }),
  setGoal: (goal) => {
    set({ goal });
    if (get().workout.length) get().build();
  },
  setCount: (count) => {
    set({ count: clampCount(count) });
    if (get().workout.length) get().build();
  },

  build() {
    const { equipment, muscles, goal, count } = get();
    if (!equipment.length || !muscles.length) {
      set({ error: tr("train.errors.pick") });
      return false;
    }
    const res = generateWorkout({ equipment, muscles, goal, count });
    if (!res.exercises.length) {
      set({ workout: [], missing: res.missing, error: tr("train.errors.none") });
      return false;
    }
    set({ workout: res.exercises, missing: res.missing, error: null, step: 2 });
    return true;
  },

  swap(index) {
    const { workout, equipment, goal } = get();
    const current = workout[index];
    if (!current) return false;
    const next = replacement({ muscle: current.focus, equipment, goal, mechanic: current.mechanic, exclude: workout.map((w) => w.id) });
    if (!next) return false;
    get().replaceAt(index, next);
    return true;
  },

  alternatives(index) {
    const { workout, equipment, goal } = get();
    const current = workout[index];
    if (!current) return [];
    return altPool({ muscle: current.focus, equipment, goal, exclude: workout.map((w) => w.id) });
  },

  replaceAt: (index, ex) => set((s) => ({ workout: s.workout.map((w, i) => (i === index ? ex : w)) })),
  removeAt: (index) => set((s) => ({ workout: s.workout.filter((_, i) => i !== index) })),
  move: (index, dir) =>
    set((s) => {
      const j = index + dir;
      if (j < 0 || j >= s.workout.length) return s;
      const w = [...s.workout];
      [w[index], w[j]] = [w[j], w[index]];
      return { workout: w };
    }),
  loadPlan: ({ muscles, goal, exercises, name }) => {
    const ready = get().equipment.length > 0;
    set({ muscles: [...muscles], goal, count: clampCount(exercises), title: name, step: ready ? 2 : 0, workout: [], missing: [], error: null });
    if (ready) get().build();
  },
  reset: () => set({ ...TRAIN_DEFAULTS, error: null }),
}));

const persisted = persistSlice(useTrainStore, TRAIN_STATE_KEY, pickData, { enabled: (s) => s.hydrated });
export const flushTrainState = persisted.flush;
