// The bundled, offline exercise dataset: 654 exercises (English) plus French and Arabic
// names and step-by-step instructions. See NOTICE.md for licences and attribution.
import exercises from "./exercises.json";
import fr from "./i18n/exercises.fr.json";
import ar from "./i18n/exercises.ar.json";
import manifest from "./manifest.json";
import type { ExerciseRecord } from "@/core/generator";

export type TranslatedText = Record<string, { name: string; instructions: string[] }>;

export interface Dataset {
  checksum: string;
  exercises: ExerciseRecord[];
  translations: Record<string, TranslatedText>;
}

export const DATASET: Dataset = {
  checksum: manifest.checksum,
  exercises: exercises as ExerciseRecord[],
  translations: { fr: fr as TranslatedText, ar: ar as TranslatedText },
};
