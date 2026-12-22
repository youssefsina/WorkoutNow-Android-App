import type { Best } from "@/core/progress";
import type { ProfileSettings } from "@/core/settings";
import type { FavoriteExercise, LoggedSession, WeightEntry } from "@/core/types";
import type { WeightUnit } from "@/core/workoutSession";
import { repos } from "@/db";
import { loadRecords } from "@/features/log/useOverview";
import { useProfileStore } from "@/stores/profile";
import { useSessionStore } from "@/stores/session";

export interface ReportData {
  profile: ProfileSettings;
  unit: WeightUnit;
  /** Every session, most recent first. */
  sessions: LoggedSession[];
  /** Oldest first. */
  weights: WeightEntry[];
  records: Best[];
  favorites: FavoriteExercise[];
  now: Date;
}

const PAGE = 200;

/** The whole history. The log store only holds the latest part of it. */
async function allSessions(): Promise<LoggedSession[]> {
  const out: LoggedSession[] = [];
  for (;;) {
    const last = out.at(-1);
    const page = await repos().sessions.list({ limit: PAGE, before: last?.completedAt, beforeId: last?.id });
    out.push(...page);
    if (page.length < PAGE) return out;
  }
}

/** Everything the report shows, read from the device's own database. */
export async function loadReportData(now = new Date()): Promise<ReportData> {
  const [sessions, weights, favorites, records] = await Promise.all([allSessions(), repos().weights.list(), repos().favorites.list(), loadRecords()]);
  return { profile: useProfileStore.getState().profile, unit: useSessionStore.getState().unit, sessions, weights, favorites, records, now };
}
