import { fmtDate, tr } from "@/i18n";

/** Monday 00:00 local time of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (x.getDay() + 6) % 7; // Mon = 0
  x.setDate(x.getDate() - day);
  return x;
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** Local calendar day as "2026-01-05". Sorts in date order. */
export function dayId(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The start of a day from `dayId`, in local time. Null for anything that isn't a real date. */
export function parseDayId(id: unknown): Date | null {
  const m = typeof id === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(id) : null;
  if (!m) return null;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return dayId(d) === id ? d : null;
}

/** Moves by calendar days, whatever the clock does in between. */
export const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

export function relativeDay(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() -
      new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) /
      86400000
  );
  if (diff === 0) return tr("common.today");
  if (diff === 1) return tr("common.yesterday");
  if (diff < 7) return fmtDate(d, { weekday: "long" });
  return fmtDate(d, { day: "numeric", month: "short", year: diff > 300 ? "numeric" : undefined });
}
