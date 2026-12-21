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

let english: Map<string, string> | null = null;
/** The English name stored in logs and favourites (display names are translated by id). */
export function englishName(id: string): string {
  english ??= new Map(DATASET.exercises.map((e) => [e.id, e.name]));
  return english.get(id) ?? id;
}
