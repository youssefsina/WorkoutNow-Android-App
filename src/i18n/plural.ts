import type { Locale } from "./config";

export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

/**
 * CLDR cardinal plural rules for the app's languages.
 *
 * Hermes (React Native's JS engine) does not implement `Intl.PluralRules`, so the app carries
 * its own rules instead of depending on the engine. Same code in tests and on device.
 * Source: https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html
 */
export function pluralCategory(locale: Locale, n: number): PluralCategory {
  const abs = Math.abs(n);
  const integer = Number.isInteger(abs);
  switch (locale) {
    case "fr":
      // one: i = 0,1 (0, 1 and 1.5 are singular in French)
      return Math.floor(abs) <= 1 ? "one" : "other";
    case "ar": {
      if (!integer) return "other";
      if (abs === 0) return "zero";
      if (abs === 1) return "one";
      if (abs === 2) return "two";
      const mod100 = abs % 100;
      if (mod100 >= 3 && mod100 <= 10) return "few";
      if (mod100 >= 11 && mod100 <= 99) return "many";
      return "other";
    }
    default:
      // en — one: i = 1 and v = 0 (exactly 1, no fraction)
      return abs === 1 && integer ? "one" : "other";
  }
}
