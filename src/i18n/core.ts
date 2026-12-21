// Translation lookup, plurals and interpolation. Framework-free so lib code can use it too.

import { pluralCategory } from "./plural";
import { INTL, type Locale } from "./config";

export type Plural = { zero?: string; one?: string; two?: string; few?: string; many?: string; other: string };
export type Dict = { [key: string]: string | Plural | Dict };
/** Same keys as the English dictionary; plural entries may use any CLDR category. */
export type Shape<T> = {
  [K in keyof T]: T[K] extends string ? string : T[K] extends { other: string } ? Plural : Shape<T[K]>;
};
export type Vars = Record<string, string | number>;
export type TFunction = (key: string, vars?: Vars) => string;

const isPlural = (v: unknown): v is Plural => !!v && typeof v === "object" && "other" in v && typeof (v as Plural).other === "string";

function lookup(dict: Dict, key: string): string | Plural | undefined {
  let node: unknown = dict;
  for (const part of key.split(".")) {
    if (!node || typeof node !== "object") return undefined;
    node = (node as Dict)[part];
  }
  return typeof node === "string" || isPlural(node) ? node : undefined;
}

export function makeT(locale: Locale, dict: Dict, fallback: Dict): TFunction {
  const nf = new Intl.NumberFormat(INTL[locale], { maximumFractionDigits: 1 });
  return (key, vars) => {
    let entry = lookup(dict, key) ?? lookup(fallback, key);
    if (entry === undefined) {
      if (process.env.NODE_ENV !== "production") console.warn(`[i18n] missing key: ${key}`);
      return key;
    }
    if (isPlural(entry)) {
      const n = Number(vars?.count ?? 0);
      // An explicit "zero" form wins for 0 in any language (e.g. "No sets yet").
      const cat: keyof Plural = n === 0 && entry.zero ? "zero" : pluralCategory(locale, n);
      entry = entry[cat] ?? entry.other;
    }
    const text = entry as string;
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (m, name) => {
      const v = vars[name];
      if (v === undefined) return m;
      return typeof v === "number" ? nf.format(v) : v;
    });
  };
}
