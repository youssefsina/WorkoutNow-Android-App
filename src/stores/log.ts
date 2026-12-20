// Training log state, backed by SQLite. Every action writes through a repository (which also
// queues the change for sync) and then refreshes the affected slice from the database, so the
// store never drifts from what is persisted.
import { create } from "zustand";
import type { FavoriteExercise, LoggedSession } from "@/core/types";
import { repos } from "@/db";
import type { WeightEntry } from "@/db/repositories";

const HISTORY_PAGE = 100;

interface LogState {
  sessions: LoggedSession[];
  favorites: FavoriteExercise[];
  weights: WeightEntry[];
  pendingSync: number;
  hydrated: boolean;
  hydrate(): Promise<void>;
  saveSession(session: LoggedSession): Promise<void>;
  removeSession(id: string): Promise<void>;
  toggleFavorite(fav: FavoriteExercise): Promise<boolean>;
  logWeight(date: string, kg: number): Promise<void>;
  removeWeight(date: string): Promise<void>;
}

export const useLogStore = create<LogState>((set) => {
  const pending = () => repos().syncQueue.count();
  const refreshSessions = async () => set({ sessions: await repos().sessions.list({ limit: HISTORY_PAGE }), pendingSync: await pending() });
  const refreshFavorites = async () => set({ favorites: await repos().favorites.list(), pendingSync: await pending() });
  const refreshWeights = async () => set({ weights: await repos().weights.list(), pendingSync: await pending() });

  return {
    sessions: [],
    favorites: [],
    weights: [],
    pendingSync: 0,
    hydrated: false,

    async hydrate() {
      const r = repos();
      const [sessions, favorites, weights, pendingSync] = await Promise.all([
        r.sessions.list({ limit: HISTORY_PAGE }),
        r.favorites.list(),
        r.weights.list(),
        r.syncQueue.count(),
      ]);
      set({ sessions, favorites, weights, pendingSync, hydrated: true });
    },

    async saveSession(session) {
      await repos().sessions.save(session);
      await refreshSessions();
    },

    async removeSession(id) {
      await repos().sessions.remove(id);
      await refreshSessions();
    },

    async toggleFavorite(fav) {
      const on = await repos().favorites.toggle(fav);
      await refreshFavorites();
      return on;
    },

    async logWeight(date, kg) {
      await repos().weights.set(date, kg);
      await refreshWeights();
    },

    async removeWeight(date) {
      await repos().weights.remove(date);
      await refreshWeights();
    },
  };
});
