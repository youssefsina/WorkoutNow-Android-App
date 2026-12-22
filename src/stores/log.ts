// Training log state, backed by SQLite. Every action writes through a repository (which also
// queues the change for sync) and then refreshes the affected slice from the database, so the
// store never drifts from what is persisted.
import { create } from "zustand";
import type { FavoriteExercise, LoggedSession, WeightEntry } from "@/core/types";
import { repos } from "@/db";
import { useProfileStore } from "./profile";

/** Sessions kept in memory at once, and added by each `loadOlder`. */
export const HISTORY_PAGE = 100;

interface LogState {
  /** The most recent sessions. A new array whenever anything in the history changed. */
  sessions: LoggedSession[];
  /** Sessions before those, as far as the history was scrolled. */
  older: LoggedSession[];
  /** All sessions in the history, loaded or not. */
  total: number;
  favorites: FavoriteExercise[];
  /** One per day, oldest first. */
  weights: WeightEntry[];
  pendingSync: number;
  hydrated: boolean;
  hydrate(): Promise<void>;
  saveSession(session: LoggedSession): Promise<void>;
  /** False if it was already gone. */
  removeSession(id: string): Promise<boolean>;
  loadOlder(): Promise<void>;
  toggleFavorite(fav: FavoriteExercise): Promise<boolean>;
  removeFavorite(id: string): Promise<void>;
  /** Adds or replaces the entry of that day. The newest entry is also the weight in the profile. */
  logWeight(date: string, kg: number): Promise<void>;
  /** Deleting the newest entry puts the one before it in the profile. */
  removeWeight(date: string): Promise<void>;
}

export const useLogStore = create<LogState>((set, get) => {
  const pending = () => repos().syncQueue.count();
  const latest = async () => {
    const r = repos();
    const [sessions, total, pendingSync] = await Promise.all([r.sessions.list({ limit: HISTORY_PAGE }), r.sessions.count(), pending()]);
    return { sessions, total, pendingSync };
  };
  let loadingOlder = false;
  const refreshFavorites = async () => set({ favorites: await repos().favorites.list(), pendingSync: await pending() });
  const refreshWeights = async () => set({ weights: await repos().weights.list(), pendingSync: await pending() });

  return {
    sessions: [],
    older: [],
    total: 0,
    favorites: [],
    weights: [],
    pendingSync: 0,
    hydrated: false,

    async hydrate() {
      const r = repos();
      const [recent, favorites, weights] = await Promise.all([latest(), r.favorites.list(), r.weights.list()]);
      set({ ...recent, older: [], favorites, weights, hydrated: true });
    },

    async saveSession(session) {
      await repos().sessions.save(session);
      // Older pages would leave a gap where the last recent session was; they load again on demand.
      set({ ...(await latest()), older: [] });
    },

    async removeSession(id) {
      const removed = await repos().sessions.remove(id);
      const recent = await latest();
      // An older session moves up into the recent ones when one of those is deleted.
      const shown = new Set([id, ...recent.sessions.map((s) => s.id)]);
      set((s) => ({ ...recent, older: s.older.filter((x) => !shown.has(x.id)) }));
      return removed;
    },

    async loadOlder() {
      const { sessions, older, total } = get();
      const last = older.at(-1) ?? sessions.at(-1);
      if (loadingOlder || !last || sessions.length + older.length >= total) return;
      loadingOlder = true;
      try {
        const page = await repos().sessions.list({ limit: HISTORY_PAGE, before: last.completedAt, beforeId: last.id });
        // Skipped if the history changed meanwhile: the page may no longer follow what is shown.
        if (get().sessions === sessions) set({ older: [...older, ...page] });
      } finally {
        loadingOlder = false;
      }
    },

    async toggleFavorite(fav) {
      const on = await repos().favorites.toggle(fav);
      await refreshFavorites();
      return on;
    },

    async removeFavorite(id) {
      await repos().favorites.remove(id);
      await refreshFavorites();
    },

    async logWeight(date, kg) {
      await repos().weights.set(date, kg);
      await refreshWeights();
      const latest = get().weights.at(-1);
      if (latest?.date === date) useProfileStore.getState().update({ weightKg: latest.kg });
    },

    async removeWeight(date) {
      const wasLatest = get().weights.at(-1)?.date === date;
      await repos().weights.remove(date);
      await refreshWeights();
      const latest = get().weights.at(-1);
      if (wasLatest && latest) useProfileStore.getState().update({ weightKg: latest.kg });
    },
  };
});
