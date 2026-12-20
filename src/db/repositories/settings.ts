// Small JSON key/value store for preferences and device state (locale, units, profile, sync cursor).
import { clock } from "@/lib/clock";
import type { Db } from "../types";

export function settingsRepository(db: Db) {
  return {
    async get<T>(key: string, fallback: T): Promise<T> {
      const r = await db.getFirstAsync<{ value_json: string }>("SELECT value_json FROM settings WHERE key = ?", [key]);
      if (!r) return fallback;
      try {
        return JSON.parse(r.value_json) as T;
      } catch {
        return fallback;
      }
    },

    async set<T>(key: string, value: T): Promise<void> {
      await db.runAsync(
        `INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
        [key, JSON.stringify(value), clock.now()]
      );
    },

    async remove(key: string): Promise<void> {
      await db.runAsync("DELETE FROM settings WHERE key = ?", [key]);
    },
  };
}

export type SettingsRepository = ReturnType<typeof settingsRepository>;
