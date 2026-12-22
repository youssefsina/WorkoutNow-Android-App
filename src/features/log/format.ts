import type { SessionHead } from "@/core/types";
import { findSession } from "@/core/cardioRun";
import { MACHINES } from "@/core/machines";
import { fmtDate } from "@/i18n";

/** The machine in the current language. Older entries only have the name they were saved with. */
export const machineName = (s: SessionHead) => MACHINES.find((m) => m.key === s.cardio?.machine)?.label ?? s.cardio?.modality;

export const protocolName = (s: SessionHead) => (s.cardio && findSession(s.cardio.sessionId)?.name) ?? s.title;

/** Cardio is named in the current language, a workout as it was saved. */
export const sessionName = (s: SessionHead) => (s.cardio ? [protocolName(s), machineName(s)].filter(Boolean).join(" · ") : s.title);

/** "21 Dec", with the year when it isn't this one. */
export function shortDate(iso: string): string {
  const d = new Date(iso);
  return fmtDate(d, { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}
