// Active-language helpers usable anywhere (components should prefer `useI18n()`, which re-renders on change).

import { INTL, type Locale } from "./config";
import { makeT, type TFunction } from "./core";
import en from "./dict/en";
import fr from "./dict/fr";
import ar from "./dict/ar";

export * from "./config";
export type { TFunction, Vars } from "./core";

export const DICTS = { en, fr, ar };

const cache = new Map<Locale, TFunction>();
export function translator(locale: Locale): TFunction {
  let t = cache.get(locale);
  if (!t) cache.set(locale, (t = makeT(locale, DICTS[locale], en)));
  return t;
}

let active: Locale = "en";
/** Called when the language changes, so core helpers (`tr`) follow it. */
export function setActiveLocale(locale: Locale) {
  active = locale;
}
export const activeLocale = () => active;

/** Translate with the active language. */
export const tr: TFunction = (key, vars) => translator(active)(key, vars);

export function fmtNumber(n: number, opts?: Intl.NumberFormatOptions, locale: Locale = active) {
  return new Intl.NumberFormat(INTL[locale], opts).format(n);
}

export function fmtDate(d: Date | string | number, opts: Intl.DateTimeFormatOptions, locale: Locale = active) {
  const date = typeof d === "string" && d.length === 10 ? new Date(`${d}T12:00:00`) : new Date(d);
  return new Intl.DateTimeFormat(INTL[locale], opts).format(date);
}

/** "A, B and C" in the active language. */
export function fmtList(items: string[], locale: Locale = active) {
  // Intl.ListFormat is missing on some Hermes builds: fall back to a plain join.
  if (typeof Intl.ListFormat === "function") {
    return new Intl.ListFormat(INTL[locale], { style: "short", type: "conjunction" }).format(items);
  }
  return items.join(locale === "ar" ? "، " : ", ");
}
