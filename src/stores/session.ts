// The workout in progress. Saved to SQLite on every change (debounced while typing, immediately
// for ticks and navigation) so an unfinished workout is restored after the app is closed or killed.
// Finishing writes the full session through the log store, which also queues it for sync.
import { create } from "zustand";
import { newRecords, type Best } from "@/core/progress";
import type { Goal } from "@/core/training";
import type { LoggedSession, LoggedSet, PlannedExercise } from "@/core/types";
import * as W from "@/core/workoutSession";
import type { ActiveSession, ActiveSet, WeightUnit } from "@/core/workoutSession";
import { repos } from "@/db";
import { newId } from "@/lib/ids";
import { useLogStore } from "./log";
import { persistSlice } from "./persist";

export const ACTIVE_SESSION_KEY = "active_session";
export const UNIT_KEY = "unit";

interface Persisted {
  active: ActiveSession | null;
  restUntil: number | null;
  restTotal: number;
}

export interface FinishResult {
  session: LoggedSession;
  records: Best[];
}

interface SessionState extends Persisted {
  unit: WeightUnit;
  /** Last logged sets per exercise id, for the "Previous" column. */
  previous: Record<string, LoggedSet[]>;
  hydrated: boolean;
  hydrate(): Promise<void>;
  start(title: string, goal: Goal, workout: PlannedExercise[]): Promise<void>;
  loadPrevious(): Promise<void>;
  updateSet(e: number, j: number, patch: Partial<ActiveSet>): void;
  /** Ticks a set. Starts the rest timer, and moves on when an exercise is complete. Returns the new state. */
  toggleDone(e: number, j: number): boolean;
  addSet(e: number): void;
  removeLastSet(e: number): void;
  goTo(index: number): void;
  startRest(seconds: number): void;
  addRest(seconds: number): void;
  stopRest(): void;
  setUnit(unit: WeightUnit): Promise<void>;
  finish(): Promise<FinishResult | null>;
  discard(): Promise<void>;
}

const now = () => Date.now();

export const useSessionStore = create<SessionState>((set, get) => {
  const patch = (fn: (a: ActiveSession) => ActiveSession) => {
    const a = get().active;
    if (a) set({ active: fn(a) });
  };

  return {
    active: null,
    restUntil: null,
    restTotal: 0,
    unit: "kg",
    previous: {},
    hydrated: false,

    async hydrate() {
      const r = repos();
      const saved = await r.settings.get<Persisted | null>(ACTIVE_SESSION_KEY, null);
      const unit = await r.settings.get<WeightUnit>(UNIT_KEY, "kg");
      let active = saved && W.isActiveSession(saved.active) ? { ...saved.active, current: saved.active.current ?? 0 } : null;
      // Killed after saving but before clearing: it is in the log already.
      if (active && (await r.sessions.get(active.id))) active = null;
      const restUntil = active && saved?.restUntil && saved.restUntil > now() ? saved.restUntil : null;
      const data: Persisted = { active, restUntil, restTotal: restUntil ? saved?.restTotal ?? 0 : 0 };
      persisted.markSaved(active ? data : (saved ?? data));
      set({ ...data, unit: unit === "lb" ? "lb" : "kg", hydrated: true });
      await persisted.save();
      if (active) await get().loadPrevious();
    },

    async start(title, goal, workout) {
      set({
        active: W.createSession({ id: newId(), title, goal, workout, now: now() }),
        restUntil: null,
        restTotal: 0,
        previous: {},
      });
      await persisted.flush();
      await get().loadPrevious();
    },

    async loadPrevious() {
      const a = get().active;
      if (!a) return;
      const previous = await repos().sessions.lastPerformance(a.exercises.map((e) => e.ex.id));
      set({ previous });
    },

    updateSet: (e, j, p) => patch((a) => W.updateSet(a, e, j, p)),

    toggleDone(e, j) {
      const a = get().active;
      if (!a) return false;
      const { session, done } = W.toggleDone(a, e, j);
      let next = session;
      if (done) {
        if (!W.allDone(session)) get().startRest(session.exercises[e].ex.rest);
        // Exercise complete: move on to the next one that still has open sets.
        if (W.exerciseDone(session.exercises[e]) && e === session.current) {
          const n = W.nextOpenExercise(session, e);
          if (n !== null) next = W.goTo(session, n);
        }
      }
      set({ active: next });
      void persisted.save();
      return done;
    },

    addSet: (e) => patch((a) => W.addSet(a, e)),
    removeLastSet: (e) => patch((a) => W.removeLastSet(a, e)),
    goTo(index) {
      patch((a) => W.goTo(a, index));
      void persisted.save();
    },

    startRest: (seconds) => set({ restUntil: now() + seconds * 1000, restTotal: seconds }),
    addRest: (seconds) =>
      set((s) => {
        if (!s.restUntil) return s;
        const restUntil = Math.max(now(), s.restUntil + seconds * 1000);
        return { restUntil, restTotal: Math.max(1, s.restTotal + seconds) };
      }),
    stopRest: () => set({ restUntil: null, restTotal: 0 }),

    async setUnit(unit) {
      set({ unit });
      await repos().settings.set(UNIT_KEY, unit);
    },

    async finish() {
      const a = get().active;
      if (!a) return null;
      const session = W.finishSession(a, get().unit, now());
      const history = await repos().sessions.historyFor(session.exercises.map((e) => e.id));
      const records = newRecords(session, history.filter((h) => h.id !== session.id));
      await useLogStore.getState().saveSession(session);
      set({ active: null, restUntil: null, restTotal: 0, previous: {} });
      await persisted.save();
      return { session, records };
    },

    async discard() {
      set({ active: null, restUntil: null, restTotal: 0, previous: {} });
      await persisted.flush();
    },
  };
});

const persisted = persistSlice(
  useSessionStore,
  ACTIVE_SESSION_KEY,
  (s): Persisted => ({ active: s.active, restUntil: s.restUntil, restTotal: s.restTotal }),
  { enabled: (s) => s.hydrated }
);
export const flushSessionState = persisted.flush;

/** Seconds of rest left (0 when no timer runs). */
export const restLeft = (restUntil: number | null, at = now()) => (restUntil ? Math.max(0, Math.ceil((restUntil - at) / 1000)) : 0);
