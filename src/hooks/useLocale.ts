import { useCallback } from "react";
import { exerciseInstructions, exerciseName } from "@/data/exerciseText";
import { dirOf, fmtNumber, type Locale } from "@/i18n";
import { useAppStore } from "@/stores/app";

export function useLocale(): Locale {
  return useAppStore((s) => s.locale);
}

/** True for right-to-left languages (Arabic). Screens set `direction` from it. */
export function useIsRTL(): boolean {
  return dirOf(useLocale()) === "rtl";
}

/** Localised exercise name by id, with the English name as fallback. */
export function useExerciseName() {
  const locale = useLocale();
  return useCallback((id: string, fallback: string) => exerciseName(id, fallback, locale), [locale]);
}

export function useExerciseInstructions() {
  const locale = useLocale();
  return useCallback((id: string, fallback: string[]) => exerciseInstructions(id, fallback, locale), [locale]);
}

/** Number formatter for the current language (Western digits in Arabic). */
export function useNum() {
  const locale = useLocale();
  return useCallback((n: number, opts?: Intl.NumberFormatOptions) => fmtNumber(n, opts, locale), [locale]);
}
