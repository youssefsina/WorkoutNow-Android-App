import type { ZoneIndex } from "./cardio";
import type { Machine, MachineProfile, Setting } from "./machines";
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

/** Stored as JSON with the session. The first three fields are the web app's; the rest are optional additions. */
export interface LoggedCardio {
  /** Protocol id (CARDIO_SESSIONS). */
  sessionId: string;
  /** Machine name in the language it was saved in; use `machine` to translate it. */
  modality: string;
  zoneMinutes: number[];
  machine?: Machine;
  startedAt?: string;
  /** Time trained, without pauses and skipped blocks. */
  durationSec?: number;
  plannedSec?: number;
  /** `partial`: ended early, or a work interval was skipped. */
  status?: "completed" | "partial";
  intervals?: { done: number; total: number };
  targetZones?: ZoneIndex[];
  /** Target range of the main block, when age or max heart rate was known. */
  targetHr?: [number, number];
  /** Machine settings shown for the main block, in the language it was saved in. */
  settings?: Setting["values"];
  /** Inputs of the calculations, to work the settings out again. */
  profile?: MachineProfile;
  kcal?: number;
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
  cardio?: LoggedCardio;
  synced?: boolean;
}

/** A session without its exercises: enough for totals and the calendar, and much cheaper to load. */
export type SessionHead = Omit<LoggedSession, "exercises" | "synced">;

/** Body weight on one local calendar day ("2026-12-22"). */
export interface WeightEntry {
  date: string;
  kg: number;
}

export interface FavoriteExercise {
  id: string;
  name: string;
  focus?: string;
}
