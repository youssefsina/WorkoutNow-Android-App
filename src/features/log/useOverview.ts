import { useCallback, useEffect, useState } from "react";
import { addDays } from "@/core/dates";
import { gridStart } from "@/core/log";
import { bestLifts, type Best } from "@/core/progress";
import type { SessionHead } from "@/core/types";
import { repos } from "@/db";
import { useToday } from "@/hooks/useToday";
import { useLogStore } from "@/stores/log";

export interface Overview {
  /** Every session in the training calendar, without exercises. */
  recent: SessionHead[];
  /** When every session finished, for the streak. */
  completedAt: string[];
  /** The best lift of each exercise in all history, strongest first. */
  records: Best[];
}

/** The best lift of each exercise in all history, strongest first. */
export const loadRecords = async (): Promise<Best[]> => [...bestLifts(await repos().sessions.topLifts()).values()].sort((a, b) => b.e1rm - a.e1rm);

/** The records alone, read again when a session is saved or deleted. Null until they are there. */
export function useRecords(): Best[] | null {
  const sessions = useLogStore((s) => s.sessions);
  const [records, setRecords] = useState<Best[] | null>(null);
  useEffect(() => {
    let current = true;
    loadRecords()
      .then((r) => current && setRecords(r))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [sessions]);
  return records;
}

async function load(today: Date): Promise<Overview> {
  const { sessions } = repos();
  // A day early: dates are compared as text here, and sorted into local days afterwards.
  const since = addDays(gridStart(today), -1).toISOString();
  const [recent, completedAt, records] = await Promise.all([sessions.heads(since), sessions.completionTimes(), loadRecords()]);
  return { recent, completedAt, records };
}

/**
 * What the dashboard is worked out from, read again when a session is saved or deleted and when the
 * day changes. The previous numbers stay on screen until the new ones are there.
 */
export function useOverview() {
  const today = useToday();
  const sessions = useLogStore((s) => s.sessions);
  const [attempt, setAttempt] = useState(0);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let current = true;
    load(today)
      .then((o) => {
        if (!current) return;
        setOverview(o);
        setError(false);
      })
      .catch((e: unknown) => {
        console.warn("The log could not be read", e);
        if (current) setError(true);
      });
    return () => {
      current = false;
    };
  }, [today, sessions, attempt]);

  return { today, overview, error, retry: useCallback(() => setAttempt((a) => a + 1), []) };
}
