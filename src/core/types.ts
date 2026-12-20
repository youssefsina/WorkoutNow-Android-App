import type { Goal } from "./training";

export interface PlannedExercise {
  id: string;
  name: string;
  equipment: string;
  mechanic: "compound" | "isolation";
  level: string;
  primary: string[];
  secondary: string[];
  instructions: string[];
  /** The selected muscle this slot was filled for. */
  focus: string;
  sets: number;
  reps: string;
  rest: number;
  rir: string;
}

export interface LoggedSet {
  reps: number;
  weightKg: number;
}

export interface LoggedExercise {
  id: string;
  name: string;
  focus?: string;
  sets: LoggedSet[];
}

export interface LoggedSession {
  id: string;
  kind: "strength" | "cardio";
  title: string;
  completedAt: string;
  durationMin: number;
  exercises: LoggedExercise[];
  volumeKg: number;
  goal?: Goal;
  cardio?: { sessionId: string; modality: string; zoneMinutes: number[] };
  synced?: boolean;
}

export interface FavoriteExercise {
  id: string;
  name: string;
  focus?: string;
}
