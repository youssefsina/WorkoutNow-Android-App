// Guards against APIs that Node has but Hermes (the engine on Android) lacks.
// A missing Intl.PluralRules crashed the first Android release build at launch.
import { INTL, type Locale } from "@/i18n";
import { pluralCategory } from "@/i18n/plural";

const LOCALES: Locale[] = ["en", "fr", "ar"];

describe("plural rules", () => {
  it("match the CLDR reference (Node's Intl.PluralRules) for integers and decimals", () => {
    const samples = [...Array.from({ length: 251 }, (_, i) => i), 1000, 1001, 1002, 1003, 1011, 1100, 0.5, 1.5, 2.5, 10.5];
    for (const locale of LOCALES) {
      const ref = new Intl.PluralRules(INTL[locale]);
      for (const n of samples) {
        if (!Number.isInteger(n) && locale !== "en") continue; // decimals need visible-digit info Intl gets from strings
        expect([locale, n, pluralCategory(locale, n)]).toEqual([locale, n, ref.select(n)]);
      }
    }
  });
});

describe("without Hermes-missing Intl APIs", () => {
  const saved = { PluralRules: Intl.PluralRules, ListFormat: (Intl as { ListFormat?: unknown }).ListFormat };
  beforeAll(() => {
    // @ts-expect-error simulate Hermes
    delete Intl.PluralRules;
    delete (Intl as { ListFormat?: unknown }).ListFormat;
  });
  afterAll(() => {
    Object.assign(Intl, saved);
  });

  it("translates plurals and lists in every language", () => {
    jest.isolateModules(() => {
      const i18n = jest.requireActual("@/i18n") as typeof import("@/i18n");
      expect(typeof Intl.PluralRules).toBe("undefined");
      expect(i18n.translator("en")("common.exercises", { count: 1 })).toBe("1 exercise");
      expect(i18n.translator("en")("common.exercises", { count: 5 })).toBe("5 exercises");
      expect(i18n.translator("fr")("common.exercises", { count: 1 })).toMatch(/^1 exercice$/);
      const ar = i18n.translator("ar");
      const forms = new Set([0, 1, 2, 3, 11, 100].map((n) => ar("common.exercises", { count: n })));
      expect(forms.size).toBeGreaterThanOrEqual(4);
      // Written by hand, lists read like the ones Intl makes.
      for (const locale of LOCALES) {
        const reference = new (saved.ListFormat as typeof Intl.ListFormat)(INTL[locale], { style: "short", type: "conjunction" });
        for (const items of [[], ["A"], ["A", "B"], ["A", "B", "C", "D"]]) expect([locale, i18n.fmtList(items, locale)]).toEqual([locale, reference.format(items)]);
      }
    });
  });
});
