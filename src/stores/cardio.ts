// The cardio session in progress. Every action is written to SQLite at once; the position comes from
// timestamps (core/cardioRun.ts), so nothing needs saving while the clock runs.
import { create } from "zustand";
import * as R from "@/core/cardioRun";
import type { ActiveCardio } from "@/core/cardioRun";
import { machineProfile } from "@/core/settings";
import type { LoggedSession } from "@/core/types";
import { repos } from "@/db";
import { newId } from "@/lib/ids";
import { useLogStore } from "./log";
import { persistSlice } from "./persist";
import { useProfileStore } from "./profile";

export const ACTIVE_CARDIO_KEY = "active_cardio";

interface CardioState {
  active: ActiveCardio | null;
  /** When the last action happened: a screen clock that ticks later must not show an earlier time. */
  touchedAt: number;
  hydrated: boolean;
  hydrate(): Promise<void>;
  /** Readies a session with the current profile and machine. The clock starts with `start`. */
  prepare(sessionId: string, minutes?: number): Promise<void>;
  start(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  skip(): Promise<void>;
  end(): Promise<void>;
  /** Saves to the log and clears the session. Null when there is nothing to save. */
  save(): Promise<LoggedSession | null>;
  discard(): Promise<void>;
}

export const useCardioStore = create<CardioState>((set, get) => {
  const apply = async (fn: (r: ActiveCardio, now: number) => ActiveCardio) => {
    const { active } = get();
    if (!active) return;
    const now = Date.now();
    set({ active: fn(active, now), touchedAt: now });
    await persisted.flush();
  };
  let saving: Promise<LoggedSession | null> | null = null;

  return {
    active: null,
    touchedAt: 0,
    hydrated: false,

    async hydrate() {
      const saved = await repos().settings.get<unknown>(ACTIVE_CARDIO_KEY, null);
      let active = R.isActiveCardio(saved) && saved.startedAt !== null ? saved : null;
      // Killed after saving but before clearing: it is in the log already.
      if (active && (await repos().sessions.get(active.id))) active = null;
      persisted.markSaved(saved as ActiveCardio | null);
      set({ active, hydrated: true });
      await persisted.flush();
    },

    async prepare(sessionId, minutes) {
      const { profile, machine, estimated } = machineProfile(useProfileStore.getState().profile);
      set({ active: R.createRun({ id: newId(), sessionId, minutes, machine, profile, hasHr: !estimated }) });
      await persisted.flush();
    },

    start: () => apply(R.start),
    pause: () => apply(R.pause),
    resume: () => apply(R.resume),
    skip: () => apply(R.skip),
    end: () => apply(R.end),

    save() {
      // A second tap joins the save in progress.
      saving ??= (async () => {
        const { active } = get();
        const now = Date.now();
        if (!active || !R.summary(active, now).canSave) return null;
        const session = R.toLoggedSession(active, now);
        await useLogStore.getState().saveSession(session);
        set({ active: null });
        await persisted.flush();
        return session;
      })().finally(() => (saving = null));
      return saving;
    },

    async discard() {
      set({ active: null });
      await persisted.flush();
    },
  };
});

const persisted = persistSlice(useCardioStore, ACTIVE_CARDIO_KEY, (s) => s.active, { enabled: (s) => s.hydrated });
