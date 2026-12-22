// The running cardio session, as pure functions over a small serialisable state.
//
// Nothing counts down. The state holds timestamps (started, paused) and the position is worked out
// from the current time, so it is right after the app was in the background, closed or killed, and
// pausing or reopening can never repeat or lose an interval. Times are in whole milliseconds.

import { tr } from "@/i18n";
import { CARDIO_SESSIONS, ZONES, zoneRange, type CardioSession, type Phase, type ZoneIndex } from "./cardio";
import { MACHINES, cardioKcal, machineSetting, type Machine, type MachineProfile } from "./machines";
import type { LoggedSession } from "./types";

export interface ActiveCardio {
  /** Also the id of the saved session, so saving twice can't create two records. */
  id: string;
  /** Protocol id (CARDIO_SESSIONS). */
  sessionId: string;
  minutes?: number;
  machine: Machine;
  /** The profile when the session was started: editing it later doesn't change a running session. */
  profile: MachineProfile;
  /** False when `profile.hrMax` is only a default, so no personal range may be shown. */
  hasHr: boolean;
  startedAt: number | null;
  pausedAt: number | null;
  pausedMs: number;
  /** Time jumped over by skipping, per phase. */
  skippedMs: number[];
  /** The user chose Finish. The clock is paused; "Keep going" clears it. */
  ended: boolean;
}

export type PhaseKind = "warmup" | "work" | "rest" | "cooldown";

export const findSession = (id: string): CardioSession | undefined => CARDIO_SESSIONS.find((s) => s.id === id);

/** Work is the hardest zone of the main part; the easier blocks between are rest. */
export function phaseKinds(phases: Phase[]): PhaseKind[] {
  const isMain = (p: Phase) => p.key !== "warmup" && p.key !== "cooldown";
  const hardest = Math.max(...phases.filter(isMain).map((p) => p.zone));
  return phases.map((p) => (!isMain(p) ? (p.key as PhaseKind) : p.zone === hardest ? "work" : "rest"));
}

export function createRun(input: Pick<ActiveCardio, "id" | "sessionId" | "minutes" | "machine" | "profile" | "hasHr">): ActiveCardio {
  const session = findSession(input.sessionId);
  if (!session) throw new Error(`Unknown cardio session "${input.sessionId}"`);
  return { ...input, startedAt: null, pausedAt: null, pausedMs: 0, skippedMs: session.build(input.minutes).map(() => 0), ended: false };
}

export const runPhases = (r: ActiveCardio): Phase[] => findSession(r.sessionId)!.build(r.minutes);

export interface RunPosition {
  phases: Phase[];
  /** Position in the plan, skipped time included. */
  elapsedMs: number;
  totalMs: number;
  /** Current phase; the last one once done. */
  index: number;
  phaseLeftMs: number;
  /** The end of the plan was reached. */
  done: boolean;
  /** Time spent training: neither paused nor skipped. */
  trainedMs: number;
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

export function position(r: ActiveCardio, now: number): RunPosition {
  const phases = runPhases(r);
  const totalMs = sum(phases.map((p) => p.seconds)) * 1000;
  const skipped = sum(r.skippedMs);
  // Never negative, even if the phone's clock was moved back.
  const raw = r.startedAt === null ? 0 : Math.max(0, (r.pausedAt ?? now) - r.startedAt - r.pausedMs) + skipped;
  const elapsedMs = Math.min(totalMs, raw);
  let index = 0;
  let start = 0;
  while (index < phases.length - 1 && elapsedMs >= start + phases[index].seconds * 1000) start += phases[index++].seconds * 1000;
  return {
    phases,
    elapsedMs,
    totalMs,
    index,
    phaseLeftMs: Math.max(0, start + phases[index].seconds * 1000 - elapsedMs),
    done: elapsedMs >= totalMs,
    trainedMs: Math.max(0, elapsedMs - skipped),
  };
}

export function start(r: ActiveCardio, now: number): ActiveCardio {
  return r.startedAt === null ? { ...r, startedAt: now } : r;
}

export function pause(r: ActiveCardio, now: number): ActiveCardio {
  if (r.startedAt === null || r.pausedAt !== null || position(r, now).done) return r;
  return { ...r, pausedAt: Math.max(now, r.startedAt) };
}

/** Continues after a pause, or after Finish when the user keeps going. */
export function resume(r: ActiveCardio, now: number): ActiveCardio {
  if (r.pausedAt === null) return r;
  return { ...r, pausedMs: r.pausedMs + Math.max(0, now - r.pausedAt), pausedAt: null, ended: false };
}

/** Jumps to the start of the next phase. */
export function skip(r: ActiveCardio, now: number): ActiveCardio {
  if (r.startedAt === null) return r;
  const { index, phaseLeftMs, done } = position(r, now);
  if (done) return r;
  return { ...r, skippedMs: r.skippedMs.map((ms, i) => (i === index ? ms + phaseLeftMs : ms)) };
}

export function end(r: ActiveCardio, now: number): ActiveCardio {
  return r.startedAt === null ? r : { ...pause(r, now), ended: true };
}

/** Finished by the user or by the clock: show the summary. */
export const isOver = (r: ActiveCardio, now: number) => r.ended || position(r, now).done;

/** When training stopped. For a session that ran out while the app was closed, that is in the past. */
export function finishedAt(r: ActiveCardio, now: number): number {
  if (r.startedAt === null) return now;
  if (r.pausedAt !== null) return r.pausedAt;
  const { done, totalMs } = position(r, now);
  return done ? r.startedAt + r.pausedMs + totalMs - sum(r.skippedMs) : now;
}

/** Shorter sessions can't be saved (the web's limit). */
export const MIN_SAVE_MS = 30_000;

export interface RunSummary {
  zoneMinutes: number[];
  minutes: number;
  kcal: number | null;
  /** Work intervals done in full, out of those planned. */
  intervals: { done: number; total: number };
  completed: boolean;
  canSave: boolean;
}

export function summary(r: ActiveCardio, now: number): RunSummary {
  const { phases, elapsedMs, trainedMs, done } = position(r, now);
  const kinds = phaseKinds(phases);
  const zoneMs = [0, 0, 0, 0, 0];
  const intervals = { done: 0, total: 0 };
  let begin = 0;
  phases.forEach((p, i) => {
    const ms = p.seconds * 1000;
    const spent = Math.max(0, Math.min(ms, elapsedMs - begin) - r.skippedMs[i]);
    zoneMs[p.zone - 1] += spent;
    if (kinds[i] === "work") {
      intervals.total++;
      if (spent >= ms) intervals.done++;
    }
    begin += ms;
  });
  const zoneMinutes = zoneMs.map((ms) => Math.round(ms / 6000) / 10);
  return {
    zoneMinutes,
    minutes: Math.max(1, Math.round(trainedMs / 60_000)),
    kcal: cardioKcal(zoneMinutes, r.profile),
    intervals,
    completed: done && intervals.done === intervals.total,
    canSave: trainedMs >= MIN_SAVE_MS,
  };
}

/** The phase that names a session's machine settings: the longest work block. */
export function mainPhase(phases: Phase[]): Phase {
  const kinds = phaseKinds(phases);
  return phases.filter((_, i) => kinds[i] === "work").sort((a, b) => b.seconds - a.seconds)[0];
}

/** The record for the training log. Title and machine name are in the current language, as on the web. */
export function toLoggedSession(r: ActiveCardio, now: number): LoggedSession {
  const { phases, trainedMs, totalMs } = position(r, now);
  const s = summary(r, now);
  const main = mainPhase(phases);
  const modality = MACHINES.find((m) => m.key === r.machine)?.label ?? tr("nav.cardio");
  return {
    id: r.id,
    kind: "cardio",
    title: `${findSession(r.sessionId)!.name} · ${modality}`,
    completedAt: new Date(finishedAt(r, now)).toISOString(),
    durationMin: s.minutes,
    exercises: [],
    volumeKg: 0,
    cardio: {
      sessionId: r.sessionId,
      modality,
      zoneMinutes: s.zoneMinutes,
      machine: r.machine,
      startedAt: new Date(r.startedAt ?? now).toISOString(),
      durationSec: Math.round(trainedMs / 1000),
      plannedSec: totalMs / 1000,
      status: s.completed ? "completed" : "partial",
      intervals: s.intervals,
      targetZones: [...new Set(phases.map((p) => p.zone))].sort() as ZoneIndex[],
      ...(r.hasHr ? { targetHr: zoneRange(ZONES[main.zone - 1], r.profile.hrMax, r.profile.restingHr) } : {}),
      settings: machineSetting(r.machine, main.zone, r.profile, { allOut: main.allOut })?.values ?? [],
      profile: r.profile,
      ...(s.kcal !== null ? { kcal: s.kcal } : {}),
    },
  };
}

/** Checks a stored value before it is restored. */
export function isActiveCardio(v: unknown): v is ActiveCardio {
  if (!v || typeof v !== "object") return false;
  const r = v as Partial<ActiveCardio>;
  const time = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x));
  if (typeof r.id !== "string" || typeof r.sessionId !== "string" || !findSession(r.sessionId)) return false;
  if (!time(r.startedAt) || !time(r.pausedAt) || !Number.isFinite(r.pausedMs) || typeof r.ended !== "boolean") return false;
  if (!r.profile || !Number.isFinite(r.profile.hrMax) || !MACHINES.some((m) => m.key === r.machine)) return false;
  return Array.isArray(r.skippedMs) && r.skippedMs.every(Number.isFinite) && r.skippedMs.length === runPhases(r as ActiveCardio).length;
}
