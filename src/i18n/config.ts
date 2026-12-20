// Languages, text direction and formatting locales.

export const LOCALES = ["en", "fr", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const LANGUAGES: { code: Locale; name: string; english: string; flag: string }[] = [
  { code: "en", name: "English", english: "English", flag: "🇬🇧" },
  { code: "fr", name: "Français", english: "French", flag: "🇫🇷" },
  { code: "ar", name: "العربية", english: "Arabic", flag: "🇸🇦" },
];

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);
export const dirOf = (l: Locale): "rtl" | "ltr" => (l === "ar" ? "rtl" : "ltr");

/** BCP 47 tags for Intl. Arabic keeps Western digits (0-9), which read best next to units like kg and km/h. */
export const INTL: Record<Locale, string> = { en: "en-GB", fr: "fr-FR", ar: "ar-u-nu-latn" };

/** First supported language from a list of BCP 47 tags (e.g. the device's preferred languages). */
export function pickLocale(preferred: readonly (string | null | undefined)[]): Locale {
  for (const tag of preferred) {
    const code = (tag ?? "").trim().slice(0, 2).toLowerCase();
    if (isLocale(code)) return code;
  }
  return DEFAULT_LOCALE;
}

/** The device language, read through Intl (no extra native module needed). */
export function deviceLocale(): Locale {
  try {
    return pickLocale([Intl.DateTimeFormat().resolvedOptions().locale]);
  } catch {
    return DEFAULT_LOCALE;
  }
}
