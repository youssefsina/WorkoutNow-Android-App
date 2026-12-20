import { translator, type TFunction } from "@/i18n";
import { useAppStore } from "@/stores/app";

/** Translator for the current language; re-renders the caller when the language changes. */
export function useT(): TFunction {
  return translator(useAppStore((s) => s.locale));
}
