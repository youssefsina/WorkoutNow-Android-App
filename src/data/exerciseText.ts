// Localised exercise names and instructions, read synchronously from the bundled dataset so lists
// render instantly and offline. Generated workouts and logs keep the English text; this maps by id.
import type { Locale } from "@/i18n/config";
import { DATASET } from "./dataset";

export function exerciseName(id: string, fallback: string, locale: Locale): string {
  if (locale === "en") return fallback;
  return DATASET.translations[locale]?.[id]?.name ?? fallback;
}

export function exerciseInstructions(id: string, fallback: string[], locale: Locale): string[] {
  if (locale === "en") return fallback;
  const t = DATASET.translations[locale]?.[id]?.instructions;
  return t && t.length ? t : fallback;
}

let records: Map<string, (typeof DATASET.exercises)[number]> | null = null;
const record = (id: string) => (records ??= new Map(DATASET.exercises.map((e) => [e.id, e]))).get(id);

/** The English name stored in logs and favourites (display names are translated by id). */
export const englishName = (id: string): string => record(id)?.name ?? id;

/** The first muscle an exercise trains. */
export const primaryMuscle = (id: string): string | undefined => record(id)?.primary[0];
